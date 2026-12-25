export interface ProductGroup {
  id: number;
  code?: string;
  name: string;
  status: number;
}

export interface Brand {
  id: number;
  code?: string;
  name: string;
  status: number;
}

export interface Salesman {
  id: number;
  code?: string;
  name: string;
  description?: string;
  status: number;
}

export interface Warehouse {
  id: number;
  code?: string;
  name: string;
  whIn: number;
  whOut: number;
  status: number;
  lastUpdateBy?: string;
  lastUpdate?: string;
}
