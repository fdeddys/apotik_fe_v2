import { Component, computed, input } from '@angular/core';
import {
  LucideArrowLeftRight,
  LucideBox,
  LucideClipboardCheck,
  LucideCreditCard,
  LucideFileBarChart2,
  LucideFolder,
  LucideHistory,
  LucideLayoutDashboard,
  LucidePackageCheck,
  LucidePill,
  LucideRotateCcw,
  LucideSettings,
  LucideShieldCheck,
  LucideShoppingCart,
  LucideSliders,
  LucideTag,
  LucideTruck,
  LucideUsers,
  LucideWarehouse,
} from '@lucide/angular';

type ResolvedIcon =
  | 'dashboard'
  | 'pill'
  | 'sales'
  | 'payment'
  | 'purchasing'
  | 'receiving'
  | 'return'
  | 'warehouse'
  | 'mutation'
  | 'opname'
  | 'history'
  | 'report'
  | 'users'
  | 'security'
  | 'settings'
  | 'params'
  | 'tag'
  | 'box'
  | 'folder';

@Component({
  selector: 'app-menu-icon',
  standalone: true,
  imports: [
    LucideLayoutDashboard,
    LucidePill,
    LucideShoppingCart,
    LucideCreditCard,
    LucideTruck,
    LucidePackageCheck,
    LucideRotateCcw,
    LucideWarehouse,
    LucideArrowLeftRight,
    LucideClipboardCheck,
    LucideHistory,
    LucideFileBarChart2,
    LucideUsers,
    LucideShieldCheck,
    LucideSettings,
    LucideSliders,
    LucideTag,
    LucideBox,
    LucideFolder,
  ],
  template: `
    @switch (iconKey()) {
      @case ('dashboard') { <svg lucideLayoutDashboard [size]="size()" class="shrink-0"></svg> }
      @case ('pill') { <svg lucidePill [size]="size()" class="shrink-0"></svg> }
      @case ('sales') { <svg lucideShoppingCart [size]="size()" class="shrink-0"></svg> }
      @case ('payment') { <svg lucideCreditCard [size]="size()" class="shrink-0"></svg> }
      @case ('purchasing') { <svg lucideTruck [size]="size()" class="shrink-0"></svg> }
      @case ('receiving') { <svg lucidePackageCheck [size]="size()" class="shrink-0"></svg> }
      @case ('return') { <svg lucideRotateCcw [size]="size()" class="shrink-0"></svg> }
      @case ('warehouse') { <svg lucideWarehouse [size]="size()" class="shrink-0"></svg> }
      @case ('mutation') { <svg lucideArrowLeftRight [size]="size()" class="shrink-0"></svg> }
      @case ('opname') { <svg lucideClipboardCheck [size]="size()" class="shrink-0"></svg> }
      @case ('history') { <svg lucideHistory [size]="size()" class="shrink-0"></svg> }
      @case ('report') { <svg lucideFileBarChart2 [size]="size()" class="shrink-0"></svg> }
      @case ('users') { <svg lucideUsers [size]="size()" class="shrink-0"></svg> }
      @case ('security') { <svg lucideShieldCheck [size]="size()" class="shrink-0"></svg> }
      @case ('settings') { <svg lucideSettings [size]="size()" class="shrink-0"></svg> }
      @case ('params') { <svg lucideSliders [size]="size()" class="shrink-0"></svg> }
      @case ('tag') { <svg lucideTag [size]="size()" class="shrink-0"></svg> }
      @case ('box') { <svg lucideBox [size]="size()" class="shrink-0"></svg> }
      @default { <svg lucideFolder [size]="size()" class="shrink-0"></svg> }
    }
  `,
})
export class AppMenuIconComponent {
  readonly link = input<string>('');
  readonly name = input<string>('');
  readonly rawIcon = input<string>('');
  readonly size = input<number>(17);

  readonly iconKey = computed<ResolvedIcon>(() => {
    const combined = `${this.link()} ${this.name()} ${this.rawIcon()}`.toLowerCase();

    if (combined.includes('dashboard') || combined.includes('home')) return 'dashboard';
    if (combined.includes('direct-sales') || combined.includes('sales-order') || combined.includes('penjualan')) return 'sales';
    if (combined.includes('payment') || combined.includes('bayar') || combined.includes('kasir')) return 'payment';
    if (combined.includes('purchase-order') || combined.includes('supplier') || combined.includes('pembelian')) return 'purchasing';
    if (combined.includes('receive') && !combined.includes('return')) return 'receiving';
    if (combined.includes('return') || combined.includes('retur')) return 'return';
    if (combined.includes('mutation') || combined.includes('mutasi')) return 'mutation';
    if (combined.includes('opname') || combined.includes('adjustment')) return 'opname';
    if (combined.includes('history') || combined.includes('price-history')) return 'history';
    if (combined.includes('warehouse') || combined.includes('stock') || combined.includes('gudang') || combined.includes('inventory')) return 'warehouse';
    if (combined.includes('report') || combined.includes('laporan')) return 'report';
    if (combined.includes('product') || combined.includes('obat') || combined.includes('brand')) return 'pill';
    if (combined.includes('customer') || combined.includes('pelanggan') || combined.includes('salesman') || combined.includes('user')) return 'users';
    if (combined.includes('role') || combined.includes('access') || combined.includes('security')) return 'security';
    if (combined.includes('param') || combined.includes('lookup')) return 'params';
    if (combined.includes('setting') || combined.includes('admin') || combined.includes('system')) return 'settings';
    if (combined.includes('master')) return 'box';
    return 'folder';
  });
}
