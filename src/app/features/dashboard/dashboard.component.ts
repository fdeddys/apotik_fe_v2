import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  LucideAward,
  LucideCreditCard,
  LucideFileBarChart2,
  LucidePackageCheck,
  LucidePercent,
  LucidePill,
  LucideServer,
  LucideShieldCheck,
  LucideShoppingCart,
  LucideSliders,
  LucideUserCheck,
  LucideWarehouse,
} from '@lucide/angular';
import { AuthService } from '../../core/auth/auth.service';
import { AppConfigService } from '../../core/config/app-config.service';
import { APP_BRANDING } from '../../core/config/app-branding.config';
import { MenuService } from '../../core/menu/menu.service';
import { environment } from '../../../environments/environment';

interface QuickShortcut {
  route: string;
  title: string;
  subtitle: string;
  icon: 'pos' | 'kasir' | 'product' | 'receive' | 'stock' | 'report';
  cardHoverClass: string;
  iconWrapClass: string;
}

const ALL_SHORTCUTS: QuickShortcut[] = [
  {
    route: '/main/direct-sales',
    title: 'Direct Sales (POS)',
    subtitle: 'Penjualan tunai langsung apotek',
    icon: 'pos',
    cardHoverClass: 'hover:border-emerald-300 hover:bg-emerald-50/30',
    iconWrapClass: 'bg-emerald-50 text-emerald-600',
  },
  {
    route: '/main/direct-sales-payment',
    title: 'Kasir / Direct Payment',
    subtitle: 'Pelunasan split payment & cetak struk',
    icon: 'kasir',
    cardHoverClass: 'hover:border-amber-300 hover:bg-amber-50/30',
    iconWrapClass: 'bg-amber-50 text-amber-600',
  },
  {
    route: '/main/product',
    title: 'Master Produk',
    subtitle: 'Katalog obat, satuan & margin harga',
    icon: 'product',
    cardHoverClass: 'hover:border-teal-300 hover:bg-teal-50/30',
    iconWrapClass: 'bg-teal-50 text-teal-600',
  },
  {
    route: '/main/receive',
    title: 'Receiving Barang',
    subtitle: 'Penerimaan barang, Batch No & ED',
    icon: 'receive',
    cardHoverClass: 'hover:border-sky-300 hover:bg-sky-50/30',
    iconWrapClass: 'bg-sky-50 text-sky-600',
  },
  {
    route: '/main/stock',
    title: 'Stok & Batch Expired',
    subtitle: 'Monitoring stok per gudang & kartu stok',
    icon: 'stock',
    cardHoverClass: 'hover:border-indigo-300 hover:bg-indigo-50/30',
    iconWrapClass: 'bg-indigo-50 text-indigo-600',
  },
  {
    route: '/main/report-sales',
    title: 'Laporan Excel',
    subtitle: 'Ekspor laporan penjualan & kasir (.xlsx)',
    icon: 'report',
    cardHoverClass: 'hover:border-rose-300 hover:bg-rose-50/30',
    iconWrapClass: 'bg-rose-50 text-rose-600',
  },
];

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    LucideShoppingCart,
    LucideCreditCard,
    LucidePill,
    LucidePackageCheck,
    LucideWarehouse,
    LucideFileBarChart2,
    LucideServer,
    LucidePercent,
    LucideSliders,
    LucideUserCheck,
    LucideShieldCheck,
    LucideAward,
  ],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent {
  readonly authService = inject(AuthService);
  readonly appConfig = inject(AppConfigService);
  readonly menuService = inject(MenuService);
  readonly branding = APP_BRANDING;
  readonly env = environment;

  readonly visibleShortcuts = computed(() => {
    // Re-compute whenever allowedRoutes signal updates
    this.menuService.allowedRoutes();
    return ALL_SHORTCUTS.filter((item) => this.menuService.hasAccess(item.route));
  });
}
