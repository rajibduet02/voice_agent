import { getNormalizedPublicEnv } from '@/lib/env/public-env';

export const ORGANIZATION_SLUG = getNormalizedPublicEnv().organizationSlug;

function getApiBaseUrl(): string {
  return getNormalizedPublicEnv().apiUrl;
}

function safeApiHost(apiUrl: string): string | null {
  try {
    return new URL(apiUrl).hostname;
  } catch {
    return null;
  }
}

function hasJsonBody(init?: RequestInit): boolean {
  if (init?.body == null) {
    return false;
  }
  const method = (init.method ?? 'GET').toUpperCase();
  return method !== 'GET' && method !== 'HEAD';
}

export type Service = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  durationMinutes: number;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  price: string | null;
  currency: string;
};

export type Provider = {
  id: string;
  name: string;
  providerType: string;
  specialty: string | null;
  biography: string | null;
  timezone: string;
  defaultLocationId: string | null;
};

export type Location = {
  id: string;
  name: string;
  city: string;
  timezone: string;
  addressLine1: string;
  countryCode: string;
};

export type AvailableSlot = {
  providerId: string;
  providerName: string;
  serviceId: string;
  startTime: string;
  endTime: string;
  displayStart: string;
  timezone: string;
};

export type AppointmentConfirmation = {
  id: string;
  confirmationCode: string;
  status: string;
  source: string;
  scheduledStart: string;
  scheduledEnd: string;
  timezone: string;
  reason: string | null;
  provider: { id: string; name: string; specialty: string | null };
  service: { id: string; name: string; durationMinutes: number };
  location: { id: string; name: string; city: string; timezone: string };
  customer: { id: string; name: string; phone: string; email: string | null };
  createdAt: string;
};

export type CalendarAppointmentStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'CANCELLED'
  | 'COMPLETED'
  | 'NO_SHOW';

export type CalendarAppointmentItem = {
  id: string;
  confirmationCode: string;
  scheduledStart: string;
  scheduledEnd: string;
  timezone: string;
  status: CalendarAppointmentStatus;
  source: string;
  customer: { name: string };
  provider: { id: string; name: string; specialty: string | null };
  service: { id: string; name: string };
  location: { id: string; name: string };
};

export type CalendarAppointmentsResponse = {
  appointments: CalendarAppointmentItem[];
  range: {
    start: string;
    end: string;
    timezone: string;
  };
};

export type ServicesResponse = {
  organization: {
    id: string;
    name: string;
    slug: string;
    timezone: string;
    slotIntervalMinutes: number;
  };
  defaultLocation: Location | null;
  services: Service[];
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const apiUrl = getApiBaseUrl();
  if (!apiUrl) {
    if (process.env.NODE_ENV !== 'production') {
      console.error(
        '[api] NEXT_PUBLIC_API_URL is not configured. Set it in apps/web/.env for local development, or in the hosting provider env for deployments.',
      );
    }
    throw new Error('Unable to load appointment services. Please try again.');
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${apiUrl}${normalizedPath}`;
  const method = (init?.method ?? 'GET').toUpperCase();
  const headers = new Headers(init?.headers);

  // Avoid Content-Type on body-less GET/HEAD so browsers can skip CORS preflight
  // for simple cross-origin requests.
  if (hasJsonBody(init) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const isServicesRequest = /\/api\/v1\/public\/[^/]+\/services$/.test(normalizedPath);

  if (isServicesRequest && typeof window !== 'undefined') {
    console.log('[CarePoint API Debug] Request', {
      method,
      apiHost: safeApiHost(apiUrl),
      path: normalizedPath,
      frontendOrigin: window.location.origin,
    });
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      method,
      headers,
      cache: 'no-store',
    });
  } catch (error) {
    const errorName = error instanceof Error ? error.name : 'UnknownError';
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (isServicesRequest) {
      console.error('[CarePoint API Debug] Services fetch failed', {
        errorName,
        errorMessage,
      });
    } else if (process.env.NODE_ENV !== 'production') {
      console.error('[api] Network request failed', {
        apiHost: safeApiHost(apiUrl),
        path: normalizedPath,
        errorName,
        errorMessage,
      });
    }
    throw new Error('Unable to load appointment services. Please try again.');
  }

  if (isServicesRequest) {
    console.log('[CarePoint API Debug] Services response', {
      ok: response.ok,
      status: response.status,
    });
  }

  const body = (await response.json().catch(() => ({}))) as {
    message?: string | string[];
    error?: string;
  };

  if (!response.ok) {
    const message = Array.isArray(body.message)
      ? body.message.join(', ')
      : body.message || body.error || `Request failed (${response.status})`;
    if (process.env.NODE_ENV !== 'production') {
      console.error('[api] Upstream error', {
        apiHost: safeApiHost(apiUrl),
        path: normalizedPath,
        status: response.status,
        message,
      });
    }
    throw new Error(message);
  }

  return body as T;
}

export const RESTAURANT_SLUG = 'attoexa-kitchen';
export const HOTEL_SLUG = 'attoexa-grand';

export type RestaurantInfo = {
  restaurant: {
    id: string;
    name: string;
    slug: string;
    timezone: string;
    phone: string | null;
    address: string | null;
  };
  slotTimes: string[];
  durationMinutes: number;
  tables: Array<{ id: string; name: string; seats: number }>;
};

export type RestaurantAvailability = {
  success: boolean;
  date: string;
  time: string | null;
  partySize: number;
  timezone: string;
  available: boolean;
  slots?: Array<{ time: string; available: boolean; availableTableCount: number }>;
  matchingTables: Array<{ name: string; seats: number }>;
};

export type RestaurantReservation = {
  confirmationCode: string;
  status: string;
  date: string;
  time: string;
  partySize: number;
  timezone: string;
  formattedDate: string;
  restaurant: { name: string; slug: string };
  table: { name: string; seats: number };
  guest: { name: string; phone: string; email: string | null };
};

export type HotelInfo = {
  hotel: {
    id: string;
    name: string;
    slug: string;
    timezone: string;
    phone: string | null;
    address: string | null;
  };
  roomTypes: Array<{
    id: string;
    name: string;
    slug: string;
    maxGuests: number;
    description: string | null;
    roomCount: number;
  }>;
};

export type HotelAvailability = {
  success: boolean;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  guestCount: number;
  available: boolean;
  roomType: string | null;
  roomTypes: Array<{
    name: string;
    slug: string;
    maxGuests: number;
    available: boolean;
    availableRoomCount: number;
  }>;
};

export type HotelReservation = {
  confirmationCode: string;
  status: string;
  checkInDate: string;
  checkOutDate: string;
  nights: number;
  guestCount: number;
  hotel: { name: string; slug: string };
  roomType: { name: string; slug: string };
  room: { name: string };
  guest: { name: string; phone: string; email: string | null };
  formattedCheckIn: string;
  formattedCheckOut: string;
};

export type ReservationListResponse<T> = {
  reservations: T[];
  range: { start: string; end: string; timezone: string };
};

export const api = {
  getServices(organizationSlug = ORGANIZATION_SLUG) {
    return request<ServicesResponse>(`/api/v1/public/${organizationSlug}/services`);
  },

  getProviders(serviceId: string, organizationSlug = ORGANIZATION_SLUG) {
    const params = new URLSearchParams({ serviceId });
    return request<Provider[]>(
      `/api/v1/public/${organizationSlug}/providers?${params.toString()}`,
    );
  },

  getAvailability(
    params: {
      serviceId: string;
      locationId: string;
      providerId?: string;
      date: string;
      timezone?: string;
    },
    organizationSlug = ORGANIZATION_SLUG,
  ) {
    const search = new URLSearchParams({
      serviceId: params.serviceId,
      locationId: params.locationId,
      date: params.date,
    });
    if (params.providerId) {
      search.set('providerId', params.providerId);
    }
    if (params.timezone) {
      search.set('timezone', params.timezone);
    }
    return request<{ timezone: string; slots: AvailableSlot[] }>(
      `/api/v1/public/${organizationSlug}/availability?${search.toString()}`,
    );
  },

  createAppointment(
    payload: {
      locationId: string;
      providerId: string;
      serviceId: string;
      scheduledStart: string;
      timezone: string;
      customer: { name: string; phone: string; email?: string };
      reason?: string;
      source?: 'WEB' | 'VOICE' | 'ADMIN';
      externalRequestId?: string;
    },
    organizationSlug = ORGANIZATION_SLUG,
  ) {
    return request<AppointmentConfirmation>(
      `/api/v1/public/${organizationSlug}/appointments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },

  /**
   * Read-only calendar feed via the same-origin Next.js proxy.
   * Never call the NestJS admin endpoint directly from the browser.
   */
  async getCalendarAppointments(
    params: {
      start: string;
      end: string;
      providerId?: string;
      serviceId?: string;
      locationId?: string;
      status?: CalendarAppointmentStatus;
      timezone?: string;
      organizationSlug?: string;
    },
    init?: { signal?: AbortSignal },
  ): Promise<CalendarAppointmentsResponse> {
    const search = new URLSearchParams({
      start: params.start,
      end: params.end,
    });
    if (params.providerId) search.set('providerId', params.providerId);
    if (params.serviceId) search.set('serviceId', params.serviceId);
    if (params.locationId) search.set('locationId', params.locationId);
    if (params.status) search.set('status', params.status);
    if (params.timezone) search.set('timezone', params.timezone);
    if (params.organizationSlug) search.set('organizationSlug', params.organizationSlug);

    const response = await fetch(`/api/internal/appointments/calendar?${search.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: init?.signal,
    });

    const body = (await response.json().catch(() => ({}))) as {
      message?: string | string[];
      error?: string;
      appointments?: CalendarAppointmentItem[];
      range?: CalendarAppointmentsResponse['range'];
    };

    if (!response.ok) {
      const message = Array.isArray(body.message)
        ? body.message.join(', ')
        : body.message || body.error || `Request failed (${response.status})`;
      throw new Error(message);
    }

    return body as CalendarAppointmentsResponse;
  },

  getRestaurant(slug = RESTAURANT_SLUG) {
    return request<RestaurantInfo>(`/api/v1/public/restaurants/${slug}`);
  },

  getRestaurantAvailability(params: { date: string; partySize: number; time?: string }, slug = RESTAURANT_SLUG) {
    const search = new URLSearchParams({
      date: params.date,
      partySize: String(params.partySize),
    });
    if (params.time) search.set('time', params.time);
    return request<RestaurantAvailability>(
      `/api/v1/public/restaurants/${slug}/availability?${search.toString()}`,
    );
  },

  createRestaurantReservation(
    payload: {
      date: string;
      time: string;
      partySize: number;
      guestName: string;
      guestPhone: string;
      guestEmail?: string;
    },
    slug = RESTAURANT_SLUG,
  ) {
    return request<RestaurantReservation>(`/api/v1/public/restaurants/${slug}/reservations`, {
      method: 'POST',
      body: JSON.stringify({ ...payload, source: 'WEB' }),
    });
  },

  getHotel(slug = HOTEL_SLUG) {
    return request<HotelInfo>(`/api/v1/public/hotels/${slug}`);
  },

  getHotelAvailability(
    params: { checkInDate: string; checkOutDate: string; guestCount: number; roomType?: string },
    slug = HOTEL_SLUG,
  ) {
    const search = new URLSearchParams({
      checkInDate: params.checkInDate,
      checkOutDate: params.checkOutDate,
      guestCount: String(params.guestCount),
    });
    if (params.roomType) search.set('roomType', params.roomType);
    return request<HotelAvailability>(
      `/api/v1/public/hotels/${slug}/availability?${search.toString()}`,
    );
  },

  createHotelReservation(
    payload: {
      checkInDate: string;
      checkOutDate: string;
      roomType: string;
      guestCount: number;
      guestName: string;
      guestPhone: string;
      guestEmail?: string;
    },
    slug = HOTEL_SLUG,
  ) {
    return request<HotelReservation>(`/api/v1/public/hotels/${slug}/reservations`, {
      method: 'POST',
      body: JSON.stringify({ ...payload, source: 'WEB' }),
    });
  },

  async getTrackedReservations<T>(
    kind: 'restaurants' | 'hotels',
    params: { start: string; end: string; slug?: string },
    init?: { signal?: AbortSignal },
  ): Promise<ReservationListResponse<T>> {
    const search = new URLSearchParams({
      start: params.start,
      end: params.end,
    });
    if (params.slug) search.set('slug', params.slug);
    const response = await fetch(`/api/internal/${kind}/reservations?${search.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: init?.signal,
    });
    const body = (await response.json().catch(() => ({}))) as {
      message?: string | string[];
      error?: string;
    };
    if (!response.ok) {
      const message = Array.isArray(body.message)
        ? body.message.join(', ')
        : body.message || body.error || `Request failed (${response.status})`;
      throw new Error(message);
    }
    return body as ReservationListResponse<T>;
  },
};
