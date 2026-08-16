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
