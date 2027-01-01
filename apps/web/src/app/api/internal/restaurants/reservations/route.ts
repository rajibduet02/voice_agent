import { NextRequest, NextResponse } from 'next/server';
import { formatApiErrorMessage } from '@/lib/api-error';
import { safeBackendHost, serverEnv } from '@/lib/env/server-env';

function jsonError(status: number, error: string, message?: string) {
  const body = message ? { error, message } : { error };
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.APPOINTMENT_TRACKING_API_KEY?.trim() ?? '';
  const internalApiUrl = process.env.INTERNAL_API_URL?.trim() ?? '';
  const publicApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim() ?? '';
  const apiBase = (internalApiUrl || publicApiUrl).replace(/\/+$/, '') || serverEnv.backendBaseUrl;
  const slug = request.nextUrl.searchParams.get('slug')?.trim() || 'attoexa-kitchen';
  const start = request.nextUrl.searchParams.get('start');
  const end = request.nextUrl.searchParams.get('end');

  if (!apiKey) {
    return jsonError(503, 'tracking_not_configured', 'Reservation tracking is not configured.');
  }
  if (!apiBase) {
    return jsonError(503, 'backend_not_configured', 'Reservation tracking backend URL is not configured.');
  }
  if (!start || !end) {
    return jsonError(400, 'validation_error', 'Query parameters start and end are required ISO timestamps.');
  }

  const upstreamUrl = `${apiBase}/api/v1/public/restaurants/${encodeURIComponent(slug)}/reservations?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`;
  try {
    const upstream = await fetch(upstreamUrl, {
      method: 'GET',
      headers: { Accept: 'application/json', Authorization: `Bearer ${apiKey}` },
      cache: 'no-store',
    });
    const body = await upstream.text();
    if (!upstream.ok) {
      let parsed: unknown = {};
      try {
        parsed = body ? JSON.parse(body) : {};
      } catch {
        parsed = {};
      }
      return jsonError(
        upstream.status,
        'upstream_error',
        formatApiErrorMessage(parsed, upstream.status),
      );
    }
    return new NextResponse(body, {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('[Reservation Proxy] Restaurant list failed', {
      backendHost: safeBackendHost(apiBase),
      errorName: error instanceof Error ? error.name : 'UnknownError',
    });
    return jsonError(503, 'backend_unavailable', 'The reservation API is unavailable.');
  }
}
