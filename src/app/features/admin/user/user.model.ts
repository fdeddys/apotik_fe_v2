import { Role } from '../role/role.model';

export interface AppUser {
  id: number;
  userName: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  status?: number;
  roleId: number;
  role?: Role | null;
  errCode?: string;
  errDesc?: string;
}
