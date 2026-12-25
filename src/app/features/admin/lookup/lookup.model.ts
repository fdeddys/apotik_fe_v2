export interface LookupGroup {
  id: number;
  name: string;
}

export interface Lookup {
  id: number;
  code?: string;
  name: string;
  lookupGroupId: number;
  lookupGroup?: LookupGroup | null;
  status: number;
  isViewable?: boolean;
  errCode?: string;
  errDesc?: string;
}

export interface LookupFilter {
  code?: string;
  name?: string;
}
