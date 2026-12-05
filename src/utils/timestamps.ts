// Returns the `updatedAt` to stamp on a change to a record whose current
// `updatedAt` is `previous`. Normally that's just "now", but sync merges by
// last-write-wins on `updatedAt`, and a record may have been written last by
// a device whose clock runs ahead of this one. Plain "now" would then be
// *older* than the version being edited, and the next sync would silently
// throw this edit away. Taking at least previous + 1ms guarantees a change
// always supersedes the version it was made on, whatever the device clocks
// say.
export function nextUpdatedAt(previous: string | null | undefined, nowMs: number = Date.now()): string {
  const previousMs = previous ? Date.parse(previous) : Number.NaN;
  const ms = Number.isFinite(previousMs) ? Math.max(nowMs, previousMs + 1) : nowMs;
  return new Date(ms).toISOString();
}
