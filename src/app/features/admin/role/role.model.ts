export interface Role {
  id: number;
  name: string;
  description?: string;
  type?: number;
  isSuper?: number;
  errCode?: string;
  errDesc?: string;
}

export interface RoleMenuDto {
  menuId: number;
  roleId?: number;
  status: number;
  menuDescription: string;
  parentId?: number;
  parentid?: number;
  nourut?: number;
}
