'use client';

import { useState, useTransition } from 'react';
import { api } from '@/lib/client';
import type { EventScanAction } from '@/lib/session';

export function useEventQrAction(eventId: string, initialAction: EventScanAction) {
  const [action, setAction] = useState(initialAction);
  const [saving, startSaving] = useTransition();
  const [actionError, setActionError] = useState('');

  function changeAction(nextAction: EventScanAction) {
    if (saving || nextAction === action) return;
    setActionError('');
    startSaving(async () => {
      try {
        const result = await api<{ action: EventScanAction }>('events/qr_action', { eventId, action: nextAction });
        setAction(result.action);
      } catch (error) {
        setActionError(error instanceof Error ? error.message : 'Unable to save the attendance action.');
      }
    });
  }

  return { action, setAction, saving, actionError, changeAction };
}
