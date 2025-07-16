export type Product = {
  id: number;
  sku: string;
  name: string;
  description: string;
  price: number;
  costPrice: number;
  discount: number;
  stock: number;
  categoryId: number;
  createdBy: number;
  createdAt: Date;
  updatedAt: Date;
  isActive: boolean;
};
