import type { Metadata } from 'next';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  icons: { icon: '/sg-logo.png' },
};

export default function AdminQrLayout({ children }: { children: ReactNode }) {
  return <html lang="en">
    <body style={{ margin: 0 }}>{children}</body>
  </html>;
}
