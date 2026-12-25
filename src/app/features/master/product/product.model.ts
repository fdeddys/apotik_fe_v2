import { Lookup } from '../../admin/lookup/lookup.model';
import { Brand, ProductGroup } from '../master-basic.models';

export interface Product {
  id: number;
  code?: string;
  name: string;
  plu?: string;
  composition?: string;
  productGroupId: number;
  ProductGroup?: ProductGroup | null;
  brandId: number;
  Brand?: Brand | null;
  bigUomId: number;
  bigUom?: Lookup | null;
  smallUomId: number;
  smallUom?: Lookup | null;
  sediaanId: number;
  sediaan?: Lookup | null;
  qtyUom: number;
  hpp: number;
  sellPrice: number;
  sellPriceType: number; // 0 = byPrice, 1 = byPercent
  status: number; // 1 = Active, 0 = Inactive
  tipePo?: string; // '0' = PO Standar, '1' = PO Prekursor/OOT
  qtyOnHand?: number;
  lastUpdateBy?: string;
  lastUpdate?: string;
}

export interface TemplateProductRow {
  id?: number;
  code: string;
  nama: string;
  plu: string;
  hargaJual: number;
  status: number;
}
