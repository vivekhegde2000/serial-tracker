import { describe, expect, it } from 'vitest';
import { groupItemsByLocation } from './location';
import type { Item } from '../types/item';

function item(id: string, location: string, createdAt: string, updatedAt = createdAt): Item {
  return { id, itemName: id, serialNumber: id, location, createdAt, updatedAt, deletedAt: null };
}

describe('groupItemsByLocation', () => {
  it('orders locations by their most recently created item, newest first', () => {
    const groups = groupItemsByLocation([
      item('a1', 'Alpha', '2026-01-01T00:00:00.000Z'),
      item('b1', 'Bravo', '2026-01-02T00:00:00.000Z'),
      item('a2', 'Alpha', '2026-01-03T00:00:00.000Z'),
      item('c1', 'Charlie', '2026-01-02T12:00:00.000Z'),
    ]);
    expect(groups.map((g) => g.location)).toEqual(['Alpha', 'Charlie', 'Bravo']);
  });

  it('ignores updatedAt, so editing an old item does not move its location up', () => {
    const groups = groupItemsByLocation([
      item('a1', 'Alpha', '2026-01-01T00:00:00.000Z', '2026-06-01T00:00:00.000Z'),
      item('b1', 'Bravo', '2026-01-02T00:00:00.000Z'),
    ]);
    expect(groups.map((g) => g.location)).toEqual(['Bravo', 'Alpha']);
  });

  it('sorts the no-location group by date like any other', () => {
    const groups = groupItemsByLocation([
      item('a1', 'Alpha', '2026-01-01T00:00:00.000Z'),
      item('n1', '', '2026-01-05T00:00:00.000Z'),
    ]);
    expect(groups.map((g) => g.location)).toEqual(['', 'Alpha']);
  });

  it('falls back to name order on identical timestamps', () => {
    const groups = groupItemsByLocation([
      item('b1', 'bravo', '2026-01-01T00:00:00.000Z'),
      item('a1', 'Alpha', '2026-01-01T00:00:00.000Z'),
    ]);
    expect(groups.map((g) => g.location)).toEqual(['Alpha', 'bravo']);
  });

  it('keeps the input order of items within a group', () => {
    const [group] = groupItemsByLocation([
      item('a2', 'Alpha', '2026-01-03T00:00:00.000Z'),
      item('a1', 'Alpha', '2026-01-01T00:00:00.000Z'),
    ]);
    expect(group.items.map((i) => i.id)).toEqual(['a2', 'a1']);
  });
});
