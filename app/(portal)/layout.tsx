import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/inter';
import './globals.css';

export const metadata: Metadata = {
  title: 'SG Attendance',
  description: 'Events, QR check-in and attendance records',
  icons: { icon: '/sg-logo.png' },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>
    <link rel="stylesheet" href="/form-selects.css" precedence="form-selects" />
    {children}
  </body></html>;
}
