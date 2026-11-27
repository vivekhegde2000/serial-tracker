import { describe, expect, it } from "vitest";
import { mergeItems } from "./merge";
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

describe("mergeItems", () => {
  it("returns an empty list when both sides are empty", () => {
    expect(mergeItems([], [])).toEqual([]);
  });

  it("keeps an item that exists only locally", () => {
    const local = [makeItem({ id: "a" })];
    expect(mergeItems(local, [])).toEqual(local);
  });

  it("adds an item that exists only remotely", () => {
    const remote = [makeItem({ id: "a" })];
    expect(mergeItems([], remote)).toEqual(remote);
  });

  it("prefers the remote version when it was updated more recently", () => {
    const local = [makeItem({ id: "a", itemName: "Old name", updatedAt: "2026-01-01T00:00:00.000Z" })];
    const remote = [makeItem({ id: "a", itemName: "New name", updatedAt: "2026-01-02T00:00:00.000Z" })];
    expect(mergeItems(local, remote)).toEqual(remote);
  });

  it("prefers the local version when it was updated more recently", () => {
    const local = [makeItem({ id: "a", itemName: "New name", updatedAt: "2026-01-02T00:00:00.000Z" })];
    const remote = [makeItem({ id: "a", itemName: "Old name", updatedAt: "2026-01-01T00:00:00.000Z" })];
    expect(mergeItems(local, remote)).toEqual(local);
  });

  it("breaks an exact-timestamp tie in favor of the local version", () => {
    const local = [makeItem({ id: "a", itemName: "Local", updatedAt: "2026-01-01T00:00:00.000Z" })];
    const remote = [makeItem({ id: "a", itemName: "Remote", updatedAt: "2026-01-01T00:00:00.000Z" })];
    expect(mergeItems(local, remote)).toEqual(local);
  });

  it("applies a remote delete that happened after the local edit", () => {
    const local = [makeItem({ id: "a", updatedAt: "2026-01-01T00:00:00.000Z", deletedAt: null })];
    const remote = [
      makeItem({ id: "a", updatedAt: "2026-01-02T00:00:00.000Z", deletedAt: "2026-01-02T00:00:00.000Z" }),
    ];
    const [merged] = mergeItems(local, remote);
    expect(merged.deletedAt).toBe("2026-01-02T00:00:00.000Z");
  });

  it("resurrects an item when the local edit happened after a remote delete", () => {
    const local = [makeItem({ id: "a", updatedAt: "2026-01-03T00:00:00.000Z", deletedAt: null })];
    const remote = [
      makeItem({ id: "a", updatedAt: "2026-01-02T00:00:00.000Z", deletedAt: "2026-01-02T00:00:00.000Z" }),
    ];
    const [merged] = mergeItems(local, remote);
    expect(merged.deletedAt).toBeNull();
  });

  it("merges a mix of local-only, remote-only, and conflicting items independently", () => {
    const local = [
      makeItem({ id: "local-only" }),
      makeItem({ id: "conflict", itemName: "Local wins", updatedAt: "2026-01-05T00:00:00.000Z" }),
    ];
    const remote = [
      makeItem({ id: "remote-only" }),
      makeItem({ id: "conflict", itemName: "Remote loses", updatedAt: "2026-01-01T00:00:00.000Z" }),
    ];

    const merged = mergeItems(local, remote);
    const byId = new Map(merged.map((item) => [item.id, item]));

    expect(merged).toHaveLength(3);
    expect(byId.get("local-only")).toBeDefined();
    expect(byId.get("remote-only")).toBeDefined();
    expect(byId.get("conflict")?.itemName).toBe("Local wins");
  });
});
