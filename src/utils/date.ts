// Explicit locale + options (rather than relying on device locale) so the
// format is predictable everywhere: "Aug 16, 2026, 10:53 PM". Uses the
// Date object's local getters under the hood, so it's automatically in the
// browser's own timezone (IST, or whatever the device is set to).
export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

// "Dec 05, 2026, 11:01:23 AM". Used in exported spreadsheet titles, where
// seconds keep two exports made in the same minute from sharing a name.
export function formatDateTimeWithSeconds(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

// Compact form for the sync status line: "11:01 AM" today, otherwise
// "Dec 04" (or "Dec 04, 2025" in an earlier year).
export function formatShortDateTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  }
  return date.toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'short',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}
