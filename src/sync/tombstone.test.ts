import { describe, expect, it } from "vitest";
import { scrubTombstones, toTombstone } from "./tombstone";
import type { Item } from "../types/item";

function makeItem(overrides: Partial<Item> & Pick<Item, "id">): Item {
  return {
    itemName: "Router",
    serialNumber: "SN-1",
    location: "Warehouse A",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
    ...overrides,
  };
}

describe("toTombstone", () => {
  it("blanks the details but keeps the id and timestamps", () => {
    const deleted = makeItem({ id: "a", updatedAt: "2026-01-02T00:00:00.000Z", deletedAt: "2026-01-02T00:00:00.000Z" });
    expect(toTombstone(deleted)).toEqual({
      id: "a",
      itemName: "",
      serialNumber: "",
      location: "",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-02T00:00:00.000Z",
      deletedAt: "2026-01-02T00:00:00.000Z",
    });
  });
});

describe("scrubTombstones", () => {
  it("scrubs deleted items and leaves active ones untouched", () => {
    const active = makeItem({ id: "a" });
    const deleted = makeItem({ id: "b", deletedAt: "2026-01-02T00:00:00.000Z" });
    const [first, second] = scrubTombstones([active, deleted]);
    expect(first).toBe(active);
    expect(second.serialNumber).toBe("");
    expect(second.itemName).toBe("");
    expect(second.location).toBe("");
    expect(second.deletedAt).toBe("2026-01-02T00:00:00.000Z");
  });
});
