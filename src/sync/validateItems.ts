import type { Item } from "../types/item";

function isIsoString(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

// Guards against a sync file that's been hand-edited, truncated, or written
// by a future version with a different shape: anything that isn't a
// well-formed Item is dropped rather than written into the local database,
// where a missing id or timestamp would break the UI or the merge.
export function isItem(value: unknown): value is Item {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.id === "string" &&
    v.id.length > 0 &&
    typeof v.itemName === "string" &&
    typeof v.serialNumber === "string" &&
    typeof v.location === "string" &&
    isIsoString(v.createdAt) &&
    isIsoString(v.updatedAt) &&
    (v.deletedAt === null || isIsoString(v.deletedAt))
  );
}

// Keeps only the fields Item defines, so unknown extra properties in the
// file never get persisted locally.
export function toItems(values: unknown): Item[] {
  if (!Array.isArray(values)) return [];
  return values.filter(isItem).map((v) => ({
    id: v.id,
    itemName: v.itemName,
    serialNumber: v.serialNumber,
    location: v.location,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
    deletedAt: v.deletedAt,
  }));
}
