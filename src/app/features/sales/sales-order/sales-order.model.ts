import { Lookup } from '../../admin/lookup/lookup.model';
import { Salesman, Warehouse } from '../../master/master-basic.models';
import { Customer, Pelanggan } from '../../master/master-partner.models';
import { Product } from '../../master/product/product.model';

export const CUSTOMER_CASH_ID = 99999999;

export interface SalesOrder {
  id: number;
  salesOrderNo?: string;
  orderDate?: string;
  customerId: number;
  customer?: Customer | null;
  pelangganId?: number;
  pelanggan?: Pelanggan | null;
  warehouseId: number;
  warehouse?: Warehouse | null;
  salesmanId?: number;
  salesman?: Salesman | null;
  note?: string;
  tax: number;
  total: number;
  grandTotal: number;
  status: number; // 10 Outstanding, 20 Approved, 30 Rejected, 40 Invoice, 50 Paid, 60 Payment Reject
  top?: number;
  isCash: boolean;
  isPaid?: boolean;
  invoiceNo?: string;
  lastUpdateBy?: string;
  lastUpdate?: string;
  errCode?: string;
  errDesc?: string;
}

export interface SalesOrderDetail {
  id: number;
  salesOrderId: number;
  productId: number;
  product?: Product | null;
  qtyOrder: number;
  qtyPicking?: number;
  qtyReceive?: number;
  price: number;
  disc1: number;
  disc2: number;
  hpp: number;
  uomId: number;
  uom?: Lookup | null;
  lastUpdateBy?: string;
  lastUpdate?: string;
}
