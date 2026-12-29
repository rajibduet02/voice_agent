import { AppointmentCalendar } from '@/components/appointments/appointment-calendar';

export const metadata = {
  title: 'Appointment Calendar | AttoExa Solutions',
  description: 'View and track scheduled appointments by date and time.',
};

export default function AppointmentsPage() {
  return <AppointmentCalendar />;
}
