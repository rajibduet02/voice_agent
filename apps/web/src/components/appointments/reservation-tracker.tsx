'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import listPlugin from '@fullcalendar/list';
import type { DatesSetArg, EventClickArg } from '@fullcalendar/core';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  api,
  HotelReservation,
  RestaurantReservation,
} from '@/lib/api';
import { toErrorMessage } from '@/lib/api-error';
import {
  mapHotelReservationToEvent,
  mapRestaurantReservationToEvent,
  reservationEventId,
} from '@/lib/appointments/reservation-calendar-utils';
import type { BookingTypeId } from '@/lib/voice/booking-types';
import { ReservationDetailPanel } from './reservation-detail-panel';

function useIsNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return narrow;
}

export function ReservationTracker({ bookingType }: { bookingType: Exclude<BookingTypeId, 'clinic'> }) {
  const calendarRef = useRef<FullCalendar | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastQueryRef = useRef<string>('');
  const narrow = useIsNarrow();

  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const [timezone, setTimezone] = useState('Asia/Dhaka');
  const [restaurantItems, setRestaurantItems] = useState<RestaurantReservation[]>([]);
  const [hotelItems, setHotelItems] = useState<HotelReservation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<RestaurantReservation | HotelReservation | null>(null);

  useEffect(() => {
    setRestaurantItems([]);
    setHotelItems([]);
    setSelected(null);
    setError(null);
    lastQueryRef.current = '';
  }, [bookingType]);

  useEffect(() => {
    if (!range) return;

    const queryKey = JSON.stringify({ bookingType, start: range.start, end: range.end });
    if (queryKey === lastQueryRef.current) {
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    lastQueryRef.current = queryKey;

    setLoading(true);
    setError(null);

    const request =
      bookingType === 'restaurant'
        ? api.getTrackedReservations<RestaurantReservation>('restaurants', range, {
            signal: controller.signal,
          })
        : api.getTrackedReservations<HotelReservation>('hotels', range, { signal: controller.signal });

    void request
      .then((data) => {
        if (controller.signal.aborted) return;
        if (data.range?.timezone) {
          setTimezone(data.range.timezone);
        }
        if (bookingType === 'restaurant') {
          setRestaurantItems(data.reservations as RestaurantReservation[]);
          setHotelItems([]);
        } else {
          setHotelItems(data.reservations as HotelReservation[]);
          setRestaurantItems([]);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        lastQueryRef.current = '';
        setError(toErrorMessage(err, 'Unable to load reservations.'));
        setRestaurantItems([]);
        setHotelItems([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [bookingType, range]);

  const events = useMemo(
    () =>
      bookingType === 'restaurant'
        ? restaurantItems.map(mapRestaurantReservationToEvent)
        : hotelItems.map(mapHotelReservationToEvent),
    [bookingType, hotelItems, restaurantItems],
  );

  const reservationCount = bookingType === 'restaurant' ? restaurantItems.length : hotelItems.length;
  const initialView = narrow ? 'listWeek' : 'dayGridMonth';

  useEffect(() => {
    const apiInstance = calendarRef.current?.getApi();
    if (!apiInstance) return;
    const current = apiInstance.view.type;
    if (narrow && current !== 'listWeek' && current.startsWith('dayGrid')) {
      apiInstance.changeView('listWeek');
    }
  }, [narrow]);

  const onDatesSet = useCallback((arg: DatesSetArg) => {
    setRange({
      start: arg.start.toISOString(),
      end: arg.end.toISOString(),
    });
  }, []);

  const onEventClick = useCallback(
    (arg: EventClickArg) => {
      if (bookingType === 'restaurant') {
        setSelected(restaurantItems.find((item) => reservationEventId(item) === arg.event.id) ?? null);
        return;
      }
      setSelected(hotelItems.find((item) => reservationEventId(item) === arg.event.id) ?? null);
    },
    [bookingType, hotelItems, restaurantItems],
  );

  const title = bookingType === 'restaurant' ? 'Restaurant Reservation Calendar' : 'Hotel Reservation Calendar';
  const emptyMessage =
    bookingType === 'restaurant'
      ? 'No restaurant reservations found in this calendar range.'
      : 'No hotel reservations found in this calendar range.';

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">{title}</h1>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground">
            View and track confirmed reservations by date. This page is read-only and does not create
            or change bookings.
          </p>
        </div>
        <Button type="button" variant="secondary" onClick={() => calendarRef.current?.getApi().today()}>
          Today
        </Button>
      </section>

      {error ? (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-[color-mix(in_srgb,var(--destructive)_10%,transparent)] px-4 py-3 text-sm text-destructive"
        >
          {error}
        </div>
      ) : null}

      <Card className="relative overflow-hidden p-3 sm:p-4">
        {loading ? (
          <div
            className="absolute inset-0 z-10 flex items-center justify-center bg-[color-mix(in_srgb,var(--background)_72%,transparent)]"
            aria-live="polite"
            aria-busy="true"
          >
            <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-[var(--shadow)]">
              <span className="spinner inline-block h-4 w-4 rounded-full border-2 border-border border-t-primary" />
              Loading reservations…
            </div>
          </div>
        ) : null}

        {!loading && !error && reservationCount === 0 ? (
          <p className="mb-3 text-sm text-muted-foreground">{emptyMessage}</p>
        ) : null}

        <div className="appointment-calendar overflow-x-auto">
          <FullCalendar
            ref={calendarRef}
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, listPlugin]}
            initialView={initialView}
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
            }}
            buttonText={{
              today: 'Today',
              month: 'Month',
              week: 'Week',
              day: 'Day',
              list: 'List',
            }}
            height="auto"
            timeZone={timezone}
            events={events}
            datesSet={onDatesSet}
            eventClick={onEventClick}
            nowIndicator
            dayMaxEvents
            editable={false}
            selectable={false}
            eventDisplay="block"
            slotMinTime={bookingType === 'restaurant' ? '11:00:00' : '00:00:00'}
            slotMaxTime={bookingType === 'restaurant' ? '24:00:00' : '24:00:00'}
          />
        </div>
      </Card>

      <ReservationDetailPanel
        bookingType={bookingType}
        reservation={selected}
        onClose={() => setSelected(null)}
      />
    </div>
  );
}
