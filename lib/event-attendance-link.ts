export function eventAttendancePath(code: string) {
  return '/event-attendance?' + new URLSearchParams({ code });
}

export function eventCodeFromScan(value: string) {
  if (value.startsWith('attendance-event:')) return value;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/event-attendance') return null;
    // Only the token is used. The in-app scanner submits it to its own site for verification.
    const code = url.searchParams.get('code');
    return code?.startsWith('attendance-event:') ? code : null;
  } catch {
    return null;
  }
  return null;
}
