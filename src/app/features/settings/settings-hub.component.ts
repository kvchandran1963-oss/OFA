import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { WorkContextStore } from '../../core/context/work-context.store';
import { ResolvedSetting } from '../../core/models/api-response.model';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { SettingsStore } from '../../core/settings/settings.store';
import { ThemeStore, UiDesignStyle } from '../../core/theme/theme.store';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

interface SectionMeta {
  key: string;
  titleEn: string;
  titleMl: string;
  subtitleEn: string;
  subtitleMl: string;
  icon: string;
}

const SECTIONS: readonly SectionMeta[] = [
  {
    key: 'inventory',
    titleEn: 'Inventory & Attributes',
    titleMl: 'സ്റ്റോക്ക് & ഐറ്റം സെറ്റിംഗ്സ്',
    subtitleEn: 'Sizes, Colours, Designs, Barcodes, Batch & Expiry, Multi-Godown & Item Tabs',
    subtitleMl: 'സൈസ്, കളർ, ഡിസൈൻ, ബാർകോഡ്, ബാച്ച് & എക്സ്പയറി, ഗോഡൗൺ, ടാബുകൾ',
    icon: 'fa-solid fa-boxes-stacked'
  },
  {
    key: 'partners',
    titleEn: 'Customers, Suppliers & Territory',
    titleMl: 'കസ്റ്റമർ, സപ്ലയർ & ഏരിയ',
    subtitleEn: 'Geo Routes, Credit Limit Controls, Party Bank/KYC, Salesman & Multi-Currency',
    subtitleMl: 'ഏരിയ/റൂട്ട്, ക്രെഡിറ്റ് പരിധി, ബാങ്ക്/KYC, സെയിൽസ്മാൻ, മൾട്ടി-കറൻസി',
    icon: 'fa-solid fa-address-book'
  },
  {
    key: 'sales',
    titleEn: 'Sales & Billing',
    titleMl: 'സെയിൽസ് & ബില്ലിംഗ്',
    subtitleEn: 'Payment modes, Discounts, Negative Stock, MRP pricing, Sq.Ft. billing',
    subtitleMl: 'പെയ്മെന്റ് രീതി, ഡിസ്കൗണ്ട്, നെഗറ്റീവ് സ്റ്റോക്ക്, MRP മാർജിൻ',
    icon: 'fa-solid fa-cart-shopping'
  },
  {
    key: 'purchase',
    titleEn: 'Purchase & Costing',
    titleMl: 'പർച്ചേസ് & വില നിർണ്ണയം',
    subtitleEn: 'Auto selling-rate calculation, Landing cost & Free quantity',
    subtitleMl: 'പർച്ചേസിൽ നിന്ന് വിൽപ്പന വില കണക്കാക്കൽ, വണ്ടിക്കൂലി/ചെലവുകൾ',
    icon: 'fa-solid fa-bag-shopping'
  },
  {
    key: 'tax',
    titleEn: 'Tax, GST, Cess & E-Way',
    titleMl: 'ജി.എസ്.ടി, സെസ് & ഇ-വേ ബിൽ',
    subtitleEn: 'Tax-inclusive billing, Composition mode, Cess/CigCess, E-Invoice & E-Way',
    subtitleMl: 'ടാക്സ് ഉൾപ്പെടുത്തിയ വില, സെസ്, ഇ-ഇൻവോയ്സ്, ഇ-വേ ബിൽ',
    icon: 'fa-solid fa-percent'
  },
  {
    key: 'accounting',
    titleEn: 'Accounting & Vouchers',
    titleMl: 'അക്കൗണ്ടിംഗ് & വൗച്ചറുകൾ',
    subtitleEn: 'Bill-by-bill Ageing, Cost Centres, Bank Accounts & Payment Approval',
    subtitleMl: 'കടം ബിൽ-തിരിച്ച് കണക്ക്, കോസ്റ്റ് സെന്റർ, ബാങ്ക്, പേയ്മെന്റ് അപ്രൂവൽ',
    icon: 'fa-solid fa-scale-balanced'
  },
  {
    key: 'documents',
    titleEn: 'Bill Types & Printing',
    titleMl: 'ബിൽ സീരീസ് & പ്രിന്റിംഗ്',
    subtitleEn: 'Invoice prefixes, Thermal/A4 paper size, Auto-print & Cost hiding',
    subtitleMl: 'ബിൽ നമ്പർ സീരീസ്, പേപ്പർ സൈസ്, വേഗത്തിലുള്ള പ്രിന്റിംഗ്',
    icon: 'fa-solid fa-file-invoice'
  },
  {
    key: 'company',
    titleEn: 'Company & Appearance',
    titleMl: 'കമ്പനി & ഡിസൈൻ ശൈലി',
    subtitleEn: 'ERP visual theme, Home GST State, Currency, Bank details & Terms',
    subtitleMl: 'സോഫ്റ്റ്‌വെയർ തീം, സംസ്ഥാന കോഡ്, കറൻസി, ബാങ്ക് വിവരങ്ങൾ',
    icon: 'fa-solid fa-building'
  },
  {
    key: 'production',
    titleEn: 'Production (BOM)',
    titleMl: 'നിർമ്മാണം / പ്രൊഡക്ഷൻ',
    subtitleEn: 'Bill of Materials recipes, Manufacturing stages & Wastage',
    subtitleMl: 'സാധനങ്ങൾ നിർമ്മിക്കുന്ന റെസിപ്പി (BOM), ഉൽപ്പാദന ഘട്ടങ്ങൾ',
    icon: 'fa-solid fa-industry'
  },
  {
    key: 'branchSync',
    titleEn: 'Multi-Branch Auto-Sync',
    titleMl: 'ബ്രാഞ്ച് ഓട്ടോ-സിങ്ക്',
    subtitleEn: 'Automatic inter-branch replication rules & percentage rate scaling',
    subtitleMl: 'ഒരു ബ്രാഞ്ചിൽ നിന്ന് മറ്റൊരു ബ്രാഞ്ചിലേക്ക് ഓട്ടോ-സിങ്ക് & വില ശതമാനം',
    icon: 'fa-solid fa-code-branch'
  }
];

const GROUP_LABELS: Record<string, { en: string; ml: string }> = {
  APPEARANCE: { en: 'Visual Theme & Layout', ml: 'ഡിസൈൻ & ലേഔട്ട്' },
  REGIONAL: { en: 'Country, Tax & Currency', ml: 'രാജ്യം, ടാക്സ് & കറൻസി' },
  BANKING: { en: 'Invoice Bank Details', ml: 'ബില്ലിലെ ബാങ്ക് വിവരങ്ങൾ' },
  PRINT_TEXT: { en: 'Invoice Footer & Declarations', ml: 'ബിൽ നിബന്ധനകൾ' },
  WAREHOUSE: { en: 'Godown & Store Management', ml: 'ഗോഡൗൺ & സ്റ്റോർ' },
  BATCH_EXPIRY: { en: 'Batch & Expiry Controls', ml: 'ബാച്ച് & എക്സ്പയറി' },
  BARCODE: { en: 'Barcode Generation & Scanning', ml: 'ബാർകോഡ് & സ്കാനിംഗ്' },
  ATTRIBUTES: { en: 'Product Attributes (Hide / Show Everywhere)', ml: 'ഐറ്റം ഗുണങ്ങൾ (Size / Colour / Design)' },
  ITEM_MASTER: { en: 'Item Master Features', ml: 'ഐറ്റം മാസ്റ്റർ സൗകര്യങ്ങൾ' },
  PRICING: { en: 'Rate & Margin Controls', ml: 'വില & മാർജിൻ നിയന്ത്രണം' },
  TRANSFERS: { en: 'Inter-Branch Stock Transfers', ml: 'സ്റ്റോക്ക് ട്രാൻസ്ഫർ' },
  BILLING: { en: 'Invoice & Entry Behaviour', ml: 'ബില്ലിംഗ് രീതി' },
  STOCK_CONTROL: { en: 'Stock Validation Rules', ml: 'സ്റ്റോക്ക് പരിശോധന' },
  DISCOUNTS: { en: 'Discount Rules', ml: 'ഡിസ്കൗണ്ട് രീതികൾ' },
  BUNDLES: { en: 'Combo / Kit Sales', ml: 'കിറ്റ് / കോംബോ വിൽപ്പന' },
  DIMENSIONS: { en: 'Area / Measurement Billing', ml: 'അളവ് (Sq.Ft) ബില്ലിംഗ്' },
  COSTING: { en: 'Landing Cost & Expenses', ml: 'വണ്ടിക്കൂലി & ചെലവുകൾ' },
  LEDGERS: { en: 'Ledgers & Bill Settlement', ml: 'ലെഡ്ജറുകളും ബിൽ സെറ്റിൽമെന്റും' },
  VOUCHERS: { en: 'Voucher Entry Helpers', ml: 'വൗച്ചർ സഹായികൾ' },
  CENTRES: { en: 'Profit & Cost Tracking', ml: 'കോസ്റ്റ് & അനലിറ്റിക്സ് സെന്ററുകൾ' },
  SECURITY: { en: 'Approvals & Controls', ml: 'സുരക്ഷ & അപ്രൂവൽ' },
  GST_CORE: { en: 'GST Behaviour', ml: 'ജി.എസ്.ടി അടിസ്ഥാന നിയമങ്ങൾ' },
  CESS: { en: 'Cess & Cigarette Cess', ml: 'സെസ് & സിഗരറ്റ് സെസ്' },
  MRP_TAX: { en: 'Tax on MRP Rules', ml: 'MRP-ന് മേലുള്ള നികുതി' },
  COMPLIANCE: { en: 'Government E-Invoice & E-Way', ml: 'ഇ-ഇൻവോയ്സ് & ഇ-വേ ബിൽ' },
  BILL_TYPES: { en: 'Document Numbering Series', ml: 'ബിൽ നമ്പർ സീരീസ്' },
  PRINTING: { en: 'Printer & Paper Setup', ml: 'പ്രിന്റർ & പേപ്പർ സൈസ്' },
  LINE_DISPLAY: { en: 'Columns Shown on Bills', ml: 'ബില്ലിൽ കാണിക്കേണ്ട കോളങ്ങൾ' },
  CORE: { en: 'Module Core Switch', ml: 'പ്രധാന സ്വിച്ച്' },
  REPLICATION: { en: 'Cross-Branch Sync Rules', ml: 'ബ്രാഞ്ച് സിങ്ക് നിയമങ്ങൾ' },
  TERRITORY: { en: 'Geo Area & Delivery Routes', ml: 'ഏരിയ & ഡെലിവറി റൂട്ടുകൾ' },
  CREDIT: { en: 'Customer Credit Limit & Blocking', ml: 'ക്രെഡിറ്റ് പരിധി & നിയന്ത്രണം' },
  KYC_BANK: { en: 'Bank Account & KYC Fields', ml: 'ബാങ്ക് അക്കൗണ്ട് & KYC വിവരങ്ങൾ' },
  SALES_TEAM: { en: 'Salesman & Broker Commissions', ml: 'സെയിൽസ്മാൻ & ഏജന്റ് കമ്മീഷൻ' },
  CURRENCY: { en: 'Foreign Currency & Exchange Rates', ml: 'വിദേശ കറൻസി & എക്സ്ചേഞ്ച് റേറ്റ്' }
};

type LangMode = 'both' | 'en' | 'ml';

@Component({
  selector: 'ofa-settings-hub',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      [title]="headerTitle()"
      [subtitle]="headerSubtitle()">
      <div class="header-actions">
        <div class="lang-switch" role="group" aria-label="Language guide switch">
          <button type="button" [class.active]="lang() === 'both'" (click)="lang.set('both')">EN + മലയാളം</button>
          <button type="button" [class.active]="lang() === 'en'" (click)="lang.set('en')">English</button>
          <button type="button" [class.active]="lang() === 'ml'" (click)="lang.set('ml')">മലയാളം</button>
        </div>

        @if (dirtyCount() > 0) {
          <button type="button" class="ofa-btn" (click)="discardChanges()">
            <i class="fa-solid fa-rotate-left"></i> Discard
          </button>
          <button type="button" class="ofa-btn ofa-btn-primary" [disabled]="saving()" (click)="saveAll()">
            <i class="fa-solid fa-floppy-disk"></i>
            {{ saving() ? 'Saving...' : 'Save Changes (' + dirtyCount() + ')' }}
          </button>
        }
      </div>
    </ofa-page-header>

    @if (toastMessage()) {
      <div class="ofa-card toast-banner">
        <i class="fa-solid fa-circle-check"></i>
        <span>{{ toastMessage() }}</span>
      </div>
    }

    <section class="ofa-card hub-toolbar">
      <div class="search-box">
        <i class="fa-solid fa-magnifying-glass"></i>
        <input
          type="search"
          [ngModel]="search()"
          (ngModelChange)="search.set($event)"
          placeholder="Search any setting in English, മലയാളം, or PHP key..." />
      </div>

      <div class="scope-box">
        <label class="scope-label">
          <i class="fa-solid fa-sitemap"></i>
          <span>Apply To:</span>
        </label>
        <select [ngModel]="editingScope()" (ngModelChange)="changeScope(+$event)">
          <option [ngValue]="1">Whole Company (All Branches Default)</option>
          @if (context.branchId()) {
            <option [ngValue]="2">
              Current Branch Override ({{ context.activeBranch().name }})
            </option>
          }
        </select>
      </div>

      <label class="filter-toggle">
        <input type="checkbox" [ngModel]="modifiedOnly()" (ngModelChange)="modifiedOnly.set($event)" />
        <span>Changed Only</span>
      </label>
    </section>

    <div class="hub-layout">
      <!-- Left Section Navigation Rail -->
      <aside class="ofa-card section-rail">
        @for (sec of availableSections(); track sec.key) {
          <button
            type="button"
            class="rail-item"
            [class.active]="activeSection() === sec.key && !search().trim()"
            (click)="selectSection(sec.key)">
            <span class="rail-icon"><i [class]="sec.icon"></i></span>
            <span class="rail-text">
              @if (lang() !== 'ml') {
                <strong>{{ sec.titleEn }}</strong>
              }
              @if (lang() !== 'en') {
                <small>{{ sec.titleMl }}</small>
              }
            </span>
            <span class="rail-count">{{ countBySection(sec.key) }}</span>
          </button>
        }
      </aside>

      <!-- Main Section Content -->
      <main class="section-body">
        @if (!search().trim() && currentSectionMeta(); as meta) {
          <div class="ofa-card section-intro">
            <div class="intro-icon"><i [class]="meta.icon"></i></div>
            <div>
              <h2>
                @if (lang() !== 'ml') { <span>{{ meta.titleEn }}</span> }
                @if (lang() === 'both') { <span class="sep">·</span> }
                @if (lang() !== 'en') { <span class="ml-title">{{ meta.titleMl }}</span> }
              </h2>
              @if (lang() !== 'ml') { <p class="intro-sub">{{ meta.subtitleEn }}</p> }
              @if (lang() !== 'en') { <p class="intro-sub ml-sub">{{ meta.subtitleMl }}</p> }
            </div>
          </div>
        }

        @for (group of groupedSettings(); track group.groupKey) {
          <section class="ofa-card group-card">
            <header class="group-header">
              <div>
                <h3>
                  @if (lang() !== 'ml') { <span>{{ group.titleEn }}</span> }
                  @if (lang() === 'both') { <span class="sep">·</span> }
                  @if (lang() !== 'en') { <span class="ml-group">{{ group.titleMl }}</span> }
                </h3>
              </div>
              <span class="group-count">{{ group.items.length }} settings</span>
            </header>

            <div class="rows-stack">
              @for (s of group.items; track s.key) {
                <article class="setting-row" [class.is-dirty]="isDirty(s.key)" [class.is-locked-scope]="!isAllowedInCurrentScope(s)">
                  <div class="row-left">
                    <div class="icon-badge">
                      <i [class]="s.icon || 'fa-solid fa-sliders'"></i>
                    </div>
                    <div class="row-content">
                      <div class="title-line">
                        @if (lang() !== 'ml') {
                          <span class="title-en">{{ s.label }}</span>
                        }
                        @if (lang() !== 'en') {
                          <span class="title-ml">{{ s.labelMl }}</span>
                        }
                      </div>

                      @if (lang() !== 'ml') {
                        <p class="explain-en">{{ s.description }}</p>
                      }
                      @if (lang() !== 'en') {
                        <p class="explain-ml">{{ s.descriptionMl }}</p>
                      }

                      <div class="meta-pills">
                        <span class="scope-chip" [class.overridden]="s.isOverridden">
                          <i class="fa-solid" [class.fa-building]="s.resolvedFromScope !== 2" [class.fa-code-branch]="s.resolvedFromScope === 2"></i>
                          {{ scopeSourceText(s) }}
                        </span>
                        @if (!isAllowedInCurrentScope(s)) {
                          <span class="company-lock-chip">
                            <i class="fa-solid fa-lock"></i> Company-wide setting (switch Apply To: Whole Company)
                          </span>
                        }
                        @if (s.legacyPhpKey) {
                          <code class="legacy-code">PHP: {{ s.legacyPhpKey }}</code>
                        }
                      </div>
                    </div>
                  </div>

                  <div class="row-control">
                    @switch (s.dataType) {
                      @case (1) {
                        <label class="ofa-switch" [class.disabled]="!isAllowedInCurrentScope(s)">
                          <input
                            type="checkbox"
                            [disabled]="!isAllowedInCurrentScope(s)"
                            [checked]="currentValue(s) === true"
                            (change)="updateDraft(s, $any($event.target).checked)" />
                          <span class="switch-slider"></span>
                          <span class="switch-state" [class.on]="currentValue(s) === true">
                            {{ currentValue(s) === true ? (lang() === 'ml' ? 'ഓൺ (ON)' : 'ON') : (lang() === 'ml' ? 'ഓഫ് (OFF)' : 'OFF') }}
                          </span>
                        </label>
                      }
                      @case (7) {
                        @if ((s.options?.length ?? 0) <= 4) {
                          <div class="segmented-ctrl">
                            @for (opt of s.options ?? []; track opt) {
                              <button
                                type="button"
                                [disabled]="!isAllowedInCurrentScope(s)"
                                [class.active]="currentValue(s) === opt"
                                (click)="updateDraft(s, opt)">
                                {{ opt }}
                              </button>
                            }
                          </div>
                        } @else {
                          <select
                            class="ctrl-input"
                            [disabled]="!isAllowedInCurrentScope(s)"
                            [ngModel]="currentValue(s)"
                            (ngModelChange)="updateDraft(s, $event)">
                            @for (opt of s.options ?? []; track opt) {
                              <option [value]="opt">{{ opt }}</option>
                            }
                          </select>
                        }
                      }
                      @case (2) {
                        <input
                          type="number"
                          class="ctrl-input num-input"
                          [disabled]="!isAllowedInCurrentScope(s)"
                          [attr.min]="s.min ?? null"
                          [attr.max]="s.max ?? null"
                          [ngModel]="currentValue(s)"
                          (ngModelChange)="updateDraft(s, +$event)" />
                      }
                      @case (3) {
                        <input
                          type="number"
                          step="0.01"
                          class="ctrl-input num-input"
                          [disabled]="!isAllowedInCurrentScope(s)"
                          [attr.min]="s.min ?? null"
                          [attr.max]="s.max ?? null"
                          [ngModel]="currentValue(s)"
                          (ngModelChange)="updateDraft(s, +$event)" />
                      }
                      @case (4) {
                        <input
                          type="number"
                          step="0.01"
                          class="ctrl-input num-input"
                          [ngModel]="currentValue(s)"
                          (ngModelChange)="updateDraft(s, +$event)" />
                      }
                      @case (5) {
                        <input
                          type="number"
                          step="0.01"
                          class="ctrl-input num-input"
                          [ngModel]="currentValue(s)"
                          (ngModelChange)="updateDraft(s, +$event)" />
                      }
                      @default {
                        <input
                          type="text"
                          class="ctrl-input text-input"
                          [disabled]="!isAllowedInCurrentScope(s)"
                          [ngModel]="currentValue(s)"
                          (ngModelChange)="updateDraft(s, $event)" />
                      }
                    }
                  </div>
                </article>
              }
            </div>
          </section>
        }

        @if (groupedSettings().length === 0) {
          <div class="ofa-card empty-box">
            <i class="fa-solid fa-sliders"></i>
            <p>No settings match your current search/filter or your SuperAdmin package policy.</p>
          </div>
        }
      </main>
    </div>
  `,
  styles: [`
    .header-actions { display: flex; align-items: center; gap: 0.6rem; flex-wrap: wrap; }
    .lang-switch { display: inline-flex; border: 1px solid var(--ofa-border); border-radius: 999px; overflow: hidden; background: var(--ofa-surface); }
    .lang-switch button { border: none; background: transparent; padding: 0.38rem 0.75rem; font-size: 0.82rem; font-weight: 600; cursor: pointer; }
    .lang-switch button.active { background: var(--ofa-primary); color: #fff; }
    .toast-banner { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.9rem; color: var(--ofa-primary); font-weight: 600; }

    .hub-toolbar { display: flex; align-items: center; gap: 0.9rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .search-box { flex: 1; min-width: 240px; position: relative; display: flex; align-items: center; }
    .search-box i { position: absolute; left: 0.75rem; color: var(--ofa-muted); }
    .search-box input { width: 100%; padding: 0.5rem 0.75rem 0.5rem 2.15rem; border: 1px solid var(--ofa-border); border-radius: 8px; }
    .scope-box { display: flex; align-items: center; gap: 0.45rem; }
    .scope-label { font-size: 0.82rem; font-weight: 600; display: inline-flex; align-items: center; gap: 0.35rem; color: var(--ofa-muted); }
    .scope-box select { padding: 0.45rem 0.7rem; border: 1px solid var(--ofa-border); border-radius: 8px; font-size: 0.86rem; }
    .filter-toggle { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.84rem; font-weight: 600; cursor: pointer; }

    .hub-layout { display: grid; grid-template-columns: 270px 1fr; gap: 1rem; align-items: start; }
    .section-rail { padding: 0.55rem; display: flex; flex-direction: column; gap: 0.3rem; position: sticky; top: 1rem; }
    .rail-item {
      display: flex; align-items: center; gap: 0.65rem; width: 100%; text-align: left;
      padding: 0.6rem 0.7rem; border: 1px solid transparent; border-radius: 9px;
      background: transparent; cursor: pointer; transition: all 0.15s ease;
    }
    .rail-item:hover { background: var(--ofa-bg-subtle, rgba(0,0,0,0.03)); }
    .rail-item.active { background: var(--ofa-primary); color: #fff; }
    .rail-icon { width: 2rem; height: 2rem; border-radius: 8px; display: grid; place-items: center; background: rgba(0,0,0,0.06); flex-shrink: 0; }
    .rail-item.active .rail-icon { background: rgba(255,255,255,0.2); }
    .rail-text { flex: 1; display: flex; flex-direction: column; line-height: 1.25; }
    .rail-text strong { font-size: 0.86rem; }
    .rail-text small { font-size: 0.74rem; opacity: 0.85; margin-top: 0.1rem; }
    .rail-count { font-size: 0.74rem; font-weight: 700; padding: 0.15rem 0.45rem; border-radius: 999px; background: rgba(0,0,0,0.08); }
    .rail-item.active .rail-count { background: rgba(255,255,255,0.22); }

    .section-body { display: flex; flex-direction: column; gap: 0.9rem; }
    .section-intro { display: flex; align-items: center; gap: 0.9rem; }
    .intro-icon { width: 3rem; height: 3rem; border-radius: 12px; display: grid; place-items: center; font-size: 1.3rem; background: var(--ofa-primary); color: #fff; flex-shrink: 0; }
    .section-intro h2 { margin: 0; font-size: 1.08rem; display: flex; flex-wrap: wrap; gap: 0.35rem; align-items: center; }
    .ml-title { color: var(--ofa-primary); font-size: 0.98rem; }
    .intro-sub { margin: 0.2rem 0 0; font-size: 0.85rem; color: var(--ofa-muted); }
    .ml-sub { font-size: 0.82rem; }
    .sep { opacity: 0.45; }

    .group-card { padding: 0; overflow: hidden; }
    .group-header { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; border-bottom: 1px solid var(--ofa-border); background: var(--ofa-bg-subtle, rgba(0,0,0,0.02)); }
    .group-header h3 { margin: 0; font-size: 0.94rem; display: flex; gap: 0.35rem; flex-wrap: wrap; }
    .ml-group { color: var(--ofa-muted); font-weight: 500; }
    .group-count { font-size: 0.78rem; color: var(--ofa-muted); }

    .rows-stack { display: flex; flex-direction: column; }
    .setting-row {
      display: flex; justify-content: space-between; align-items: center; gap: 1.25rem;
      padding: 0.95rem 1rem; border-bottom: 1px solid var(--ofa-border);
    }
    .setting-row:last-child { border-bottom: none; }
    .setting-row.is-dirty { background: rgba(37, 99, 235, 0.04); border-left: 3px solid var(--ofa-primary); }
    .setting-row.is-locked-scope { opacity: 0.65; }

    .row-left { display: flex; align-items: flex-start; gap: 0.85rem; flex: 1; }
    .icon-badge {
      width: 2.35rem; height: 2.35rem; border-radius: 10px;
      display: grid; place-items: center; flex-shrink: 0;
      background: rgba(37, 99, 235, 0.1); color: var(--ofa-primary); font-size: 1rem;
    }
    .row-content { flex: 1; }
    .title-line { display: flex; flex-direction: column; gap: 0.1rem; }
    .title-en { font-weight: 700; font-size: 0.95rem; }
    .title-ml { font-weight: 600; font-size: 0.88rem; color: var(--ofa-primary); }
    .explain-en { margin: 0.3rem 0 0; font-size: 0.84rem; color: var(--ofa-text); line-height: 1.4; }
    .explain-ml { margin: 0.18rem 0 0; font-size: 0.82rem; color: var(--ofa-muted); line-height: 1.45; }

    .meta-pills { display: flex; flex-wrap: wrap; gap: 0.45rem; margin-top: 0.45rem; align-items: center; }
    .scope-chip, .company-lock-chip, .legacy-code {
      font-size: 0.72rem; padding: 0.12rem 0.48rem; border-radius: 999px;
      border: 1px solid var(--ofa-border); color: var(--ofa-muted); display: inline-flex; align-items: center; gap: 0.3rem;
    }
    .scope-chip.overridden { border-color: var(--ofa-primary); color: var(--ofa-primary); font-weight: 600; }
    .company-lock-chip { color: #b45309; border-color: #f59e0b; background: #fffbeb; }

    .row-control { flex-shrink: 0; min-width: 170px; display: flex; justify-content: flex-end; }
    .ctrl-input { padding: 0.45rem 0.65rem; border: 1px solid var(--ofa-border); border-radius: 8px; font-size: 0.88rem; width: 100%; }
    .num-input { max-width: 130px; text-align: right; }
    .text-input { min-width: 200px; }

    .segmented-ctrl { display: inline-flex; border: 1px solid var(--ofa-border); border-radius: 8px; overflow: hidden; }
    .segmented-ctrl button { border: none; background: var(--ofa-surface); padding: 0.4rem 0.65rem; font-size: 0.8rem; font-weight: 600; cursor: pointer; border-right: 1px solid var(--ofa-border); }
    .segmented-ctrl button:last-child { border-right: none; }
    .segmented-ctrl button.active { background: var(--ofa-primary); color: #fff; }

    .ofa-switch { display: inline-flex; align-items: center; gap: 0.55rem; cursor: pointer; position: relative; }
    .ofa-switch input { position: absolute; opacity: 0; width: 0; height: 0; }
    .switch-slider {
      width: 44px; height: 24px; border-radius: 999px; background: #cbd5e1;
      position: relative; transition: background 0.18s ease;
    }
    .switch-slider::after {
      content: ''; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px;
      border-radius: 50%; background: #fff; transition: transform 0.18s ease; box-shadow: 0 1px 3px rgba(0,0,0,0.2);
    }
    .ofa-switch input:checked + .switch-slider { background: var(--ofa-primary); }
    .ofa-switch input:checked + .switch-slider::after { transform: translateX(20px); }
    .switch-state { font-size: 0.82rem; font-weight: 700; color: var(--ofa-muted); min-width: 48px; }
    .switch-state.on { color: var(--ofa-primary); }

    .empty-box { text-align: center; padding: 2.5rem 1rem; color: var(--ofa-muted); }
    .empty-box i { font-size: 1.8rem; margin-bottom: 0.5rem; }

    @media (max-width: 960px) {
      .hub-layout { grid-template-columns: 1fr; }
      .section-rail { position: static; flex-direction: row; flex-wrap: wrap; }
      .rail-item { width: auto; }
      .setting-row { flex-direction: column; align-items: flex-start; }
      .row-control { width: 100%; justify-content: flex-start; }
    }
  `]
})
export class SettingsHubComponent implements OnInit {
  private readonly api = inject(OfaApiService);
  private readonly store = inject(SettingsStore);
  private readonly route = inject(ActivatedRoute);
  private readonly theme = inject(ThemeStore);
  readonly context = inject(WorkContextStore);

  readonly lang = signal<LangMode>('both');
  readonly search = signal('');
  readonly activeSection = signal('inventory');
  readonly editingScope = signal<number>(1); // 1 = Company, 2 = Branch
  readonly modifiedOnly = signal(false);
  readonly drafts = signal<Record<string, unknown>>({});
  readonly saving = signal(false);
  readonly toastMessage = signal('');

  readonly settings = this.store.settings;

  readonly availableSections = computed(() => {
    const present = new Set(this.settings().map(s => s.section));
    return SECTIONS.filter(sec => present.has(sec.key));
  });

  readonly currentSectionMeta = computed(() =>
    SECTIONS.find(s => s.key === this.activeSection()) ?? null
  );

  readonly dirtyCount = computed(() => Object.keys(this.drafts()).length);

  readonly headerTitle = computed(() =>
    this.activeSection() === 'inventory' && !this.search().trim()
      ? 'Inventory & Tenant Settings'
      : 'Tenant Settings Hub'
  );

  readonly headerSubtitle = computed(() =>
    this.lang() === 'ml'
      ? 'കമ്പനിയുടെയും ബ്രാഞ്ചിന്റെയും എല്ലാ സെറ്റിംഗ്സുകളും ലളിതമായി ഇവിടെ ഓൺ/ഓഫ് ചെയ്യാം'
      : 'Configure only the features SuperAdmin enabled for your company — with simple English & Malayalam guides on every switch'
  );

  readonly filteredSettings = computed<ResolvedSetting[]>(() => {
    const q = this.search().trim().toLowerCase();
    const sec = this.activeSection();
    const onlyModified = this.modifiedOnly();
    const draftObj = this.drafts();

    return this.settings().filter(s => {
      if (!q && s.section !== sec) return false;
      if (onlyModified && !s.isOverridden && !(s.key in draftObj)) return false;
      if (!q) return true;
      return s.key.toLowerCase().includes(q)
        || s.label.toLowerCase().includes(q)
        || s.labelMl.toLowerCase().includes(q)
        || s.description.toLowerCase().includes(q)
        || s.descriptionMl.toLowerCase().includes(q)
        || (s.legacyPhpKey ?? '').toLowerCase().includes(q);
    });
  });

  readonly groupedSettings = computed(() => {
    const map = new Map<string, ResolvedSetting[]>();
    for (const s of this.filteredSettings()) {
      const list = map.get(s.group) ?? [];
      list.push(s);
      map.set(s.group, list);
    }
    return Array.from(map.entries()).map(([groupKey, items]) => {
      const labels = GROUP_LABELS[groupKey] ?? { en: groupKey, ml: groupKey };
      return { groupKey, titleEn: labels.en, titleMl: labels.ml, items };
    });
  });

  ngOnInit(): void {
    const defaultSection = (this.route.snapshot.data['defaultSection'] as string | undefined)
      ?? this.route.snapshot.queryParamMap.get('section');
    if (defaultSection) this.activeSection.set(defaultSection);
    this.load();
  }

  load(): void {
    const branchId = this.editingScope() === 2 ? this.context.branchId() : null;
    this.api.getSettings(branchId).subscribe(res => {
      if (res.success && res.data) {
        this.store.hydrate(res.data);
        const sections = this.availableSections();
        if (sections.length > 0 && !sections.some(s => s.key === this.activeSection())) {
          this.activeSection.set(sections[0].key);
        }
      }
    });
  }

  selectSection(key: string): void {
    this.search.set('');
    this.activeSection.set(key);
  }

  changeScope(scope: number): void {
    this.editingScope.set(scope);
    this.drafts.set({});
    this.load();
  }

  countBySection(sectionKey: string): number {
    return this.settings().filter(s => s.section === sectionKey).length;
  }

  currentValue(s: ResolvedSetting): unknown {
    const d = this.drafts();
    return s.key in d ? d[s.key] : s.value;
  }

  isDirty(key: string): boolean {
    return key in this.drafts();
  }

  isAllowedInCurrentScope(s: ResolvedSetting): boolean {
    if (!s.allowedScopes || s.allowedScopes.length === 0) return true;
    return s.allowedScopes.includes(this.editingScope());
  }

  scopeSourceText(s: ResolvedSetting): string {
    if (s.resolvedFromScope === 2) return 'Branch Override';
    if (s.resolvedFromScope === 1) return 'Company Setting';
    return 'System Default';
  }

  updateDraft(s: ResolvedSetting, nextValue: unknown): void {
    const current = { ...this.drafts() };
    if (nextValue === s.value) {
      delete current[s.key];
    } else {
      current[s.key] = nextValue;
    }
    this.drafts.set(current);
  }

  discardChanges(): void {
    this.drafts.set({});
  }

  saveAll(): void {
    const entries = Object.entries(this.drafts());
    if (entries.length === 0) return;

    this.saving.set(true);
    const scope = this.editingScope();
    const branchId = scope >= 2 ? this.context.branchId() : null;

    this.api.saveSettings({
      scope,
      branchId,
      items: entries.map(([key, value]) => ({ key, value }))
    }).subscribe({
      next: res => {
        this.saving.set(false);
        if (res.success) {
          const preset = this.drafts()['ui.designPreset'];
          if (typeof preset === 'string') {
            this.theme.setStyle(preset as UiDesignStyle);
          }
          this.drafts.set({});
          this.toastMessage.set(`Saved ${entries.length} setting change(s) successfully.`);
          this.load();
        }
      },
      error: () => {
        this.saving.set(false);
      }
    });
  }
}
