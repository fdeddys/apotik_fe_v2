import { Lookup } from '../../admin/lookup/lookup.model';
import { Supplier } from '../../master/master-partner.models';
import { Product } from '../../master/product/product.model';

export interface PurchaseOrder {
  id: number;
  purchaseOrderNo?: string;
  purchaseOrderDate?: string;
  supplierId: number;
  supplier?: Supplier | null;
  typePo: string; // '0' Standar, '1' Prekursor, '2' OOT
  note?: string;
  tax: number;
  isTax: boolean;
  total: number;
  grandTotal: number;
  status: number; // 0 New, 10 Outstanding, 20 Submit, 30 Cancel, 40 Receiving
  lastUpdateBy?: string;
  lastUpdate?: string;
  errCode?: string;
  errDesc?: string;
}

export interface PurchaseOrderDetail {
  id: number;
  purchaseOrderId: number;
  productId: number;
  product?: Product | null;
  qty: number;
  price: number;
  disc1: number;
  disc2: number;
  uomId: number;
  uom?: Lookup | null;
  poUomId: number;
  poUom?: Lookup | null;
  poUomQty: number;
  poQty: number;
  poPrice: number;
}

export interface LastPriceResponse {
  errCode?: string;
  errDesc?: string;
  price?: number;
  hpp?: number;
  disc1?: number;
  disc2?: number;
}
