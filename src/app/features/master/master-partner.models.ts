import { Lookup } from '../admin/lookup/lookup.model';

export interface Supplier {
  id: number;
  code?: string;
  name: string;
  address?: string;
  city?: string;
  status: number;
  tax?: number;
  picName?: string;
  picPhone?: string;
  bankId?: number;
  bank?: Lookup | null;
  bankAccountNo?: string;
  bankAccountName?: string;
}

export interface Customer {
  id: number;
  code?: string;
  name: string;
  address1?: string;
  address2?: string;
  address3?: string;
  address4?: string;
  top?: number;
  contactPerson?: string;
  phoneNumber?: string;
  status: number;
}

export interface Pelanggan {
  id: number;
  tglMasuk?: string | null;
  nama: string;
  instansi?: string;
  noStr?: string;
  profesi?: string;
  noHp?: string;
}
