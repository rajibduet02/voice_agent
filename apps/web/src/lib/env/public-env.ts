/**
 * Browser-safe environment values.
 * NEXT_PUBLIC_* references MUST stay statically analyzable for Next.js inlining.
 * Do not use process.env[name] or other dynamic lookup.
 */

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

/** Build identifier embedded in source to confirm the deployed bundle. */
export const APP_BUILD_TARGET = 'attoexa-web';

export const publicEnv = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? '',
  organizationSlug:
    process.env.NEXT_PUBLIC_ORGANIZATION_SLUG ?? 'carepoint-clinic',
  vapiPublicKey: process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY ?? '',
  vapiAssistantId: process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID ?? '',
  vapiBanglaAssistantId: process.env.NEXT_PUBLIC_VAPI_BANGLA_ASSISTANT_ID ?? '',
  vapiRestaurantAssistantId:
    process.env.NEXT_PUBLIC_VAPI_RESTAURANT_ASSISTANT_ID ?? '',
  vapiRestaurantBanglaAssistantId:
    process.env.NEXT_PUBLIC_VAPI_RESTAURANT_BANGLA_ASSISTANT_ID ?? '',
  vapiHotelAssistantId: process.env.NEXT_PUBLIC_VAPI_HOTEL_ASSISTANT_ID ?? '',
  vapiHotelBanglaAssistantId:
    process.env.NEXT_PUBLIC_VAPI_HOTEL_BANGLA_ASSISTANT_ID ?? '',
};

export function getNormalizedPublicEnv() {
  const apiUrlRaw = publicEnv.apiUrl.trim();
  return {
    apiUrl: apiUrlRaw ? stripTrailingSlash(apiUrlRaw) : '',
    organizationSlug: publicEnv.organizationSlug.trim() || 'carepoint-clinic',
    vapiPublicKey: publicEnv.vapiPublicKey.trim(),
    vapiAssistantId: publicEnv.vapiAssistantId.trim(),
    vapiBanglaAssistantId: publicEnv.vapiBanglaAssistantId.trim(),
    vapiRestaurantAssistantId: publicEnv.vapiRestaurantAssistantId.trim(),
    vapiRestaurantBanglaAssistantId: publicEnv.vapiRestaurantBanglaAssistantId.trim(),
    vapiHotelAssistantId: publicEnv.vapiHotelAssistantId.trim(),
    vapiHotelBanglaAssistantId: publicEnv.vapiHotelBanglaAssistantId.trim(),
  };
}

export function isVapiConfigured(): boolean {
  const { vapiPublicKey, vapiAssistantId } = getNormalizedPublicEnv();
  return vapiPublicKey.length > 0 && vapiAssistantId.length > 0;
}

export function isPublicApiUrlConfigured(): boolean {
  return getNormalizedPublicEnv().apiUrl.length > 0;
}
