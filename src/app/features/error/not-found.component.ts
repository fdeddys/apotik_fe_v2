import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowLeft } from '@lucide/angular';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink, LucideArrowLeft],
  template: `
    <section class="app-card p-10 max-w-lg mx-auto text-center">
      <div
        class="text-6xl font-extrabold tracking-tight"
        style="color: var(--brand-primary);"
      >
        404
      </div>
      <h2 class="text-lg font-bold text-slate-800 mt-2 m-0">Halaman Tidak Ditemukan</h2>
      <p class="text-xs text-slate-500 mt-2">
        Alamat yang Anda buka tidak tersedia atau sudah dipindahkan.
      </p>
      <div class="mt-6">
        <a routerLink="/main" class="btn-brand-gradient inline-flex items-center gap-2 text-xs no-underline">
          <svg lucideArrowLeft [size]="14"></svg>
          <span>Kembali ke Dashboard</span>
        </a>
      </div>
    </section>
  `,
})
export class NotFoundComponent {}
