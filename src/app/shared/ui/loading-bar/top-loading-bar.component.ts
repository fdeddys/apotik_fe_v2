import { Component, inject } from '@angular/core';
import { LoadingService } from './loading.service';

@Component({
  selector: 'app-top-loading-bar',
  standalone: true,
  template: `
    @if (loadingService.isLoading()) {
      <div class="fixed top-0 left-0 right-0 h-1 z-[10000] overflow-hidden bg-white/30">
        <div
          class="h-full w-1/3 rounded-r-full animate-[loadingSlide_1.1s_ease-in-out_infinite]"
          style="background: linear-gradient(90deg, var(--brand-gradient-from), var(--brand-gradient-to));"
        ></div>
      </div>
    }
  `,
  styles: `
    @keyframes loadingSlide {
      0% { transform: translateX(-100%); }
      50% { transform: translateX(140%); }
      100% { transform: translateX(350%); }
    }
  `,
})
export class TopLoadingBarComponent {
  readonly loadingService = inject(LoadingService);
}
