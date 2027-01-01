import type { Metadata } from 'next';
import './globals.css';
import { ThemeProvider } from '@/components/theme/theme-provider';
import { Header } from '@/components/layout/header';
import { PageContainer } from '@/components/layout/page-container';

export const metadata: Metadata = {
  title: 'AttoExa Solutions | Voice Booking',
  description:
    'Book clinic appointments, restaurant tables, and hotel stays by voice or online with the AttoExa Solutions voice assistant.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <ThemeProvider>
          <Header />
          <PageContainer>{children}</PageContainer>
        </ThemeProvider>
      </body>
    </html>
  );
}
