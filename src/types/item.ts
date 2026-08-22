export interface Item {
  id: string;
  itemName: string;
  serialNumber: string;
  location: string;
  createdAt: string;
  updatedAt: string;
}

export interface ItemRowInput {
  id?: string;
  itemName: string;
  serialNumber: string;
}
