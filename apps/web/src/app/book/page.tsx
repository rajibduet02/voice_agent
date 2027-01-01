import { OnlineBooking } from '@/components/booking/online-booking';

export default function BookPage() {
  return (
    <main className="space-y-6">
      <section className="max-w-3xl">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
          Book online
        </h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          Choose a booking type, check availability, and confirm your clinic visit, restaurant table,
          or hotel stay.
        </p>
      </section>
      <OnlineBooking />
    </main>
  );
}
