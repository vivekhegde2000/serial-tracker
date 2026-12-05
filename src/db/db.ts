import Dexie, { type EntityTable } from 'dexie';
import type { Item } from '../types/item';

export const db = new Dexie('item-serial-tracker') as Dexie & {
  items: EntityTable<Item, 'id'>;
};

db.version(1).stores({
  items: 'id, itemName, serialNumber, location, createdAt',
});

// v2 adds the `deletedAt` soft-delete marker used for sync (see Item). It's
// not an indexed field -- this app's data volume never needs a query over
// it, only an in-memory filter -- so the store definition itself is
// unchanged; only existing rows need the new field backfilled.
db.version(2)
  .stores({
    items: 'id, itemName, serialNumber, location, createdAt',
  })
  .upgrade((tx) =>
    tx
      .table('items')
      .toCollection()
      .modify((item) => {
        item.deletedAt = null;
      }),
  );

// v3 blanks the name, serial number and location of already-deleted items,
// matching how deletes are stored from now on (see toTombstone): a deleted
// item keeps only its id and timestamps, which is all sync needs. Store
// definition unchanged.
db.version(3)
  .stores({
    items: 'id, itemName, serialNumber, location, createdAt',
  })
  .upgrade((tx) =>
    tx
      .table('items')
      .toCollection()
      .modify((item) => {
        if (item.deletedAt) {
          item.itemName = '';
          item.serialNumber = '';
          item.location = '';
        }
      }),
  );
