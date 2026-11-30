'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ControllerRuntime } from '@/admin-ui/section-runtime';
import type { LocationRecord } from '@/lib/data/settings';

export function LocationRuntime({ locations }: { locations: LocationRecord[] }) {
  const router = useRouter();
  const load = useCallback(async () => {
    const { default: LocationsController } = await import('./controller');
    return new LocationsController(locations, () => router.refresh());
  }, [locations, router]);
  return <ControllerRuntime load={load} />;
}
