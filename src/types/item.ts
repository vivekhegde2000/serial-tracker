export interface Item {
  id: string;
  itemName: string;
  serialNumber: string;
  location: string;
  createdAt: string;
  updatedAt: string;
}

export type ItemInput = Pick<Item, 'itemName' | 'serialNumber' | 'location'>;
