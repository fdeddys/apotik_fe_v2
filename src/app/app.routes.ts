import { Routes } from '@angular/router';
import { authChildGuard, authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'main',
    pathMatch: 'full',
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'main',
    canActivate: [authGuard],
    canActivateChild: [authChildGuard],
    loadComponent: () =>
      import('./layout/main-layout/main-layout.component').then(
        (m) => m.MainLayoutComponent
      ),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent
          ),
      },

      // Phase 2 — Administration, RBAC & Settings
      {
        path: 'user',
        loadComponent: () =>
          import('./features/admin/user/user-list.component').then(
            (m) => m.UserListComponent
          ),
      },
      {
        path: 'role',
        loadComponent: () =>
          import('./features/admin/role/role-list.component').then(
            (m) => m.RoleListComponent
          ),
      },
      {
        path: 'access-matrix',
        loadComponent: () =>
          import('./features/admin/access-matrix/access-matrix.component').then(
            (m) => m.AccessMatrixComponent
          ),
      },
      {
        path: 'lookup',
        loadComponent: () =>
          import('./features/admin/lookup/lookup-list.component').then(
            (m) => m.LookupListComponent
          ),
      },
      {
        path: 'apotik-param',
        loadComponent: () =>
          import('./features/admin/apotik-param/apotik-param.component').then(
            (m) => m.ApotikParamComponent
          ),
      },

      // Phase 3 — Master Data Core
      {
        path: 'product',
        loadComponent: () =>
          import('./features/master/product/product-list.component').then(
            (m) => m.ProductListComponent
          ),
      },
      {
        path: 'proses-master-product',
        loadComponent: () =>
          import('./features/master/proses-master-product/proses-master-product.component').then(
            (m) => m.ProsesMasterProductComponent
          ),
      },
      {
        path: 'product-group',
        loadComponent: () =>
          import('./features/master/product-group/product-group-list.component').then(
            (m) => m.ProductGroupListComponent
          ),
      },
      {
        path: 'brand',
        loadComponent: () =>
          import('./features/master/brand/brand-list.component').then(
            (m) => m.BrandListComponent
          ),
      },
      {
        path: 'customer',
        loadComponent: () =>
          import('./features/master/customer/customer-list.component').then(
            (m) => m.CustomerListComponent
          ),
      },
      {
        path: 'pelanggan',
        loadComponent: () =>
          import('./features/master/pelanggan/pelanggan-list.component').then(
            (m) => m.PelangganListComponent
          ),
      },
      {
        path: 'supplier',
        loadComponent: () =>
          import('./features/master/supplier/supplier-list.component').then(
            (m) => m.SupplierListComponent
          ),
      },
      {
        path: 'salesman',
        loadComponent: () =>
          import('./features/master/salesman/salesman-list.component').then(
            (m) => m.SalesmanListComponent
          ),
      },
      {
        path: 'warehouse',
        loadComponent: () =>
          import('./features/master/warehouse/warehouse-list.component').then(
            (m) => m.WarehouseListComponent
          ),
      },

      // Phase 4 — Purchasing, Receiving & Hutang Supplier
      {
        path: 'purchase-order',
        loadComponent: () =>
          import('./features/purchasing/purchase-order/purchase-order-list.component').then(
            (m) => m.PurchaseOrderListComponent
          ),
      },
      {
        path: 'purchase-order/:typePo/:id',
        loadComponent: () =>
          import('./features/purchasing/purchase-order/purchase-order-edit.component').then(
            (m) => m.PurchaseOrderEditComponent
          ),
      },
      {
        path: 'receive',
        loadComponent: () =>
          import('./features/purchasing/receiving/receiving-list.component').then(
            (m) => m.ReceivingListComponent
          ),
      },
      {
        path: 'receive/:id',
        loadComponent: () =>
          import('./features/purchasing/receiving/receiving-edit.component').then(
            (m) => m.ReceivingEditComponent
          ),
      },
      {
        path: 'return-receive',
        loadComponent: () =>
          import('./features/purchasing/return-receiving/return-receiving-list.component').then(
            (m) => m.ReturnReceivingListComponent
          ),
      },
      {
        path: 'return-receive/:id',
        loadComponent: () =>
          import('./features/purchasing/return-receiving/return-receiving-edit.component').then(
            (m) => m.ReturnReceivingEditComponent
          ),
      },
      {
        path: 'payment-supplier',
        loadComponent: () =>
          import('./features/purchasing/payment-supplier/payment-supplier-list.component').then(
            (m) => m.PaymentSupplierListComponent
          ),
      },
      {
        path: 'payment-supplier/:id',
        loadComponent: () =>
          import('./features/purchasing/payment-supplier/payment-supplier-edit.component').then(
            (m) => m.PaymentSupplierEditComponent
          ),
      },
      {
        path: 'purchase-price-history',
        loadComponent: () =>
          import('./features/purchasing/purchase-price-history/purchase-price-history.component').then(
            (m) => m.PurchasePriceHistoryComponent
          ),
      },

      // Phase 5 — Inventory & Kontrol Stok
      {
        path: 'stock',
        loadComponent: () =>
          import('./features/inventory/stock/stock.component').then(
            (m) => m.StockComponent
          ),
      },
      {
        path: 'stock-batch',
        loadComponent: () =>
          import('./features/inventory/stock-batch/stock-batch.component').then(
            (m) => m.StockBatchComponent
          ),
      },
      {
        path: 'history-stock',
        loadComponent: () =>
          import('./features/inventory/history-stock/history-stock.component').then(
            (m) => m.HistoryStockComponent
          ),
      },
      {
        path: 'adjustment',
        loadComponent: () =>
          import('./features/inventory/adjustment/adjustment-list.component').then(
            (m) => m.AdjustmentListComponent
          ),
      },
      {
        path: 'adjustment/:id',
        loadComponent: () =>
          import('./features/inventory/adjustment/adjustment-edit.component').then(
            (m) => m.AdjustmentEditComponent
          ),
      },
      {
        path: 'stock-mutation',
        loadComponent: () =>
          import('./features/inventory/stock-mutation/stock-mutation-list.component').then(
            (m) => m.StockMutationListComponent
          ),
      },
      {
        path: 'stock-mutation/:id',
        loadComponent: () =>
          import('./features/inventory/stock-mutation/stock-mutation-edit.component').then(
            (m) => m.StockMutationEditComponent
          ),
      },
      {
        path: 'stock-opname',
        loadComponent: () =>
          import('./features/inventory/stock-opname/stock-opname-list.component').then(
            (m) => m.StockOpnameListComponent
          ),
      },
      {
        path: 'stock-opname/:id',
        loadComponent: () =>
          import('./features/inventory/stock-opname/stock-opname-edit.component').then(
            (m) => m.StockOpnameEditComponent
          ),
      },

      // Phase 6 — Penjualan, POS / Direct Sales, Retur & Piutang
      {
        path: 'sales-order',
        loadComponent: () =>
          import('./features/sales/sales-order/sales-order-list.component').then(
            (m) => m.SalesOrderListComponent
          ),
        data: { cash: false },
      },
      {
        path: 'sales-order/:id',
        loadComponent: () =>
          import('./features/sales/sales-order/sales-order-edit.component').then(
            (m) => m.SalesOrderEditComponent
          ),
        data: { cash: false },
      },
      {
        path: 'direct-sales',
        loadComponent: () =>
          import('./features/sales/sales-order/sales-order-list.component').then(
            (m) => m.SalesOrderListComponent
          ),
        data: { cash: true },
      },
      {
        path: 'direct-sales/:id',
        loadComponent: () =>
          import('./features/sales/sales-order/sales-order-edit.component').then(
            (m) => m.SalesOrderEditComponent
          ),
        data: { cash: true },
      },
      {
        path: 'direct-sales-payment',
        loadComponent: () =>
          import('./features/sales/direct-sales-payment/direct-sales-payment.component').then(
            (m) => m.DirectSalesPaymentComponent
          ),
      },
      {
        path: 'sales-order-return',
        loadComponent: () =>
          import('./features/sales/sales-order-return/sales-order-return-list.component').then(
            (m) => m.SalesOrderReturnListComponent
          ),
      },
      {
        path: 'sales-order-return/:id',
        loadComponent: () =>
          import('./features/sales/sales-order-return/sales-order-return-edit.component').then(
            (m) => m.SalesOrderReturnEditComponent
          ),
      },
      {
        path: 'payment',
        loadComponent: () =>
          import('./features/sales/payment/payment-list.component').then(
            (m) => m.PaymentListComponent
          ),
      },
      {
        path: 'payment/:id',
        loadComponent: () =>
          import('./features/sales/payment/payment-edit.component').then(
            (m) => m.PaymentEditComponent
          ),
      },

      // Phase 7 — Laporan Excel
      {
        path: 'report-payment',
        loadComponent: () =>
          import('./features/reports/report-download.component').then(
            (m) => m.ReportDownloadComponent
          ),
        data: { reportType: 'payment-cash' },
      },
      {
        path: 'report-sales',
        loadComponent: () =>
          import('./features/reports/report-download.component').then(
            (m) => m.ReportDownloadComponent
          ),
        data: { reportType: 'payment-sales' },
      },
      {
        path: 'report-payment-supplier',
        loadComponent: () =>
          import('./features/reports/report-download.component').then(
            (m) => m.ReportDownloadComponent
          ),
        data: { reportType: 'payment-supplier' },
      },

      {
        path: '404',
        loadComponent: () =>
          import('./features/error/not-found.component').then((m) => m.NotFoundComponent),
      },
      {
        path: '**',
        loadComponent: () =>
          import('./features/error/not-found.component').then((m) => m.NotFoundComponent),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'login',
  },
];
