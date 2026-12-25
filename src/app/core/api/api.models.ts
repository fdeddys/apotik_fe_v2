export interface ApiResponse<T = unknown> {
  errCode?: string;
  errDesc?: string;
  contents?: T;
  error?: string;
}

export interface PagedResponse<T> {
  totalRow: number;
  page: number;
  count: number;
  contents: T[];
  error?: string;
  errCode?: string;
  errDesc?: string;
}

export interface LoginResponse {
  token?: string;
  err?: string;
  errCode?: string;
  errDesc?: string;
}

export interface JwtPayload {
  tokenCreated?: string;
  user?: string;
  userId?: string;
}

export interface VersionInfo {
  date: string;
  version: string;
}

export interface ParameterItem {
  id: number;
  name: string;
  value: string;
  errCode?: string;
  errDesc?: string;
}

export interface UserMenuItem {
  id: number;
  name: string;
  description: string;
  link: string;
  icon: string;
  parentId: number;
}

export interface MenuTreeNode extends UserMenuItem {
  level: number;
  children: MenuTreeNode[];
}
