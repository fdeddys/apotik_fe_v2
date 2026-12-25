import { Lookup } from '../../admin/lookup/lookup.model';
import { Warehouse } from '../../master/master-basic.models';
import { Supplier } from '../../master/master-partner.models';
import { Product } from '../../master/product/product.model';

export interface Receive {
  id: number;
  receiveNo?: string;
  receiveDate?: string;
  supplierId: number;
  supplier?: Supplier | null;
  warehouseId: number;
  warehouse?: Warehouse | null;
  invoiceNo?: string;
  poNo?: string;
  note?: string;
  tax: number;
  total: number;
  grandTotal: number;
  status: number; // 0 New, 10 Outstanding, 20 Approved, 30 Cancel, 50 Paid, 60 Payment Cancel
  isPaid?: boolean;
  lastUpdateBy?: string;
  lastUpdate?: string;
  errCode?: string;
  errDesc?: string;
}

export interface ReceiveDetail {
  id: number;
  receiveId: number;
  productId: number;
  product?: Product | null;
  qty: number;
  price: number;
  disc1: number;
  disc2: number;
  hpp?: number;
  uomId: number;
  uom?: Lookup | null;
  batchNo?: string;
  ed?: string;
  qtyWh?: number;
  // Client-side decomposed UOM fields for inline editing
  qtyUomBig?: number;
  qtyUomSmall?: number;
}
