'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminError({ reset }: { reset: () => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return <section className="alert alert-danger" role="alert">
    <h1 className="fs-5">Unable to load this admin page</h1>
    <button type="button" className="btn btn-outline-danger" disabled={pending} onClick={() => {
      startTransition(() => {
        router.refresh();
        reset();
      });
    }}>{pending ? 'Retrying…' : 'Try again'}</button>
  </section>;
}
