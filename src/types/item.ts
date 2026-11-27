export interface Item {
  id: string;
  itemName: string;
  serialNumber: string;
  location: string;
  createdAt: string;
  updatedAt: string;
  // Soft-delete marker (ISO timestamp, or null while active). Deleted items
  // are never physically removed locally -- they're filtered out of every
  // UI-facing query -- so that a delete has a record to propagate to other
  // devices the next time this account syncs to Drive.
  deletedAt: string | null;
}

export interface ItemRowInput {
  id?: string;
  itemName: string;
  serialNumber: string;
}
