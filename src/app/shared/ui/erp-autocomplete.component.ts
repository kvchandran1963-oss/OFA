import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, Output, forwardRef, inject, signal } from '@angular/core';
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { ApiResponse } from '../../core/models/api-response.model';

@Component({
  selector: 'ofa-erp-autocomplete',
  standalone: true,
  imports: [CommonModule, FormsModule],
  providers: [{
    provide: NG_VALUE_ACCESSOR,
    useExisting: forwardRef(() => ErpAutocompleteComponent),
    multi: true
  }],
  template: `
    <div class="ac-wrap" [class.ac-disabled]="disabled">
      <input
        type="text"
        class="ac-input"
        [value]="query()"
        [placeholder]="placeholder"
        [disabled]="disabled"
        [required]="required && !currentValue()"
        (focus)="openDropdown()"
        (input)="onType($any($event.target).value)"
        (keydown)="onKeyDown($event)"
        autocomplete="off" />

      @if (currentValue() && !disabled) {
        <button type="button" class="ac-clear" title="Clear selection" (click)="clear()">×</button>
      }

      @if (isOpen() && !disabled) {
        <div class="ac-menu" [style.top.px]="menuPos().top" [style.left.px]="menuPos().left" [style.width.px]="menuPos().width">
          @for (opt of matches(); track $index) {
            <button
              type="button"
              class="ac-item"
              [class.active]="$index === activeIdx()"
              (mousedown)="selectOption($event, opt)">
              <div class="ac-main">
                @if (opt[codeKey]) { <code>{{ opt[codeKey] }}</code> }
                <span>{{ opt[labelKey] }}</span>
              </div>
              @if (subKey && opt[subKey] !== undefined && opt[subKey] !== null && opt[subKey] !== '') {
                <small class="ac-sub">{{ subPrefix }}{{ opt[subKey] }}</small>
              }
            </button>
          } @empty {
            <div class="ac-empty">{{ searchingRemote() ? 'Searching server...' : 'No matching records found.' }}</div>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .ac-wrap { position: relative; width: 100%; min-width: 140px; }
    .ac-input { width: 100%; height: 34px; padding: 0.32rem 1.7rem 0.32rem 0.55rem !important; box-sizing: border-box; font-size: 0.83rem; }
    .ac-clear { position: absolute; right: 0.35rem; top: 50%; transform: translateY(-50%); border: none; background: transparent; color: var(--ofa-muted); font-size: 1rem; line-height: 1; cursor: pointer; padding: 0.15rem 0.35rem; }
    .ac-clear:hover { color: var(--ofa-danger); }
    .ac-menu { position: fixed; max-height: 250px; overflow-y: auto; background: var(--ofa-surface); border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); box-shadow: 0 12px 28px rgba(15, 23, 42, 0.22); z-index: 9999; }
    .ac-item { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; width: 100%; padding: 0.45rem 0.65rem; border: none; border-bottom: 1px solid var(--ofa-border); background: transparent; color: var(--ofa-text); text-align: left; cursor: pointer; font-size: 0.83rem; }
    .ac-item:hover, .ac-item.active { background: var(--ofa-sidebar-active-bg); color: var(--ofa-sidebar-active-text); }
    .ac-main { display: flex; align-items: center; gap: 0.4rem; overflow: hidden; }
    .ac-main span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
    .ac-main code { font-size: 0.72rem; background: rgba(148, 163, 184, 0.18); padding: 0.08rem 0.32rem; border-radius: 4px; flex-shrink: 0; }
    .ac-sub { font-size: 0.75rem; color: var(--ofa-muted); flex-shrink: 0; font-weight: 600; }
    .ac-empty { padding: 0.65rem; text-align: center; color: var(--ofa-muted); font-size: 0.8rem; }
  `]
})
export class ErpAutocompleteComponent implements ControlValueAccessor, OnChanges {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly http = inject(HttpClient);
  private readonly cache = inject(MasterCacheStore);

  @Input() items: Record<string, any>[] = [];
  @Input() searchKeys: string[] = ['name', 'code', 'barcode', 'phone', 'hsnCode', 'partNumber1'];
  @Input() valueKey = 'id';
  @Input() labelKey = 'name';
  @Input() codeKey = 'code';
  @Input() subKey?: string;
  @Input() subPrefix = '';
  @Input() placeholder = 'Type code, name, or barcode...';
  @Input() remoteEndpoint?: string;
  @Input() required = false;
  @Input() disabled = false;
  @Output() readonly picked = new EventEmitter<Record<string, any> | null>();

  readonly query = signal('');
  readonly isOpen = signal(false);
  readonly activeIdx = signal(0);
  readonly currentValue = signal<unknown>(null);
  readonly matches = signal<Record<string, any>[]>([]);
  readonly searchingRemote = signal(false);
  readonly menuPos = signal<{ top: number; left: number; width: number }>({ top: 0, left: 0, width: 280 });

  private remoteTimer: ReturnType<typeof setTimeout> | null = null;
  private onChange: (val: unknown) => void = () => {};
  private onTouched: () => void = () => {};

  ngOnChanges(): void {
    this.syncDisplayFromValue(this.currentValue());
    if (this.isOpen()) this.refreshMatches(this.query());
  }

  @HostListener('document:click', ['$event'])
  onDocClick(ev: Event): void {
    if (!this.host.nativeElement.contains(ev.target as Node)) {
      this.isOpen.set(false);
      this.onTouched();
    }
  }

  writeValue(val: unknown): void {
    this.currentValue.set(val ?? null);
    this.syncDisplayFromValue(val);
  }

  registerOnChange(fn: (val: unknown) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this.disabled = isDisabled; }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  onViewportChange(): void {
    if (this.isOpen()) this.updateMenuPosition();
  }

  openDropdown(): void {
    if (this.disabled) return;
    this.isOpen.set(true);
    this.updateMenuPosition();
    this.refreshMatches(this.query());
  }

  onType(text: string): void {
    this.query.set(text);
    this.isOpen.set(true);
    this.updateMenuPosition();
    this.activeIdx.set(0);
    this.refreshMatches(text);
    if (!text.trim()) {
      this.currentValue.set(null);
      this.onChange(null);
      this.picked.emit(null);
    }
  }

  onKeyDown(ev: KeyboardEvent): void {
    const list = this.matches();
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      this.isOpen.set(true);
      this.activeIdx.set(Math.min(Math.max(0, list.length - 1), this.activeIdx() + 1));
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      this.activeIdx.set(Math.max(0, this.activeIdx() - 1));
    } else if (ev.key === 'Enter' && this.isOpen() && list.length > 0) {
      ev.preventDefault();
      const q = this.query().trim().toLowerCase();
      const exact = list.find(x => String(x['barcode'] ?? '').toLowerCase() === q || String(x[this.codeKey] ?? '').toLowerCase() === q);
      this.commit(exact ?? list[this.activeIdx()] ?? list[0]);
    } else if (ev.key === 'Escape') {
      this.isOpen.set(false);
    }
  }

  selectOption(ev: Event, opt: Record<string, any>): void {
    ev.preventDefault();
    this.commit(opt);
  }

  clear(): void {
    this.query.set('');
    this.currentValue.set(null);
    this.isOpen.set(false);
    this.onChange(null);
    this.picked.emit(null);
  }

  private updateMenuPosition(): void {
    const el = this.host.nativeElement.querySelector('input');
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.max(280, rect.width);
    const spaceBelow = window.innerHeight - rect.bottom;
    const top = spaceBelow >= 200 || spaceBelow >= rect.top
      ? rect.bottom + 3
      : Math.max(8, rect.top - 254);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    this.menuPos.set({ top, left, width });
  }

  private commit(opt: Record<string, any>): void {
    if (this.remoteEndpoint === 'masters/items') {
      this.cache.rememberRemote('items', opt);
    }
    const val = opt[this.valueKey];
    this.currentValue.set(val);
    this.query.set(this.formatLabel(opt));
    this.isOpen.set(false);
    this.onChange(val);
    this.onTouched();
    this.picked.emit(opt);
  }

  private syncDisplayFromValue(val: unknown): void {
    if (val === null || val === undefined || val === '' || val === 0) {
      if (!this.isOpen()) this.query.set('');
      return;
    }
    const found = (this.items ?? []).find(x => x[this.valueKey] == val);
    if (found) this.query.set(this.formatLabel(found));
  }

  private formatLabel(opt: Record<string, any>): string {
    const code = opt[this.codeKey] ? `${opt[this.codeKey]} · ` : '';
    return `${code}${opt[this.labelKey] ?? ''}`.trim();
  }

  private refreshMatches(rawText: string): void {
    const q = rawText.trim().toLowerCase();
    const src = this.items ?? [];
    const local = q
      ? src.filter(row => this.searchKeys.some(k => String(row[k] ?? '').toLowerCase().includes(q))).slice(0, 40)
      : src.slice(0, 30);

    this.matches.set(local);

    if (this.remoteEndpoint && (q.length >= 1 || local.length === 0)) {
      if (this.remoteTimer) clearTimeout(this.remoteTimer);
      this.remoteTimer = setTimeout(() => {
        this.searchingRemote.set(true);
        const sep = this.remoteEndpoint!.includes('?') ? '&' : '?';
        this.http.get<ApiResponse<any>>(`${environment.apiBaseUrl}/${this.remoteEndpoint}${sep}search=${encodeURIComponent(q)}&pageSize=25`).subscribe({
          next: res => {
            this.searchingRemote.set(false);
            const rows: Record<string, any>[] = Array.isArray(res.data) ? res.data : res.data?.items ?? [];
            if (rows.length > 0) {
              const seen = new Set(local.map(x => String(x[this.valueKey])));
              const merged = [...local, ...rows.filter(r => !seen.has(String(r[this.valueKey])))].slice(0, 40);
              this.matches.set(merged);
            }
          },
          error: () => this.searchingRemote.set(false)
        });
      }, q ? 150 : 0);
    }
  }
}
