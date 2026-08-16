export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

// Formats using the browser's local timezone getters (not UTC), so an
// export taken in India reads in IST, one taken elsewhere reads in that
// device's local time — no hardcoded offset needed.
export function formatDateForExport(iso: string): string {
  const d = new Date(iso);
  const datePart = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const timePart = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return `${datePart} ${timePart}`;
}
