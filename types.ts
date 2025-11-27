
export type Category = string;

export interface CategoryDef {
  id: string;
  name: string;
  color: string; // Tailwind text color class
  icon: string;
  isSystem?: boolean;
}

export type UnitType = 'יחידות' | 'ק"ג' | 'גרם' | 'חבילה' | 'ליטר';

export enum ItemStatus {
  PENDING = 'PENDING',
  COMPLETED = 'COMPLETED',
  MISSING = 'MISSING'
}

export interface Product {
  id: string;
  name: string;
  category: string; // Now a string to support dynamic categories
  minPrice: number;
  maxPrice: number;
  defaultUnit: UnitType;
  lastUpdated?: string;
}

export interface ShoppingItem extends Product {
  quantity: number;
  unit: UnitType;
  status: ItemStatus;
  notes?: string;
}

export interface ShoppingListMetadata {
  id: string;
  name: string;
  createdAt: string;
}

export interface AppSettings {
  scriptUrl: string;
  useMockData: boolean;
  showCategoryColors: boolean;
}

export type ViewState = 'products' | 'shopping-list' | 'settings';
export type Theme = 'light' | 'dark';

export interface ApiResponse<T> {
  status: 'success' | 'error';
  data?: T;
  message?: string;
}
