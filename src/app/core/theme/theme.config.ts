export type ThemePresetId = 'pharmacy-green' | 'coral-orange' | 'ocean-blue' | 'royal-indigo';

export interface ThemeCssVars {
  '--brand-gradient-from': string;
  '--brand-gradient-to': string;
  '--brand-primary': string;
  '--brand-primary-hover': string;
  '--brand-primary-soft': string;
  '--brand-primary-border': string;
  '--brand-ring': string;
  '--brand-action-bg': string;
  '--brand-action-hover': string;
  '--brand-shadow-rgb': string;
}

export interface ThemePreset {
  id: ThemePresetId;
  label: string;
  description: string;
  previewGradient: string;
  cssVars: ThemeCssVars;
}

export const THEME_PRESETS: Record<ThemePresetId, ThemePreset> = {
  'pharmacy-green': {
    id: 'pharmacy-green',
    label: 'Green',
    description: 'Emerald – Teal',
    previewGradient: 'linear-gradient(90deg, #059669 0%, #0d9488 100%)',
    cssVars: {
      '--brand-gradient-from': '#059669',
      '--brand-gradient-to': '#0d9488',
      '--brand-primary': '#059669',
      '--brand-primary-hover': '#047857',
      '--brand-primary-soft': '#ecfdf5',
      '--brand-primary-border': '#6ee7b7',
      '--brand-ring': 'rgba(5, 150, 105, 0.22)',
      '--brand-action-bg': '#f59e0b',
      '--brand-action-hover': '#d97706',
      '--brand-shadow-rgb': '5, 150, 105',
    },
  },
  'coral-orange': {
    id: 'coral-orange',
    label: 'Orange',
    description: 'Orange – Coral Red',
    previewGradient: 'linear-gradient(90deg, #ff7a00 0%, #e5194b 100%)',
    cssVars: {
      '--brand-gradient-from': '#ff7a00',
      '--brand-gradient-to': '#e5194b',
      '--brand-primary': '#f97316',
      '--brand-primary-hover': '#ea580c',
      '--brand-primary-soft': '#fff7ed',
      '--brand-primary-border': '#fdba74',
      '--brand-ring': 'rgba(249, 115, 22, 0.22)',
      '--brand-action-bg': '#ff8a00',
      '--brand-action-hover': '#e67600',
      '--brand-shadow-rgb': '239, 68, 68',
    },
  },
  'ocean-blue': {
    id: 'ocean-blue',
    label: 'Blue',
    description: 'Sky – Royal Blue',
    previewGradient: 'linear-gradient(90deg, #0284c7 0%, #2563eb 100%)',
    cssVars: {
      '--brand-gradient-from': '#0284c7',
      '--brand-gradient-to': '#2563eb',
      '--brand-primary': '#0284c7',
      '--brand-primary-hover': '#0369a1',
      '--brand-primary-soft': '#f0f9ff',
      '--brand-primary-border': '#7dd3fc',
      '--brand-ring': 'rgba(2, 132, 199, 0.22)',
      '--brand-action-bg': '#f59e0b',
      '--brand-action-hover': '#d97706',
      '--brand-shadow-rgb': '2, 132, 199',
    },
  },
  'royal-indigo': {
    id: 'royal-indigo',
    label: 'Indigo',
    description: 'Indigo – Violet',
    previewGradient: 'linear-gradient(90deg, #4f46e5 0%, #7c3aed 100%)',
    cssVars: {
      '--brand-gradient-from': '#4f46e5',
      '--brand-gradient-to': '#7c3aed',
      '--brand-primary': '#4f46e5',
      '--brand-primary-hover': '#4338ca',
      '--brand-primary-soft': '#eef2ff',
      '--brand-primary-border': '#a5b4fc',
      '--brand-ring': 'rgba(79, 70, 229, 0.22)',
      '--brand-action-bg': '#f59e0b',
      '--brand-action-hover': '#d97706',
      '--brand-shadow-rgb': '79, 70, 229',
    },
  },
};

export const THEME_PRESET_LIST: ThemePreset[] = Object.values(THEME_PRESETS);
