import { describe, expect, it } from "vitest";
import { toItems } from "./validateItems";

const valid = {
  id: "a",
  itemName: "Router",
  serialNumber: "SN-1",
  location: "Warehouse A",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  deletedAt: null,
};

describe("toItems", () => {
  it("keeps well-formed items", () => {
    expect(toItems([valid])).toEqual([valid]);
  });

  it("returns an empty list for anything that isn't an array", () => {
    expect(toItems({ items: [valid] })).toEqual([]);
    expect(toItems(null)).toEqual([]);
  });

  it("drops entries with a missing id, bad timestamps, or wrong types", () => {
    expect(
      toItems([
        { ...valid, id: "" },
        { ...valid, updatedAt: "yesterday" },
        { ...valid, serialNumber: 12345 },
        { ...valid, deletedAt: undefined },
        "not an item",
        null,
      ]),
    ).toEqual([]);
  });

  it("strips unknown extra fields", () => {
    expect(toItems([{ ...valid, extra: "x" }])).toEqual([valid]);
  });
});
