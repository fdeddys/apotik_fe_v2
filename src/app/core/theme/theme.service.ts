import { Injectable, computed, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { APP_BRANDING } from '../config/app-branding.config';
import {
  THEME_PRESETS,
  THEME_PRESET_LIST,
  ThemeCssVars,
  ThemePreset,
  ThemePresetId,
} from './theme.config';

const THEME_STORAGE_KEY = 'apotik_v2_theme_preset';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  readonly presets: ThemePreset[] = THEME_PRESET_LIST;
  readonly activePresetId = signal<ThemePresetId>(this.loadSavedPreset());
  readonly activePreset = computed(() => THEME_PRESETS[this.activePresetId()]);

  constructor() {
    this.applyVars(this.activePreset().cssVars);
  }

  setPreset(presetId: ThemePresetId): void {
    const preset = THEME_PRESETS[presetId];
    if (!preset) return;
    this.activePresetId.set(presetId);
    this.applyVars(preset.cssVars);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, presetId);
    } catch {
      // ignore storage quota / private mode errors
    }
  }

  /** Allows overriding individual CSS theme variables dynamically if needed later */
  applyCustomVars(overrides: Partial<ThemeCssVars>): void {
    const root = this.document.documentElement;
    Object.entries(overrides).forEach(([key, value]) => {
      if (value) root.style.setProperty(key, value);
    });
  }

  private loadSavedPreset(): ThemePresetId {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemePresetId | null;
      if (saved && THEME_PRESETS[saved]) {
        return saved;
      }
    } catch {
      // ignore storage issues
    }
    return APP_BRANDING.defaultTheme;
  }

  private applyVars(vars: ThemeCssVars): void {
    const root = this.document.documentElement;
    Object.entries(vars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });
  }
}
