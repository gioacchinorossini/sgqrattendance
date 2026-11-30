import type { ReactNode } from 'react';

export function AdminDocument({ children, dashboard = false }: { children: ReactNode; dashboard?: boolean }) {
  return <html lang="en">
    <body className={dashboard ? 'cabecs-admin' : 'cabecs-login'}>
      <link rel="stylesheet" href="/admin-assets/vendor.css" precedence="admin-vendor" />
      {dashboard && <link rel="stylesheet" href="/admin-assets/styles.css" precedence="admin-base" />}
      <link rel="stylesheet" href="/admin-assets/cabecs.css" precedence="admin-theme" />
      <link rel="stylesheet" href="/form-selects.css" precedence="form-selects" />
      {children}
    </body>
  </html>;
}
