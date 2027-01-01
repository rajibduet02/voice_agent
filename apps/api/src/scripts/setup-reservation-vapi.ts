import { writeFile, readFile } from 'fs/promises';
import path from 'path';
import { validateProvisioningEnv } from '../config/env.validation';
import { loadApiEnvFile, resolveRepoRoot } from '../modules/vapi/load-api-env';
import {
  buildReservationToolPayloads,
  HOTEL_BN_FIRST_MESSAGE,
  HOTEL_BN_PROMPT,
  HOTEL_EN_FIRST_MESSAGE,
  HOTEL_EN_PROMPT,
  HOTEL_TOOL_NAMES,
  RESTAURANT_BN_FIRST_MESSAGE,
  RESTAURANT_BN_PROMPT,
  RESTAURANT_EN_FIRST_MESSAGE,
  RESTAURANT_EN_PROMPT,
  RESTAURANT_TOOL_NAMES,
} from '../modules/vapi/reservation-vapi.config';
import {
  BANGLA_CLINIC_ASSISTANT_ID,
  BANGLA_CLINIC_DATE_RULES,
  BANGLA_CLINIC_END_CALL_RULES,
  buildClinicToolPayloads,
} from '../modules/vapi/vapi-assistant.config';
import { VapiHttpClient } from '../modules/vapi/vapi-http.client';
import { CreateFunctionToolPayload } from '../modules/vapi/vapi-management.types';
import type { SpokenLanguage } from '../modules/vapi/vapi-assistant.config';

type AssistantSpec = {
  name: string;
  previousNames?: string[];
  firstMessage: string;
  prompt: string;
  language: 'en' | 'bn';
  toolNames: string[];
  envKey: string;
  endCallMessage: string;
};

async function vapiRequest(
  apiBaseUrl: string,
  privateKey: string,
  pathname: string,
  init?: RequestInit,
): Promise<unknown> {
  const response = await fetch(`${apiBaseUrl.replace(/\/+$/, '')}${pathname}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${privateKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const text = await response.text();
  const body = text ? (JSON.parse(text) as unknown) : null;
  if (!response.ok) {
    const message =
      body && typeof body === 'object' && 'message' in body
        ? String((body as { message: unknown }).message)
        : `Vapi request failed (${response.status})`;
    throw new Error(message);
  }
  return body;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function isBanglaTool(description: string | undefined): boolean {
  return Boolean(description?.includes('[bn]'));
}

async function upsertTool(
  client: VapiHttpClient,
  payload: CreateFunctionToolPayload,
  language: SpokenLanguage,
): Promise<string> {
  const existing = (await client.listTools()).find((tool) => {
    if (tool.function?.name !== payload.function.name) {
      return false;
    }
    return language === 'bn'
      ? isBanglaTool(tool.function?.description)
      : !isBanglaTool(tool.function?.description);
  });
  if (existing) {
    const updated = await client.updateTool(existing.id, payload);
    return updated.id;
  }
  const created = await client.createTool(payload);
  return created.id;
}

async function upsertAssistant(params: {
  apiBaseUrl: string;
  privateKey: string;
  spec: AssistantSpec;
  toolIds: string[];
  webhookUrl: string;
  credentialId?: string;
  banglaTemplate: Record<string, unknown> | null;
}): Promise<string> {
  const listed = (await vapiRequest(params.apiBaseUrl, params.privateKey, '/assistant')) as unknown;
  const assistants = Array.isArray(listed) ? listed : [];
  const names = [params.spec.name, ...(params.spec.previousNames ?? [])];
  const existing = assistants
    .map(asRecord)
    .find((item) => item && typeof item.name === 'string' && names.includes(item.name));

  const payload: Record<string, unknown> = {
    name: params.spec.name,
    firstMessage: params.spec.firstMessage,
    model: {
      provider: 'openai',
      model: params.spec.language === 'bn' ? 'gpt-4.1' : 'gpt-4o',
      messages: [{ role: 'system', content: params.spec.prompt }],
      toolIds: params.toolIds,
      tools: [{ type: 'endCall' }],
    },
    voice:
      params.spec.language === 'bn'
        ? (params.banglaTemplate?.voice ?? { provider: 'vapi', voiceId: 'Naina' })
        : { provider: 'vapi', voiceId: 'Elliot' },
    transcriber:
      params.spec.language === 'bn'
        ? (params.banglaTemplate?.transcriber ?? {
            provider: 'soniox',
            model: 'stt-rt-preview',
            language: 'bn',
          })
        : { provider: 'deepgram', model: 'nova-2', language: 'en' },
    startSpeakingPlan: {
      waitSeconds: 0.6,
      smartEndpointingPlan: { provider: 'livekit' },
    },
    stopSpeakingPlan: {
      numWords: 2,
      voiceSeconds: 0.3,
      backoffSeconds: 1,
    },
    endCallMessage: params.spec.endCallMessage,
    server: params.credentialId
      ? { url: params.webhookUrl, credentialId: params.credentialId }
      : { url: params.webhookUrl },
    serverMessages: ['status-update', 'transcript', 'end-of-call-report'],
  };

  if (existing && typeof existing.id === 'string') {
    const updated = asRecord(
      await vapiRequest(params.apiBaseUrl, params.privateKey, `/assistant/${existing.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    );
    if (!updated || typeof updated.id !== 'string') {
      throw new Error(`Failed to update assistant ${params.spec.name}`);
    }
    return updated.id;
  }

  const created = asRecord(
    await vapiRequest(params.apiBaseUrl, params.privateKey, '/assistant', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  );
  if (!created || typeof created.id !== 'string') {
    throw new Error(`Failed to create assistant ${params.spec.name}`);
  }
  return created.id;
}

async function upsertEnvKeys(envPath: string, values: Record<string, string>) {
  let existing = '';
  try {
    existing = await readFile(envPath, 'utf8');
  } catch {
    existing = '';
  }
  const lines = existing.length > 0 ? existing.split(/\r?\n/) : [];
  const remaining = { ...values };
  const next = lines.map((line) => {
    const key = Object.keys(remaining).find((item) => line.startsWith(`${item}=`));
    if (!key) {
      return line;
    }
    const value = remaining[key];
    delete remaining[key];
    return `${key}=${value}`;
  });
  for (const [key, value] of Object.entries(remaining)) {
    if (next.length > 0 && next[next.length - 1] !== '') {
      next.push('');
    }
    next.push(`${key}=${value}`);
  }
  await writeFile(envPath, `${next.join('\n').replace(/\n+$/, '')}\n`, 'utf8');
}

async function main() {
  const repoRoot = resolveRepoRoot();
  loadApiEnvFile(repoRoot);
  const env = validateProvisioningEnv(process.env as Record<string, unknown>);
  const client = new VapiHttpClient({
    apiBaseUrl: env.VAPI_API_BASE_URL,
    privateKey: env.VAPI_PRIVATE_KEY,
  });
  const publicApiUrl = env.PUBLIC_API_URL.replace(/\/+$/, '');
  const toolsUrl = `${publicApiUrl}/api/v1/vapi/tools`;
  const webhookUrl = `${publicApiUrl}/api/v1/vapi/webhook`;

  const englishToolIds = new Map<string, string>();
  const banglaToolIds = new Map<string, string>();
  for (const payload of buildReservationToolPayloads(toolsUrl, env.VAPI_CREDENTIAL_ID, 'en')) {
    const id = await upsertTool(client, payload, 'en');
    englishToolIds.set(payload.function.name, id);
    console.log(`English tool ${payload.function.name}: ${id}`);
  }
  for (const payload of buildReservationToolPayloads(toolsUrl, env.VAPI_CREDENTIAL_ID, 'bn')) {
    const id = await upsertTool(client, payload, 'bn');
    banglaToolIds.set(payload.function.name, id);
    console.log(`Bangla tool ${payload.function.name}: ${id}`);
  }

  const banglaClinicToolIds: string[] = [];
  for (const payload of buildClinicToolPayloads(toolsUrl, env.VAPI_CREDENTIAL_ID, 'bn')) {
    const id = await upsertTool(client, payload, 'bn');
    banglaClinicToolIds.push(id);
    console.log(`Bangla clinic tool ${payload.function.name}: ${id}`);
  }

  let banglaTemplate: Record<string, unknown> | null = null;
  try {
    banglaTemplate = asRecord(
      await vapiRequest(
        env.VAPI_API_BASE_URL,
        env.VAPI_PRIVATE_KEY,
        `/assistant/${BANGLA_CLINIC_ASSISTANT_ID}`,
      ),
    );
  } catch {
    banglaTemplate = null;
  }

  const specs: AssistantSpec[] = [
    {
      name: 'AttoExa Kitchen EN',
      previousNames: ['AttoExa Kitchen Reservation Assistant'],
      firstMessage: RESTAURANT_EN_FIRST_MESSAGE,
      prompt: RESTAURANT_EN_PROMPT,
      language: 'en',
      toolNames: Object.values(RESTAURANT_TOOL_NAMES),
      envKey: 'NEXT_PUBLIC_VAPI_RESTAURANT_ASSISTANT_ID',
      endCallMessage: 'Thank you for calling AttoExa Kitchen. Goodbye.',
    },
    {
      name: 'AttoExa Kitchen BN',
      firstMessage: RESTAURANT_BN_FIRST_MESSAGE,
      prompt: RESTAURANT_BN_PROMPT,
      language: 'bn',
      toolNames: Object.values(RESTAURANT_TOOL_NAMES),
      envKey: 'NEXT_PUBLIC_VAPI_RESTAURANT_BANGLA_ASSISTANT_ID',
      endCallMessage: 'অ্যাটোএক্সা কিচেনে কল করার জন্য ধন্যবাদ। বিদায়।',
    },
    {
      name: 'AttoExa Grand EN',
      firstMessage: HOTEL_EN_FIRST_MESSAGE,
      prompt: HOTEL_EN_PROMPT,
      language: 'en',
      toolNames: Object.values(HOTEL_TOOL_NAMES),
      envKey: 'NEXT_PUBLIC_VAPI_HOTEL_ASSISTANT_ID',
      endCallMessage: 'Thank you for calling AttoExa Grand. Goodbye.',
    },
    {
      name: 'AttoExa Grand BN',
      firstMessage: HOTEL_BN_FIRST_MESSAGE,
      prompt: HOTEL_BN_PROMPT,
      language: 'bn',
      toolNames: Object.values(HOTEL_TOOL_NAMES),
      envKey: 'NEXT_PUBLIC_VAPI_HOTEL_BANGLA_ASSISTANT_ID',
      endCallMessage: 'অ্যাটোএক্সা গ্র্যান্ডে কল করার জন্য ধন্যবাদ। বিদায়।',
    },
  ];

  const envValues: Record<string, string> = {};
  for (const spec of specs) {
    const source = spec.language === 'bn' ? banglaToolIds : englishToolIds;
    const ids = spec.toolNames.map((name) => {
      const id = source.get(name);
      if (!id) {
        throw new Error(`Missing ${spec.language} tool ${name}`);
      }
      return id;
    });
    const assistantId = await upsertAssistant({
      apiBaseUrl: env.VAPI_API_BASE_URL,
      privateKey: env.VAPI_PRIVATE_KEY,
      spec,
      toolIds: ids,
      webhookUrl,
      credentialId: env.VAPI_CREDENTIAL_ID,
      banglaTemplate,
    });
    envValues[spec.envKey] = assistantId;
    console.log(`${spec.name}: ${assistantId}`);
  }

  const maya = asRecord(
    await vapiRequest(
      env.VAPI_API_BASE_URL,
      env.VAPI_PRIVATE_KEY,
      `/assistant/${BANGLA_CLINIC_ASSISTANT_ID}`,
    ),
  );
  if (!maya) {
    throw new Error('Bangla clinic assistant Maya was not found');
  }
  const mayaModel = asRecord(maya.model) ?? {};
  const mayaMessages = Array.isArray(mayaModel.messages) ? mayaModel.messages : [];
  const currentPrompt =
    mayaMessages[0] && typeof mayaMessages[0] === 'object' && mayaMessages[0] !== null
      ? String((mayaMessages[0] as { content?: unknown }).content ?? '')
      : '';
  let nextPrompt = currentPrompt.trim();
  nextPrompt = nextPrompt.replace(
    'When the caller is finished or says they need no further assistance, say one short Bangla goodbye, then use endCall.',
    'After a successful booking, announce the appointment details and confirmation code in Bangla, say one short Bangla goodbye, and immediately use endCall after that goodbye. Do not wait for the caller to end the call. Never use endCall before the booking tool confirms success, unless the caller clearly asks to end the call without booking.',
  );
  nextPrompt = nextPrompt.replace(
    /### Ending the call[\s\S]*?(?=\n### |\n## |$)/,
    `### Ending the call
- After a successful booking, announce the appointment details and confirmation code in Bangla.
- Then say one short Bangla goodbye and immediately use endCall after that goodbye has been spoken.
- Do not ask whether the caller needs anything else after a successful booking.
- Do not wait for the caller to say goodbye or to end the call manually.
- Never use endCall before the booking tool confirms success, unless the caller clearly asks to end the call without booking.
- Do not use endCall while collecting details, waiting for confirmation, checking availability, or waiting for a tool result.
- If booking fails, do not end the call.
`,
  );
  if (!nextPrompt.includes('## Date authority')) {
    nextPrompt = `${nextPrompt}\n${BANGLA_CLINIC_DATE_RULES}`;
  }
  if (!nextPrompt.includes('## Call ending')) {
    nextPrompt = `${nextPrompt}\n${BANGLA_CLINIC_END_CALL_RULES}`;
  }
  await vapiRequest(
    env.VAPI_API_BASE_URL,
    env.VAPI_PRIVATE_KEY,
    `/assistant/${BANGLA_CLINIC_ASSISTANT_ID}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        model: {
          ...mayaModel,
          messages: [{ role: 'system', content: nextPrompt }],
          toolIds: banglaClinicToolIds,
        },
      }),
    },
  );
  console.log(`Maya: ${BANGLA_CLINIC_ASSISTANT_ID}`);

  const envPath = path.join(repoRoot, 'apps', 'web', '.env');
  await upsertEnvKeys(envPath, envValues);
  console.log(`Updated ${envPath} with restaurant and hotel assistant IDs.`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Reservation Vapi setup failed';
  console.error(message);
  process.exitCode = 1;
});
