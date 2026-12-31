import { Injectable, effect, signal } from '@angular/core';

export type UiDesignStyle =
  | 'cobalt-ocean'
  | 'deep-teal'
  | 'indigo-saas'
  | 'emerald-pro'
  | 'slate-graphite'
  | 'coffee-bronze'
  | 'abm4'
  | 'tally';

export interface UiStyleOption {
  id: UiDesignStyle;
  name: string;
  tagline: string;
  previewHex: string;
  accentHex: string;
}

export const UI_DESIGN_STYLES: readonly UiStyleOption[] = [
  {
    id: 'cobalt-ocean',
    name: 'Cobalt Ocean ERP',
    tagline: 'Midnight Navy Sidebar + Cyan Active Glow + Emerald CTA',
    previewHex: '#0a2463',
    accentHex: '#0d9488'
  },
  {
    id: 'deep-teal',
    name: 'Deep Teal Ocean',
    tagline: 'Teal Topbar + Crisp White Card Sidebar + Ice Cyan Canvas',
    previewHex: '#0e5a6f',
    accentHex: '#0891b2'
  },
  {
    id: 'indigo-saas',
    name: 'Royal Indigo Studio',
    tagline: 'Royal Indigo Topbar + Floating White Sidebar + Soft Lavender Canvas',
    previewHex: '#3730a3',
    accentHex: '#4f46e5'
  },
  {
    id: 'emerald-pro',
    name: 'Emerald Botanical',
    tagline: 'Forest Emerald Topbar + Crisp White Sidebar + Mint Canvas',
    previewHex: '#047857',
    accentHex: '#059669'
  },
  {
    id: 'slate-graphite',
    name: 'Slate Graphite Pro',
    tagline: 'Charcoal Slate Topbar + Steel Accent + Cool Mist Canvas',
    previewHex: '#2c3e55',
    accentHex: '#3b5978'
  },
  {
    id: 'coffee-bronze',
    name: 'Coffee Bronze Atelier',
    tagline: 'Espresso Bronze Topbar + Warm Ivory Canvas',
    previewHex: '#6b3a17',
    accentHex: '#8c4c1f'
  },
  {
    id: 'abm4',
    name: 'ABM4 Classic ERP',
    tagline: 'Compact Top Ribbon + Legacy High-Density Workspace',
    previewHex: '#155eef',
    accentHex: '#155eef'
  },
  {
    id: 'tally',
    name: 'Tally Prime Style',
    tagline: 'Emerald Top Strip + Right Function Shortcut Strip + Ledger Beige',
    previewHex: '#006a4e',
    accentHex: '#f5b800'
  }
];

const STORAGE_KEY = 'ofa_ui_design_style';

const LEGACY_STYLE_MAP: Record<string, UiDesignStyle> = {
  'modern-saas': 'indigo-saas',
  'enterprise-grid': 'slate-graphite'
};

const VALID_STYLES = new Set<string>(UI_DESIGN_STYLES.map((s) => s.id));

@Injectable({ providedIn: 'root' })
export class ThemeStore {
  readonly options = UI_DESIGN_STYLES;
  readonly style = signal<UiDesignStyle>(this.loadInitialStyle());

  constructor() {
    effect(() => {
      const current = this.style();
      document.documentElement.setAttribute('data-ofa-style', current);
      try {
        localStorage.setItem(STORAGE_KEY, current);
      } catch {
        // Ignore storage quota / private mode issues
      }
    });
  }

  setStyle(next: UiDesignStyle | string): void {
    const mapped = LEGACY_STYLE_MAP[next] ?? next;
    if (VALID_STYLES.has(mapped)) {
      this.style.set(mapped as UiDesignStyle);
    }
  }

  currentMeta(): UiStyleOption {
    return UI_DESIGN_STYLES.find((s) => s.id === this.style()) ?? UI_DESIGN_STYLES[0];
  }

  private loadInitialStyle(): UiDesignStyle {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved && saved in LEGACY_STYLE_MAP) {
        return LEGACY_STYLE_MAP[saved];
      }
      if (saved && VALID_STYLES.has(saved)) {
        return saved as UiDesignStyle;
      }
    } catch {
      // Ignore
    }
    return 'cobalt-ocean';
  }
}
