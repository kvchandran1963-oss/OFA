import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { TransactionCalculatorService } from '../../core/calculation/transaction-calculator.service';
import { WorkContextStore } from '../../core/context/work-context.store';
import { InvoicePrintService, PrintTemplateRecord, PrintableInvoice } from '../../core/print/invoice-print.service';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { SettingsStore } from '../../core/settings/settings.store';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';

interface PosCartLine {
  itemId: number;
  code: string;
  name: string;
  qty: number;
  unitPrice: number;
  mrp: number;
  discountPercent: number;
  gstPercent: number;
  cigCessPerUnit: number;
}

interface HeldCart {
  id: string;
  label: string;
  customerId: number;
  lines: PosCartLine[];
}

const HELD_KEY = 'ofa_pos_held_carts';

@Component({
  selector: 'ofa-pos-counter',
  standalone: true,
  imports: [CommonModule, FormsModule, ErpAutocompleteComponent],
  template: `
    <div class="tx-page">
      <div class="tx-top-bar">
        <div class="tx-head-left">
          <div class="tx-icon-badge"><i class="fa-solid fa-cash-register"></i></div>
          <div class="tx-top-title">
            <small>Transactions &gt; Retail Counter &gt; Fast POS (F2 Scan · F9 Checkout)</small>
            <h2>Fast POS Touch Counter</h2>
          </div>
        </div>
        <div class="tx-top-actions">
          <div class="token-pull">
            <input [(ngModel)]="tokenCode" placeholder="6-Floor Token #" style="width:140px;" />
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="pullTokenToCart()">Pull Token</button>
          </div>
          <button type="button" class="ofa-btn ofa-btn-outline" (click)="holdCurrentCart()" [disabled]="cart().length === 0">
            <i class="fa-solid fa-pause"></i> Hold
          </button>
          @if (heldCarts().length > 0) {
            <select (change)="resumeHeld($any($event.target).value)" style="max-width:145px;">
              <option value="">Recall ({{ heldCarts().length }})</option>
              @for (h of heldCarts(); track h.id) {
                <option [value]="h.id">{{ h.label }} ({{ h.lines.length }})</option>
              }
            </select>
          }
        </div>
      </div>

      <div class="pos-shell">
        <!-- LEFT: BARCODE SCAN + CATEGORY FILTER + TOUCH PRODUCT GRID -->
        <div class="pos-catalog">
          <div class="ofa-card scan-bar">
            <div class="scan-input-wrap">
              <i class="fa-solid fa-barcode"></i>
              <input
                #scanBox
                type="search"
                [(ngModel)]="scanQuery"
                (ngModelChange)="onScanTyping($event)"
                (keydown.enter)="onScanEnter($event)"
                placeholder="Scan Barcode, Item Code or Type Product Name &amp; Press Enter (F2 focus)..." />
              <button type="button" class="ofa-btn ofa-btn-primary" (click)="onScanEnter()">Add</button>
            </div>
          </div>

          <div class="ofa-card cat-strip">
            <button type="button" class="cat-pill" [class.active]="selectedCatId() === 0" (click)="selectCategory(0)">All Items</button>
            @for (c of cache.categories(); track c['id']) {
              <button type="button" class="cat-pill" [class.active]="selectedCatId() === Number(c['id'])" (click)="selectCategory(Number(c['id']))">
                {{ c['name'] }}
              </button>
            }
          </div>

          <div class="tile-grid">
            @for (it of visibleCatalog(); track it['id']) {
              <button type="button" class="item-tile" (click)="addItem(it)">
                <div class="tile-top">
                  <small>{{ it['barcode'] || it['code'] }}</small>
                  <span class="tile-rate">₹{{ Number(it['salesRate'] ?? 0) | number:'1.2-2' }}</span>
                </div>
                <div class="tile-name">{{ it['name'] }}</div>
                <div class="tile-sub">MRP: ₹{{ Number(it['mrp'] ?? 0) | number:'1.2-2' }}</div>
              </button>
            }
          </div>
        </div>

        <!-- RIGHT: POS CART + TENDER + INSTANT THERMAL PRINT -->
        <div class="tx-rail pos-cart">
          <div class="tx-summary-head">
            <h3><i class="fa-solid fa-cart-shopping"></i> Active Basket ({{ cart().length }})</h3>
            <span class="ofa-status-dot ok">POS Live</span>
          </div>
          @if (lastSavedMsg()) { <small class="ok-msg">{{ lastSavedMsg() }}</small> }
          @if (errMsg()) { <small class="err-msg">{{ errMsg() }}</small> }

        <div class="party-row">
          <ofa-erp-autocomplete
            [(ngModel)]="customerId"
            [items]="cache.customers()"
            [searchKeys]="['name', 'code', 'phone']"
            subKey="phone"
            placeholder="Walk-in / Search customer..."></ofa-erp-autocomplete>
          <select [(ngModel)]="documentTypeId" style="max-width:165px;">
            @for (dt of posBillTypes(); track dt['id']) {
              <option [ngValue]="dt['id']">{{ dt['name'] }}</option>
            }
          </select>
        </div>

        <div class="cart-lines">
          <table class="erp-table">
            <thead>
              <tr><th>Item</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amt</th><th></th></tr>
            </thead>
            <tbody>
              @for (l of cart(); track l.itemId; let idx = $index) {
                <tr>
                  <td>
                    <strong>{{ l.name }}</strong><br>
                    <small>{{ l.code }} · GST {{ l.gstPercent }}%</small>
                  </td>
                  <td class="num">
                    <div class="qty-step">
                      <button type="button" (click)="bumpQty(idx, -1)">-</button>
                      <input type="number" min="1" [(ngModel)]="l.qty" (ngModelChange)="touch()" />
                      <button type="button" (click)="bumpQty(idx, 1)">+</button>
                    </div>
                  </td>
                  <td class="num">
                    <input type="number" step="0.01" [(ngModel)]="l.unitPrice" (ngModelChange)="touch()" class="rate-in" />
                  </td>
                  <td class="num"><strong>{{ (calcResult().lines[idx].lineTotal) | number:'1.2-2' }}</strong></td>
                  <td><button type="button" class="del-btn" (click)="removeLine(idx)">×</button></td>
                </tr>
              }
              @if (cart().length === 0) {
                <tr><td colspan="5" class="empty-cart">Scan barcode or tap product tiles on left to start billing.</td></tr>
              }
            </tbody>
          </table>
        </div>

        <div class="totals-panel">
          <div class="tot-row"><span>Taxable</span><span>₹{{ calcResult().taxableTotal | number:'1.2-2' }}</span></div>
          <div class="tot-row"><span><i class="tx-dot cgst"></i>GST + Cess</span><span>₹{{ (calcResult().cgstTotal + calcResult().sgstTotal + calcResult().igstTotal + calcResult().cessTotal + calcResult().cigCessTotal) | number:'1.2-2' }}</span></div>
        </div>

        <div class="tx-net-highlight">
          <span style="font-weight:700;font-size:0.95rem;">Net Payable</span>
          <strong style="font-size:1.25rem;color:var(--ofa-primary);font-variant-numeric:tabular-nums;">₹{{ calcResult().grandTotal | number:'1.2-2' }}</strong>
        </div>

        <div class="tender-box">
          <h4>Split Tender (₹)</h4>
          <div class="tender-grid">
            <label><span>Cash</span><input type="number" step="0.01" [(ngModel)]="cashTender" /></label>
            <label><span>UPI</span><input type="number" step="0.01" [(ngModel)]="upiTender" /></label>
            <label><span>Card</span><input type="number" step="0.01" [(ngModel)]="cardTender" /></label>
          </div>
          <div class="tender-foot">
            <span>Paid: <strong>₹{{ paidTotal() | number:'1.2-2' }}</strong></span>
            @if (changeReturn() > 0) {
              <span class="change-pill">Return Change: ₹{{ changeReturn() | number:'1.2-2' }}</span>
            } @else if (balanceDue() > 0) {
              <span class="due-pill">Balance: ₹{{ balanceDue() | number:'1.2-2' }}</span>
            }
          </div>
        </div>

        <div class="checkout-btns">
          <button type="button" class="ofa-btn ofa-btn-outline" (click)="clearCart()">Clear</button>
          <button type="button" class="ofa-btn ofa-btn-primary tx-cta-save big-pay" [disabled]="cart().length === 0 || saving()" (click)="checkoutAndPrint()">
            <i class="fa-solid fa-print"></i> {{ saving() ? 'Saving...' : 'Checkout &amp; Print Receipt (F9)' }}
          </button>
        </div>
      </div>
      </div>
    </div>
  `,
  styles: [`
    .pos-shell { display: grid; grid-template-columns: 1.25fr 1fr; gap: 0.9rem; align-items: start; }
    @media (max-width: 1020px) { .pos-shell { grid-template-columns: 1fr; } }
    .scan-bar { display: flex; gap: 0.65rem; flex-wrap: wrap; align-items: center; margin-bottom: 0.75rem; }
    .scan-input-wrap { flex: 1; display: flex; align-items: center; gap: 0.5rem; min-width: 240px; }
    .scan-input-wrap input { flex: 1; padding: 0.55rem 0.75rem; font-size: 0.95rem; border: 2px solid var(--ofa-primary); border-radius: 8px; }
    .token-pull { display: flex; gap: 0.4rem; align-items: center; flex-wrap: wrap; }
    input, select { padding: 0.42rem 0.55rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); }
    .cat-strip { display: flex; gap: 0.4rem; flex-wrap: wrap; margin-bottom: 0.75rem; }
    .cat-pill { padding: 0.42rem 0.85rem; border: 1px solid var(--ofa-border); border-radius: 999px; background: var(--ofa-surface); cursor: pointer; font-size: 0.82rem; font-weight: 600; color: inherit; }
    .cat-pill.active { background: var(--ofa-primary-grad, var(--ofa-primary)); color: #fff; border-color: transparent; box-shadow: 0 3px 8px rgba(15, 23, 42, 0.14); }
    .tile-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 0.65rem; }
    .item-tile { text-align: left; padding: 0.75rem; border: 1px solid var(--ofa-border); border-radius: 11px; background: var(--ofa-surface); cursor: pointer; display: flex; flex-direction: column; gap: 0.35rem; color: inherit; transition: transform 0.08s ease, border-color 0.08s ease; }
    .item-tile:hover { border-color: var(--ofa-primary); background: var(--ofa-soft-tile, var(--ofa-surface)); transform: translateY(-1px); }
    .tile-top { display: flex; justify-content: space-between; align-items: center; font-size: 0.72rem; color: var(--ofa-muted); }
    .tile-rate { font-weight: 800; color: var(--ofa-primary); font-size: 0.92rem; }
    .tile-name { font-weight: 700; font-size: 0.88rem; line-height: 1.25; }
    .tile-sub { font-size: 0.72rem; color: var(--ofa-muted); }
    .pos-cart { position: sticky; top: 0.75rem; display: flex; flex-direction: column; gap: 0.75rem; }
    .cart-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.5rem; }
    .cart-head h2 { margin: 0; font-size: 1.08rem; display: flex; align-items: center; gap: 0.4rem; }
    .hold-actions, .party-row { display: flex; gap: 0.45rem; flex-wrap: wrap; }
    .party-row select { flex: 1; }
    .cart-lines { max-height: 290px; overflow-y: auto; border-top: 1px solid var(--ofa-border); border-bottom: 1px solid var(--ofa-border); }
    .erp-table { width: 100%; border-collapse: collapse; font-size: 0.84rem; }
    .erp-table th, .erp-table td { padding: 0.42rem 0.35rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th.num, .erp-table td.num { text-align: right; }
    .qty-step { display: inline-flex; align-items: center; gap: 2px; }
    .qty-step button { width: 24px; height: 26px; border: 1px solid var(--ofa-border); background: var(--ofa-surface); cursor: pointer; border-radius: 4px; font-weight: 700; }
    .qty-step input { width: 42px; text-align: center; padding: 0.2rem; }
    .rate-in { width: 68px; text-align: right; padding: 0.2rem 0.35rem; }
    .del-btn { border: none; background: transparent; color: #dc2626; font-size: 1.1rem; cursor: pointer; }
    .empty-cart { text-align: center; color: var(--ofa-muted); padding: 1.5rem 0.5rem; }
    .totals-panel { display: flex; flex-direction: column; gap: 0.3rem; }
    .tot-row { display: flex; justify-content: space-between; font-size: 0.88rem; }
    .tot-row.grand { font-size: 1.25rem; font-weight: 800; color: var(--ofa-primary); border-top: 2px dashed var(--ofa-border); padding-top: 0.4rem; }
    .tender-box h4 { margin: 0 0 0.4rem; font-size: 0.84rem; }
    .tender-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.45rem; }
    .tender-grid label { display: flex; flex-direction: column; gap: 0.2rem; font-size: 0.76rem; color: var(--ofa-muted); }
    .tender-foot { display: flex; justify-content: space-between; align-items: center; margin-top: 0.4rem; font-size: 0.85rem; }
    .change-pill { background: #dcfce7; color: #166534; padding: 0.2rem 0.55rem; border-radius: 999px; font-weight: 700; }
    .due-pill { background: #fef3c7; color: #b45309; padding: 0.2rem 0.55rem; border-radius: 999px; font-weight: 600; }
    .checkout-btns { display: flex; gap: 0.5rem; }
    .big-pay { flex: 1; justify-content: center; padding: 0.75rem; font-size: 0.96rem; }
    .ok-msg { color: #16a34a; font-weight: 600; }
    .err-msg { color: #dc2626; font-weight: 600; }
  `]
})
export class PosCounterComponent implements OnInit {
  @ViewChild('scanBox') scanBox?: ElementRef<HTMLInputElement>;
  readonly Number = Number;
  readonly cache = inject(MasterCacheStore);
  readonly settings = inject(SettingsStore);
  private readonly calculator = inject(TransactionCalculatorService);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);
  private readonly printSvc = inject(InvoicePrintService);

  scanQuery = '';
  tokenCode = '';
  customerId = 0;
  documentTypeId = 1;
  godownId = 1;
  cashTender = 0;
  upiTender = 0;
  cardTender = 0;

  readonly selectedCatId = signal(0);
  readonly remoteItems = signal<Record<string, any>[]>([]);
  readonly cart = signal<PosCartLine[]>([]);
  readonly heldCarts = signal<HeldCart[]>(this.loadHeldCarts());
  readonly posBillTypes = signal<Record<string, any>[]>([]);
  readonly printFormats = signal<PrintTemplateRecord[]>([]);
  readonly saving = signal(false);
  readonly lastSavedMsg = signal('');
  readonly errMsg = signal('');
  private readonly tick = signal(0);
  private catalogTimer: ReturnType<typeof setTimeout> | null = null;

  readonly visibleCatalog = computed(() => {
    const q = this.scanQuery.trim().toLowerCase();
    const cat = this.selectedCatId();
    const merged = [...this.remoteItems()];
    const seen = new Set(merged.map(m => Number(m['id'])));
    for (const c of this.cache.items()) {
      const id = Number(c['id']);
      if (!seen.has(id)) { merged.push(c); seen.add(id); }
    }
    return merged
      .filter(i => (cat === 0 || Number(i['categoryId']) === cat))
      .filter(i => !q || String(i['name'] ?? '').toLowerCase().includes(q) || String(i['code'] ?? '').toLowerCase().includes(q) || String(i['barcode'] ?? '').toLowerCase().includes(q))
      .slice(0, 60);
  });

  readonly calcResult = computed(() => {
    this.tick();
    return this.calculator.calculateDocument({
      kind: 'sales',
      isReturn: false,
      isInterstate: false,
      lines: this.cart().map(l => ({
        itemId: l.itemId,
        itemName: l.name,
        qty: l.qty,
        unitPrice: l.unitPrice,
        mrp: l.mrp,
        discountPercent: l.discountPercent,
        gstPercent: l.gstPercent,
        cigCessPerUnit: l.cigCessPerUnit
      }))
    });
  });

  ngOnInit(): void {
    const cust = this.cache.customers()[0];
    if (cust) this.customerId = Number(cust['id']);
    this.loadCatalog('', 0);

    const branchId = this.context.branchId();
    this.api.getGodowns(branchId).subscribe(r => {
      if (r.success && r.data && (r.data as Record<string, any>[]).length > 0) {
        this.godownId = Number((r.data as Record<string, any>[])[0]['id']);
      }
    });
    this.api.getDocumentTypes(branchId).subscribe(r => {
      if (r.success && r.data) {
        const list = (r.data as Record<string, any>[]).filter(d => d['transactionKind'] === 1 || d['transactionKind'] === 5);
        this.posBillTypes.set(list);
        const pos = list.find(d => d['isPos']) ?? list[0];
        if (pos) this.documentTypeId = Number(pos['id']);
      }
    });
    this.api.getPrintFormats('Sales').subscribe(r => {
      if (r.success && r.data) this.printFormats.set(r.data as unknown as PrintTemplateRecord[]);
    });
  }

  @HostListener('window:keydown', ['$event'])
  onShortcut(ev: KeyboardEvent): void {
    if (ev.key === 'F2') {
      ev.preventDefault();
      this.scanBox?.nativeElement.focus();
    } else if (ev.key === 'F9') {
      ev.preventDefault();
      this.checkoutAndPrint();
    }
  }

  selectCategory(catId: number): void {
    this.selectedCatId.set(catId);
    this.loadCatalog(this.scanQuery, catId);
  }

  onScanTyping(text: string): void {
    if (this.catalogTimer) clearTimeout(this.catalogTimer);
    this.catalogTimer = setTimeout(() => this.loadCatalog(text, this.selectedCatId()), 180);
  }

  private loadCatalog(search: string, catId: number): void {
    this.api.getItemsPaged(1, 60, search.trim(), catId > 0 ? catId : undefined).subscribe({
      next: res => {
        if (res.success && res.data?.items) {
          this.remoteItems.set(res.data.items as Record<string, any>[]);
        }
      },
      error: () => {}
    });
  }

  onScanEnter(ev?: Event): void {
    ev?.preventDefault();
    const q = this.scanQuery.trim().toLowerCase();
    if (!q) return;

    const pool = [...this.remoteItems(), ...this.cache.items()];
    const exact = pool.find(i =>
      String(i['barcode'] ?? '').toLowerCase() === q || String(i['code'] ?? '').toLowerCase() === q
    ) ?? this.visibleCatalog()[0];

    if (exact) {
      this.addItem(exact);
      this.scanQuery = '';
      this.loadCatalog('', this.selectedCatId());
      return;
    }

    // Fallback remote lookup for 40,000+ item catalog
    this.api.getItemsPaged(1, 15, this.scanQuery.trim(), this.selectedCatId() > 0 ? this.selectedCatId() : undefined).subscribe({
      next: res => {
        const list = (res.data?.items ?? []) as Record<string, any>[];
        if (list.length > 0) {
          this.remoteItems.set(list);
          const pick = list.find(i =>
            String(i['barcode'] ?? '').toLowerCase() === q || String(i['code'] ?? '').toLowerCase() === q
          ) ?? list[0];
          this.addItem(pick);
          this.scanQuery = '';
        }
      }
    });
  }

  addItem(item: Record<string, unknown>): void {
    this.cache.rememberRemote('items', item);
    const id = Number(item['id']);
    const tax = this.cache.taxes().find(t => Number(t['id']) === Number(item['taxMasterId']));
    const gstPercent = Number(tax?.['totalRatePercent'] ?? 18);
    const cigCess = Number(item['cigaretteCessPerUnit'] ?? 0);

    const existing = this.cart().findIndex(c => c.itemId === id);
    if (existing >= 0) {
      this.cart.update(arr => {
        const updated = { ...arr[existing], qty: arr[existing].qty + 1 };
        return [updated, ...arr.filter((_, idx) => idx !== existing)];
      });
    } else {
      this.cart.update(arr => [{
        itemId: id,
        code: String(item['code'] ?? ''),
        name: String(item['name'] ?? ''),
        qty: 1,
        unitPrice: Number(item['salesRate'] ?? 0),
        mrp: Number(item['mrp'] ?? 0),
        discountPercent: 0,
        gstPercent,
        cigCessPerUnit: cigCess
      }, ...arr]);
    }
    this.touch();
  }

  bumpQty(idx: number, delta: number): void {
    this.cart.update(arr => arr.map((c, i) => i === idx ? { ...c, qty: Math.max(1, c.qty + delta) } : c));
    this.touch();
  }

  removeLine(idx: number): void {
    this.cart.update(arr => arr.filter((_, i) => i !== idx));
    this.touch();
  }

  clearCart(): void {
    this.cart.set([]);
    this.cashTender = 0;
    this.upiTender = 0;
    this.cardTender = 0;
    this.touch();
  }

  paidTotal(): number {
    return Number(this.cashTender || 0) + Number(this.upiTender || 0) + Number(this.cardTender || 0);
  }

  changeReturn(): number {
    return Math.max(0, this.paidTotal() - this.calcResult().grandTotal);
  }

  balanceDue(): number {
    return Math.max(0, this.calcResult().grandTotal - this.paidTotal());
  }

  holdCurrentCart(): void {
    if (this.cart().length === 0) return;
    const held: HeldCart = {
      id: Date.now().toString(),
      label: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      customerId: this.customerId,
      lines: this.cart()
    };
    const next = [held, ...this.heldCarts()].slice(0, 10);
    this.heldCarts.set(next);
    localStorage.setItem(HELD_KEY, JSON.stringify(next));
    this.clearCart();
  }

  resumeHeld(id: string): void {
    if (!id) return;
    const found = this.heldCarts().find(h => h.id === id);
    if (!found) return;
    this.customerId = found.customerId;
    this.cart.set(found.lines);
    const next = this.heldCarts().filter(h => h.id !== id);
    this.heldCarts.set(next);
    localStorage.setItem(HELD_KEY, JSON.stringify(next));
    this.touch();
  }

  pullTokenToCart(): void {
    const code = this.tokenCode.trim();
    if (!code) return;
    this.api.openSupermarketToken({
      branchId: this.context.branchId() ?? 1,
      tokenCode: code,
      captureMethod: 2
    }).subscribe(res => {
      if (!res.success || !res.data) return;
      const lines = (res.data['lines'] as Record<string, any>[] | undefined) ?? [];
      for (const l of lines) {
        const item = this.cache.items().find(i => Number(i['id']) === Number(l['itemId']));
        if (item) {
          for (let q = 0; q < Math.max(1, Math.round(Number(l['remainingQuantity'] ?? l['quantity'] ?? 1))); q++) {
            this.addItem(item);
          }
        }
      }
      this.tokenCode = '';
    });
  }

  checkoutAndPrint(): void {
    if (this.cart().length === 0 || !this.customerId || this.saving()) return;
    this.saving.set(true);
    this.errMsg.set('');
    this.lastSavedMsg.set('');

    const paymentMode = this.upiTender > 0 && this.cashTender > 0
      ? 'Split (Cash+UPI)'
      : this.upiTender > 0 ? 'UPI' : this.cardTender > 0 ? 'Card' : 'Cash';

    this.api.createSales({
      branchId: this.context.branchId() ?? 1,
      documentTypeId: this.documentTypeId || 1,
      financialYearId: 1,
      isReturn: false,
      invoiceDate: new Date().toISOString().slice(0, 10),
      customerId: this.customerId,
      godownId: this.godownId || 1,
      paymentMode,
      otherCharges: 0,
      roundOff: this.calcResult().roundOff,
      triggerBranchSync: false,
      narration: 'POS Quick Checkout',
      lines: this.cart().map(l => ({
        itemId: l.itemId,
        godownId: this.godownId || 1,
        quantity: l.qty,
        freeQuantity: 0,
        unitPrice: l.unitPrice,
        discountPercent: l.discountPercent,
        discountAmount: 0
      }))
    }).subscribe({
      next: res => {
        this.saving.set(false);
        if (res.success && res.data) {
          const savedId = Number(res.data['id']);
          this.lastSavedMsg.set(`Saved POS Bill #${res.data['invoiceNumber']}`);
          this.clearCart();
          this.api.getSalesById(savedId).subscribe(detailRes => {
            if (detailRes.success && detailRes.data) {
              const inv = detailRes.data as unknown as PrintableInvoice;
              const list = this.printFormats();
              const tpl = (inv.printFormatCode ? list.find(t => t.code === inv.printFormatCode) : undefined)
                ?? list.find(t => t.paperSize === 'THERMAL_80')
                ?? list.find(t => t.isDefault)
                ?? null;
              this.printSvc.printInvoice(inv, 'INVOICE', tpl);
            }
          });
        }
      },
      error: err => {
        this.saving.set(false);
        this.errMsg.set(err?.error?.message ?? 'POS checkout failed.');
      }
    });
  }

  touch(): void {
    this.tick.update(v => v + 1);
  }

  private loadHeldCarts(): HeldCart[] {
    try {
      const raw = localStorage.getItem(HELD_KEY);
      return raw ? (JSON.parse(raw) as HeldCart[]) : [];
    } catch {
      return [];
    }
  }
}
