import { CommonModule } from '@angular/common';
import { Component, Input, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { SettingsStore } from '../../core/settings/settings.store';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

type ModalTab = 'basic' | 'geo' | 'taxbank' | 'credit';

@Component({
  selector: 'ofa-party-register',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  template: `
    <ofa-page-header
      [breadcrumb]="kind === 'customer' ? 'Partners > Customers (Sundry Debtors)' : 'Partners > Suppliers (Sundry Creditors)'"
      [title]="kind === 'customer' ? 'Customers Master' : 'Suppliers / Vendors Master'"
      [subtitle]="kind === 'customer'
        ? 'Full Debtor profile with GSTIN auto-state/PAN extraction, Geo Territory, Bank/IFSC & Credit Control policies'
        : 'Full Creditor profile with GSTIN/PAN validation, Bank/IFSC payout details, Opening Balance Cr/Dr & Credit Policies'">
      <button type="button" class="ofa-btn ofa-btn-outline" (click)="exportCsv()">
        <i class="fa-solid fa-file-csv"></i> Export CSV
      </button>
      <button type="button" class="ofa-btn ofa-btn-primary" (click)="openNew()">
        <i class="fa-solid fa-user-plus"></i> New {{ kind === 'customer' ? 'Customer' : 'Supplier' }}
      </button>
    </ofa-page-header>

    <!-- Quick Inline Create Sub-Modal (State / Area / Route) -->
    @if (quickKind()) {
      <div class="ofa-modal-backdrop" style="z-index:1100;" (click)="quickKind.set(null)">
        <form class="ofa-modal" style="max-width:440px;" (click)="$event.stopPropagation()" (ngSubmit)="saveQuickSub()">
          <div class="ofa-modal-head">
            <h3>Quick Add {{ quickKind() === 'state' ? 'State' : quickKind() === 'area' ? 'Area' : 'Route' }}</h3>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="quickKind.set(null)">×</button>
          </div>
          <div class="ofa-form-grid">
            <div class="ofa-field">
              <label class="ofa-field-req">{{ quickKind() === 'state' ? 'State Code (2 digits)' : 'Code' }}</label>
              <input [(ngModel)]="quickCode" name="qkCode" required />
            </div>
            <div class="ofa-field">
              <label class="ofa-field-req">Name</label>
              <input [(ngModel)]="quickName" name="qkName" required />
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:1rem;">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="quickKind.set(null)">Cancel</button>
            <button type="submit" class="ofa-btn ofa-btn-primary">Save &amp; Select</button>
          </div>
        </form>
      </div>
    }

    <!-- Main 4-Tab Add / Edit Modal -->
    @if (showModal()) {
      <div class="ofa-modal-backdrop" (click)="showModal.set(false)">
        <form class="ofa-modal" style="max-width:920px;" (click)="$event.stopPropagation()" (ngSubmit)="save()">
          <div class="ofa-modal-head">
            <h3>
              <i class="fa-solid" [class.fa-user-pen]="editingId() > 0" [class.fa-user-plus]="editingId() === 0"></i>
              {{ editingId() > 0 ? 'Edit' : 'Create' }} {{ kind === 'customer' ? 'Customer (Sundry Debtor)' : 'Supplier (Sundry Creditor)' }}
            </h3>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showModal.set(false)">×</button>
          </div>

          @if (hasExtraTabs()) {
            <div class="ofa-tab-underline">
              <button type="button" [class.active]="modalTab() === 'basic'" (click)="modalTab.set('basic')">
                <i class="fa-solid fa-id-card"></i> 1. Basic &amp; Contact
              </button>
              @if (settings.getBool('partners.territoryRoutingEnabled')) {
                <button type="button" [class.active]="modalTab() === 'geo'" (click)="modalTab.set('geo')">
                  <i class="fa-solid fa-map-location-dot"></i> 2. Address &amp; Territory
                </button>
              }
              @if (settings.getBool('partners.bankDetailsEnabled')) {
                <button type="button" [class.active]="modalTab() === 'taxbank'" (click)="modalTab.set('taxbank')">
                  <i class="fa-solid fa-landmark"></i> 3. GSTIN, Bank &amp; Opening
                </button>
              }
              @if (settings.getBool('partners.creditControlEnabled') || settings.getBool('inventory.multiPriceTiersEnabled')) {
                <button type="button" [class.active]="modalTab() === 'credit'" (click)="modalTab.set('credit')">
                  <i class="fa-solid fa-shield-halved"></i> 4. Commercial &amp; Credit Control
                </button>
              }
            </div>
          }

          @if (errorMsg()) {
            <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errorMsg() }}</div>
          }

          @if (modalTab() === 'basic') {
            <div class="ofa-form-grid">
              <div class="ofa-field">
                <label>Party Code (Blank = Auto)</label>
                <input [(ngModel)]="form.code" name="pCode" placeholder="Auto-generated if blank" />
              </div>
              <div class="ofa-field">
                <label class="ofa-field-req">{{ kind === 'customer' ? 'Customer Name' : 'Supplier Name' }}</label>
                <input [(ngModel)]="form.name" name="pName" placeholder="Trade or legal name" required />
              </div>
              @if (!settings.getBool('partners.territoryRoutingEnabled')) {
                <div class="ofa-field">
                  <label class="ofa-field-req">State Code (GST Place of Supply)</label>
                  <input [(ngModel)]="form.stateCode" name="bStCode" maxlength="2" required />
                </div>
              }
              @if (!settings.getBool('partners.bankDetailsEnabled')) {
                @if (settings.getBool('company.taxSystem.isGst', true)) {
                  <div class="ofa-field">
                    <label>GSTIN (Blank = Unregistered)</label>
                    <input [(ngModel)]="form.gstin" (ngModelChange)="onGstinChanged($event)" name="bGstin" maxlength="15" placeholder="32AABCU9603R1ZM" />
                  </div>
                }
                <div class="ofa-field">
                  <label>Opening Balance (₹)</label>
                  <input type="number" step="0.01" [(ngModel)]="form.openingBalance" name="bOpBal" />
                </div>
              }
              @if (!settings.getBool('partners.territoryRoutingEnabled')) {
                <div class="ofa-field" style="grid-column:1 / -1;">
                  <label>Address</label>
                  <input [(ngModel)]="form.addressLine1" name="bAddr1" placeholder="Shop / Building / Street" />
                </div>
              }
              <div class="ofa-field">
                <label>Regional / Language Name</label>
                <input [(ngModel)]="form.regionalName" name="pReg" placeholder="Malayalam / Local name" />
              </div>
              <div class="ofa-field">
                <label>Branch Allocation</label>
                <select [(ngModel)]="form.branchId" name="pBranch">
                  <option [ngValue]="null">All Branches</option>
                  @for (b of branches(); track b['id']) {
                    <option [ngValue]="b['id']">{{ b['name'] }} ({{ b['code'] }})</option>
                  }
                </select>
              </div>
              <div class="ofa-field">
                <label>Phone / Mobile</label>
                <input [(ngModel)]="form.phone" name="pPhone" placeholder="+91 98765 43210" />
              </div>
              @if (kind === 'customer') {
                <div class="ofa-field">
                  <label>WhatsApp Number</label>
                  <input [(ngModel)]="form.whatsappNumber" name="pWa" placeholder="Same as mobile if blank" />
                </div>
              }
              <div class="ofa-field">
                <label>Contact Person</label>
                <input [(ngModel)]="form.contactPerson" name="pCP" placeholder="Representative name" />
              </div>
              <div class="ofa-field">
                <label>Contact Number</label>
                <input [(ngModel)]="form.contactNumber" name="pCN" placeholder="Direct desk / alt phone" />
              </div>
              <div class="ofa-field">
                <label>Email</label>
                <input [(ngModel)]="form.email" name="pEmail" type="email" placeholder="accounts@company.com" />
              </div>
              @if (kind === 'customer') {
                <div class="ofa-field" style="justify-content:end;">
                  <label class="ofa-check-pill">
                    <input type="checkbox" [(ngModel)]="form.listedInSupplier" name="pListSup" />
                    <span>Also Listed in Supplier</span>
                  </label>
                </div>
              }
              <div class="ofa-field" style="justify-content:end;">
                <label class="ofa-check-pill">
                  <input type="checkbox" [(ngModel)]="form.isActive" name="pActive" />
                  <span>Active Party</span>
                </label>
              </div>
            </div>
          }

          @if (modalTab() === 'geo') {
            <div class="ofa-form-grid">
              <div class="ofa-field">
                <label class="ofa-field-req">State <button type="button" class="mini-plus" (click)="openQuick('state')">+ New</button></label>
                <select [(ngModel)]="form.stateId" (ngModelChange)="onStateSelected($event)" name="pState">
                  <option [ngValue]="null">Select State...</option>
                  @for (s of states(); track s['id']) {
                    <option [ngValue]="s['id']">{{ s['name'] }} ({{ s['code'] }})</option>
                  }
                </select>
              </div>
              <div class="ofa-field">
                <label class="ofa-field-req">State Code (GST Place of Supply)</label>
                <input [(ngModel)]="form.stateCode" name="pStCode" maxlength="2" required />
              </div>
              <div class="ofa-field">
                <label>District</label>
                <select [(ngModel)]="form.districtId" name="pDist">
                  <option [ngValue]="null">Select District...</option>
                  @for (d of filteredDistricts(); track d['id']) {
                    <option [ngValue]="d['id']">{{ d['name'] }}</option>
                  }
                </select>
              </div>
              <div class="ofa-field">
                <label>PIN Code</label>
                <input [(ngModel)]="form.pinCode" name="pPin" maxlength="10" placeholder="682001" />
              </div>
              <div class="ofa-field">
                <label>Area / Zone <button type="button" class="mini-plus" (click)="openQuick('area')">+ New</button></label>
                <select [(ngModel)]="form.areaId" name="pArea">
                  <option [ngValue]="null">Select Area...</option>
                  @for (a of areas(); track a['id']) {
                    <option [ngValue]="a['id']">{{ a['name'] }}</option>
                  }
                </select>
              </div>
              <div class="ofa-field">
                <label>Route <button type="button" class="mini-plus" (click)="openQuick('route')">+ New</button></label>
                <select [(ngModel)]="form.routeId" name="pRoute">
                  <option [ngValue]="null">Select Route...</option>
                  @for (r of filteredRoutes(); track r['id']) {
                    <option [ngValue]="r['id']">{{ r['name'] }}</option>
                  }
                </select>
              </div>
              <div class="ofa-field">
                <label>City / Town</label>
                <input [(ngModel)]="form.city" name="pCity" placeholder="Ernakulam" />
              </div>
              <div class="ofa-field" style="grid-column:1 / -1;">
                <label>Address Line 1</label>
                <textarea rows="2" [(ngModel)]="form.addressLine1" name="pAddr1" placeholder="Building #, Street, Landmark"></textarea>
              </div>
              <div class="ofa-field" style="grid-column:1 / -1;">
                <label>Address Line 2</label>
                <textarea rows="2" [(ngModel)]="form.addressLine2" name="pAddr2" placeholder="Additional address / locality"></textarea>
              </div>
            </div>
          }

          @if (modalTab() === 'taxbank') {
            <div class="ofa-form-grid">
              <div class="ofa-field">
                <label>
                  GSTIN (15 chars, blank = Unregistered)
                  @if (gstinStatus() === 'valid') { <span class="tag-ok">Valid GSTIN</span> }
                  @if (gstinStatus() === 'invalid') { <span class="tag-err">Invalid Format</span> }
                </label>
                <input [(ngModel)]="form.gstin" (ngModelChange)="onGstinChanged($event)" name="pGstin" maxlength="15" placeholder="32AABCU9603R1ZM" />
              </div>
              <div class="ofa-field">
                <label>PAN Number</label>
                <input [(ngModel)]="form.pan" name="pPan" maxlength="10" placeholder="Auto-filled from GSTIN" />
              </div>
              @if (kind === 'customer') {
                <div class="ofa-field">
                  <label>Aadhaar Number</label>
                  <input [(ngModel)]="form.aadhaar" name="pAadhaar" maxlength="16" placeholder="Optional KYC" />
                </div>
              }
              <div class="ofa-field">
                <label>Opening Balance (₹)</label>
                <input type="number" step="0.01" [(ngModel)]="form.openingBalance" name="pOpBal" />
              </div>
              <div class="ofa-field">
                <label>Opening Balance Type</label>
                <select [(ngModel)]="form.openingBalanceType" name="pOpType">
                  <option value="Dr">Dr (Receivable / Debit)</option>
                  <option value="Cr">Cr (Payable / Credit)</option>
                </select>
              </div>
              <div class="ofa-field">
                <label>Bank Name</label>
                <input [(ngModel)]="form.bankName" name="pBank" placeholder="e.g. State Bank of India" />
              </div>
              <div class="ofa-field">
                <label>Account Number</label>
                <input [(ngModel)]="form.bankAccountNo" name="pAccNo" maxlength="24" placeholder="Bank A/C #" />
              </div>
              <div class="ofa-field">
                <label>IFSC Code</label>
                <input [(ngModel)]="form.ifscCode" name="pIfsc" maxlength="11" placeholder="SBIN0001234" />
              </div>
            </div>
          }

          @if (modalTab() === 'credit') {
            <div class="ofa-form-grid">
              @if (kind === 'customer' && settings.getBool('partners.creditControlEnabled')) {
                <div class="ofa-field">
                  <label>Customer Type</label>
                  <select [(ngModel)]="form.customerTypeId" name="pCType">
                    <option [ngValue]="null">Select Type...</option>
                    @for (ct of customerTypes(); track ct['id']) {
                      <option [ngValue]="ct['id']">{{ ct['name'] }}</option>
                    }
                  </select>
                </div>
              }
              @if (kind === 'customer' && settings.getBool('partners.salesmanTrackingEnabled')) {
                <div class="ofa-field">
                  <label>Assigned Salesman</label>
                  <select [(ngModel)]="form.salesmanId" name="pSlm">
                    <option [ngValue]="null">Select Salesman...</option>
                    @for (a of agents(); track a['id']) {
                      <option [ngValue]="a['id']">{{ a['name'] }} ({{ a['agentType'] }})</option>
                    }
                  </select>
                </div>
              }
              @if (settings.getBool('partners.salesmanTrackingEnabled')) {
                <div class="ofa-field">
                  <label>Reference / Broker Agent</label>
                  <select [(ngModel)]="form.agentId" name="pAgt">
                    <option [ngValue]="null">Select Agent...</option>
                    @for (a of agents(); track a['id']) {
                      <option [ngValue]="a['id']">{{ a['name'] }}</option>
                    }
                  </select>
                </div>
              }
              @if (settings.getBool('inventory.multiPriceTiersEnabled')) {
                <div class="ofa-field">
                  <label>Linked Price List</label>
                  <select [(ngModel)]="form.priceListId" name="pPL">
                    <option [ngValue]="null">Default Pricing</option>
                    @for (pl of priceLists(); track pl['id']) {
                      <option [ngValue]="pl['id']">{{ pl['name'] }} ({{ pl['code'] }})</option>
                    }
                  </select>
                </div>
                <div class="ofa-field">
                  <label>Rate Tier</label>
                  <select [(ngModel)]="form.priceTier" name="pTier">
                    <option value="SalesRate">Sales Rate</option>
                    <option value="WholesaleRate">Wholesale Rate</option>
                    <option value="SpecialRate">Special Rate</option>
                    <option value="Mrp">MRP</option>
                  </select>
                </div>
              }
              @if (settings.getBool('partners.multiCurrencyEnabled')) {
                <div class="ofa-field">
                  <label>Billing Currency</label>
                  <select [(ngModel)]="form.currencyId" name="pCurr">
                    <option [ngValue]="null">Base Currency (INR ₹)</option>
                    @for (cu of currencies(); track cu['id']) {
                      <option [ngValue]="cu['id']">{{ cu['code'] }} ({{ cu['symbol'] }})</option>
                    }
                  </select>
                </div>
              }
              @if (settings.getBool('partners.creditControlEnabled')) {
                <div class="ofa-field">
                  <label>Credit Period (Days)</label>
                  <input type="number" [(ngModel)]="form.creditDays" name="pCrDays" />
                </div>
                <div class="ofa-field">
                  <label>On Credit Days Exceed</label>
                  <select [(ngModel)]="form.creditDaysExceedAction" name="pCrDaysAct">
                    <option value="Warning">Warning Only</option>
                    <option value="Block">Block New Credit Bill</option>
                  </select>
                </div>
                <div class="ofa-field">
                  <label>Credit Limit Amount (₹)</label>
                  <input type="number" step="0.01" [(ngModel)]="form.creditLimit" name="pCrLim" />
                </div>
                <div class="ofa-field">
                  <label>On Credit Limit Exceed</label>
                  <select [(ngModel)]="form.creditAmountExceedAction" name="pCrLimAct">
                    <option value="Warning">Warning Only</option>
                    <option value="Block">Block New Credit Bill</option>
                  </select>
                </div>
                @if (kind === 'customer') {
                  <div class="ofa-field">
                    <label>Single Invoice Credit Limit (₹)</label>
                    <input type="number" step="0.01" [(ngModel)]="form.singleInvoiceCreditLimit" name="pSInvLim" />
                  </div>
                  <div class="ofa-field">
                    <label>Max Open Unpaid Bills</label>
                    <input type="number" [(ngModel)]="form.maxOpenCreditBills" name="pMaxBills" />
                  </div>
                }
              }
              <div class="ofa-field" style="grid-column:1 / -1;">
                <label>Internal Remarks / Notes</label>
                <textarea rows="2" [(ngModel)]="form.remarks" name="pRem" placeholder="Contract notes, payment instructions..."></textarea>
              </div>
            </div>
          }

          <div class="modal-actions">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showModal.set(false)">Cancel</button>
            @if (hasExtraTabs() && modalTab() !== 'credit') {
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="nextTab()">Next Tab →</button>
            }
            <button type="submit" class="ofa-btn ofa-btn-primary">
              <i class="fa-solid fa-floppy-disk"></i> {{ editingId() > 0 ? 'Update' : 'Save' }} {{ kind === 'customer' ? 'Customer' : 'Supplier' }}
            </button>
          </div>
        </form>
      </div>
    }

    @if (snapshot()) {
      <div class="ofa-card" style="background:#f8fafc;border-left:4px solid var(--ofa-primary);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.75rem;">
        <div>
          <strong>{{ snapshot()!.name }}</strong> —
          Outstanding Balance: <strong>₹{{ snapshot()!.outstanding | number:'1.2-2' }}</strong> |
          Open Bills: <strong>{{ snapshot()!.openBillCount }}</strong> |
          Redeemable Points: <strong>{{ snapshot()!.redeemablePoints }}</strong>
        </div>
        <button type="button" class="ofa-btn ofa-btn-outline" (click)="snapshot.set(null)">Close</button>
      </div>
    }

    <div class="ofa-card">
      <div class="toolbar">
        <div class="left-tools">
          <input type="search" [ngModel]="search()" (ngModelChange)="search.set($event)" name="srch" placeholder="Search code, name, phone, GSTIN..." style="min-width:260px;" />
          @if (settings.getBool('partners.territoryRoutingEnabled')) {
            <select [ngModel]="areaFilter()" (ngModelChange)="areaFilter.set($event)" name="fArea">
              <option [ngValue]="null">All Areas</option>
              @for (a of areas(); track a['id']) { <option [ngValue]="a['id']">{{ a['name'] }}</option> }
            </select>
          }
          @if (kind === 'customer' && settings.getBool('partners.creditControlEnabled')) {
            <select [ngModel]="typeFilter()" (ngModelChange)="typeFilter.set($event)" name="fType">
              <option [ngValue]="null">All Customer Types</option>
              @for (ct of customerTypes(); track ct['id']) { <option [ngValue]="ct['id']">{{ ct['name'] }}</option> }
            </select>
          }
        </div>
        <span class="badge">{{ filtered().length }} records</span>
      </div>

      @if (toastMsg()) {
        <div class="ok-box"><i class="fa-solid fa-circle-check"></i> {{ toastMsg() }}</div>
      }

      <div style="overflow-x:auto;">
        <table class="erp-table">
          <thead>
            <tr>
              <th>Code</th>
              <th>Name</th>
              <th>Phone</th>
              <th>GSTIN / State</th>
              @if (settings.getBool('partners.territoryRoutingEnabled')) { <th>Area / City</th> }
              <th style="text-align:right;">Opening Bal</th>
              @if (settings.getBool('partners.creditControlEnabled')) { <th style="text-align:right;">Credit Limit</th> }
              <th style="text-align:center;">Status</th>
              <th style="text-align:right;">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (p of filtered(); track p['id']) {
              <tr>
                <td><code>{{ p['code'] }}</code></td>
                <td>
                  <strong>{{ p['name'] }}</strong>
                  @if (p['contactPerson']) { <div style="font-size:0.74rem;color:var(--ofa-muted);">{{ p['contactPerson'] }}</div> }
                </td>
                <td>{{ p['phone'] || p['contactNumber'] || '-' }}</td>
                <td>
                  <code>{{ p['gstin'] || 'URP' }}</code>
                  <span style="font-size:0.74rem;color:var(--ofa-muted);"> ({{ p['stateCode'] || '32' }})</span>
                </td>
                @if (settings.getBool('partners.territoryRoutingEnabled')) {
                  <td>{{ areaName(p['areaId']) || p['city'] || '-' }}</td>
                }
                <td style="text-align:right;">₹{{ (p['openingBalance'] ?? 0) | number:'1.2-2' }} <small>{{ p['openingBalanceType'] || 'Dr' }}</small></td>
                @if (settings.getBool('partners.creditControlEnabled')) {
                  <td style="text-align:right;">₹{{ (p['creditLimit'] ?? 0) | number:'1.0-0' }} <small>({{ p['creditDays'] ?? 0 }}d)</small></td>
                }
                <td style="text-align:center;">
                  <span class="ofa-status-dot" [class.ok]="p['isActive'] !== false" [class.no]="p['isActive'] === false">
                    {{ p['isActive'] !== false ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td style="text-align:right;white-space:nowrap;">
                  @if (kind === 'customer') {
                    <button type="button" class="act-btn" title="Live Ledger Balance & Points" (click)="viewSnapshot(p)">
                      <i class="fa-solid fa-eye"></i>
                    </button>
                  }
                  <button type="button" class="act-btn edit" title="Edit" (click)="editParty(p)"><i class="fa-solid fa-pen-to-square"></i></button>
                  <button type="button" class="act-btn del" title="Delete" (click)="deleteParty(p)"><i class="fa-solid fa-trash-can"></i></button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="9" style="text-align:center;padding:2rem;color:var(--ofa-muted);">No records found.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
  styles: [`
    .toolbar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; margin-bottom: 0.85rem; }
    .left-tools { display: flex; gap: 0.55rem; flex-wrap: wrap; align-items: center; }
    .badge { background: var(--ofa-primary-soft); color: var(--ofa-primary); padding: 0.28rem 0.65rem; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
    .modal-actions { display: flex; justify-content: flex-end; gap: 0.55rem; margin-top: 1.2rem; border-top: 1px solid var(--ofa-border); padding-top: 0.85rem; }
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.55rem 0.8rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.84rem; }
    .ok-box { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 0.55rem 0.8rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.84rem; }
    .mini-plus { margin-left: 0.4rem; font-size: 0.7rem; padding: 0.1rem 0.4rem; border: 1px solid var(--ofa-primary); color: var(--ofa-primary); background: var(--ofa-primary-soft); border-radius: 4px; cursor: pointer; }
    .tag-ok { background: #dcfce7; color: #15803d; padding: 0.08rem 0.4rem; border-radius: 4px; font-size: 0.7rem; margin-left: 0.35rem; }
    .tag-err { background: #fee2e2; color: #b91c1c; padding: 0.08rem 0.4rem; border-radius: 4px; font-size: 0.7rem; margin-left: 0.35rem; }
    .act-btn { border: 1px solid var(--ofa-border); background: #fff; border-radius: 6px; padding: 0.28rem 0.5rem; cursor: pointer; margin-left: 0.25rem; font-size: 0.82rem; color: #475569; }
    .act-btn.edit { color: #2563eb; }
    .act-btn.del { color: #dc2626; }
  `]
})
export class PartyRegisterComponent implements OnInit {
  @Input({ required: true }) kind!: 'customer' | 'supplier';

  readonly cache = inject(MasterCacheStore);
  readonly settings = inject(SettingsStore);
  private readonly context = inject(WorkContextStore);
  private readonly api = inject(OfaApiService);

  hasExtraTabs(): boolean {
    return this.settings.getBool('partners.territoryRoutingEnabled')
      || this.settings.getBool('partners.bankDetailsEnabled')
      || this.settings.getBool('partners.creditControlEnabled')
      || this.settings.getBool('inventory.multiPriceTiersEnabled');
  }

  readonly rows = signal<Record<string, any>[]>([]);
  readonly branches = signal<Record<string, any>[]>([]);
  readonly states = signal<Record<string, any>[]>([]);
  readonly districts = signal<Record<string, any>[]>([]);
  readonly areas = signal<Record<string, any>[]>([]);
  readonly routes = signal<Record<string, any>[]>([]);
  readonly customerTypes = signal<Record<string, any>[]>([]);
  readonly agents = signal<Record<string, any>[]>([]);
  readonly priceLists = signal<Record<string, any>[]>([]);
  readonly currencies = signal<Record<string, any>[]>([]);

  readonly showModal = signal(false);
  readonly modalTab = signal<ModalTab>('basic');
  readonly editingId = signal(0);
  readonly errorMsg = signal('');
  readonly toastMsg = signal('');
  readonly search = signal('');
  readonly areaFilter = signal<number | null>(null);
  readonly typeFilter = signal<number | null>(null);
  readonly snapshot = signal<{ name: string; outstanding: number; openBillCount: number; redeemablePoints: number } | null>(null);

  readonly quickKind = signal<'state' | 'area' | 'route' | null>(null);
  quickCode = '';
  quickName = '';

  form: any = this.blankForm();

  readonly filteredDistricts = computed(() =>
    this.form.stateId ? this.districts().filter(d => d['stateId'] == this.form.stateId) : this.districts());

  readonly filteredRoutes = computed(() =>
    this.form.areaId ? this.routes().filter(r => r['areaId'] == this.form.areaId) : this.routes());

  readonly gstinStatus = computed<'empty' | 'valid' | 'invalid'>(() => {
    const g = (this.form.gstin || '').replace(/\s+/g, '');
    if (!g) return 'empty';
    return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/i.test(g) ? 'valid' : 'invalid';
  });

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const af = this.areaFilter();
    const tf = this.typeFilter();
    return this.rows().filter(r => {
      if (af && r['areaId'] != af) return false;
      if (tf && r['customerTypeId'] != tf) return false;
      if (!q) return true;
      return `${r['code'] ?? ''} ${r['name'] ?? ''} ${r['phone'] ?? ''} ${r['gstin'] ?? ''}`.toLowerCase().includes(q);
    });
  });

  ngOnInit(): void {
    this.loadAll();
  }

  private loadAll(): void {
    this.loadParties();
    this.api.getList('organization/branches').subscribe(r => r.success && r.data && this.branches.set(r.data));
    this.api.getList('general-masters/states').subscribe(r => r.success && r.data && this.states.set(r.data));
    this.api.getList('general-masters/districts').subscribe(r => r.success && r.data && this.districts.set(r.data));
    this.api.getList('general-masters/areas').subscribe(r => r.success && r.data && this.areas.set(r.data));
    this.api.getList('general-masters/routes').subscribe(r => r.success && r.data && this.routes.set(r.data));
    this.api.getList('general-masters/customer-types').subscribe(r => r.success && r.data && this.customerTypes.set(r.data));
    this.api.getList('general-masters/agents').subscribe(r => r.success && r.data && this.agents.set(r.data));
    this.api.getPriceLists().subscribe(r => r.success && r.data && this.priceLists.set(r.data as Record<string, any>[]));
    this.api.getList('general-masters/currencies').subscribe(r => r.success && r.data && this.currencies.set(r.data));
  }

  loadParties(): void {
    const obs = this.kind === 'customer'
      ? this.api.getCustomersPaged(1, 500, '')
      : this.api.getSuppliersPaged(1, 500, '');
    obs.subscribe(r => {
      if (r.success && r.data) this.rows.set((r.data.items ?? []) as Record<string, any>[]);
    });
  }

  areaName(id: number | null | undefined): string {
    return id ? (this.areas().find(a => a['id'] == id)?.['name'] ?? '') : '';
  }

  openNew(): void {
    this.editingId.set(0);
    this.errorMsg.set('');
    this.modalTab.set('basic');
    this.form = this.blankForm();
    this.showModal.set(true);
  }

  editParty(row: Record<string, any>): void {
    this.editingId.set(Number(row['id'] ?? 0));
    this.errorMsg.set('');
    this.modalTab.set('basic');
    this.form = { ...this.blankForm(), ...row };
    this.showModal.set(true);
  }

  nextTab(): void {
    const order: ModalTab[] = ['basic', 'geo', 'taxbank', 'credit'];
    const idx = order.indexOf(this.modalTab());
    if (idx < order.length - 1) this.modalTab.set(order[idx + 1]);
  }

  onStateSelected(stateId: number | null): void {
    const st = this.states().find(s => s['id'] == stateId);
    if (st?.['code']) this.form.stateCode = String(st['code']);
  }

  onGstinChanged(val: string): void {
    const clean = (val || '').replace(/\s+/g, '').toUpperCase();
    this.form.gstin = clean;
    if (clean.length >= 2 && /^\d{2}/.test(clean)) {
      this.form.stateCode = clean.slice(0, 2);
      const st = this.states().find(s => s['code'] === this.form.stateCode);
      if (st) this.form.stateId = st['id'];
    }
    if (clean.length >= 12 && !this.form.pan) {
      this.form.pan = clean.slice(2, 12);
    }
  }

  openQuick(k: 'state' | 'area' | 'route'): void {
    this.quickCode = '';
    this.quickName = '';
    this.quickKind.set(k);
  }

  saveQuickSub(): void {
    const k = this.quickKind();
    if (!k) return;
    const ep = k === 'state' ? 'general-masters/states' : k === 'area' ? 'general-masters/areas' : 'general-masters/routes';
    const body: Record<string, any> = { code: this.quickCode, name: this.quickName, isActive: true };
    if (k === 'route') body['areaId'] = this.form.areaId ?? this.areas()[0]?.['id'] ?? 1;
    this.api.postSave(ep, body).subscribe(res => {
      if (res.success && res.data) {
        this.quickKind.set(null);
        this.loadAll();
        if (k === 'state') { this.form.stateId = res.data['id']; this.form.stateCode = res.data['code']; }
        if (k === 'area') this.form.areaId = res.data['id'];
        if (k === 'route') this.form.routeId = res.data['id'];
      }
    });
  }

  save(): void {
    this.errorMsg.set('');
    if (!this.form.name.trim()) { this.errorMsg.set('Party Name is required.'); return; }
    if (this.gstinStatus() === 'invalid') { this.errorMsg.set('Invalid 15-character GSTIN format.'); return; }

    const payload = {
      ...this.form,
      id: this.editingId() > 0 ? this.editingId() : null,
      code: this.form.code?.trim() || `${this.kind === 'customer' ? 'CUST' : 'SUP'}-${Date.now().toString().slice(-5)}`,
      openingBalance: Number(this.form.openingBalance) || 0,
      creditDays: Number(this.form.creditDays) || 0,
      creditLimit: Number(this.form.creditLimit) || 0,
      singleInvoiceCreditLimit: Number(this.form.singleInvoiceCreditLimit) || 0,
      maxOpenCreditBills: Number(this.form.maxOpenCreditBills) || 0
    };

    const obs = this.kind === 'customer' ? this.api.upsertCustomer(payload) : this.api.upsertSupplier(payload);
    obs.subscribe({
      next: async res => {
        if (res.success) {
          this.showModal.set(false);
          this.toastMsg.set(res.message || 'Saved successfully.');
          setTimeout(() => this.toastMsg.set(''), 3500);
          this.loadParties();
          await this.cache.syncNow();
        } else {
          this.errorMsg.set(res.message || 'Save failed.');
        }
      },
      error: err => {
        this.errorMsg.set(err?.error?.message ?? 'Validation or server error occurred.');
      }
    });
  }

  deleteParty(row: Record<string, any>): void {
    if (!confirm(`Delete ${this.kind} "${row['name']}"?`)) return;
    const ep = this.kind === 'customer' ? 'masters/customers' : 'masters/suppliers';
    this.api.deleteRecord(ep, row['id']).subscribe(async () => {
      this.loadParties();
      await this.cache.syncNow();
    });
  }

  viewSnapshot(row: Record<string, any>): void {
    this.api.getCustomerSnapshot(row['id']).subscribe(r => {
      if (r.success && r.data) this.snapshot.set({ name: row['name'], ...r.data });
    });
  }

  exportCsv(): void {
    const hdr = 'Code,Name,Phone,GSTIN,StateCode,OpeningBalance,CreditLimit,CreditDays';
    const body = this.filtered().map(r =>
      `"${r['code'] ?? ''}","${r['name'] ?? ''}","${r['phone'] ?? ''}","${r['gstin'] ?? ''}","${r['stateCode'] ?? ''}","${r['openingBalance'] ?? 0}","${r['creditLimit'] ?? 0}","${r['creditDays'] ?? 0}"`
    ).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`${hdr}\n${body}`], { type: 'text/csv;charset=utf-8;' }));
    a.download = `${this.kind}s-register.csv`;
    a.click();
  }

  private blankForm(): any {
    return {
      branchId: this.context.branchId(),
      code: '', name: '', regionalName: '', contactPerson: '', contactNumber: '',
      phone: '', whatsappNumber: '', email: '', gstin: '', pan: '', aadhaar: '',
      stateCode: '32', stateId: null, districtId: null, areaId: null, routeId: null,
      customerTypeId: null, agentId: null, salesmanId: null, priceListId: null, currencyId: null,
      addressLine1: '', addressLine2: '', city: '', pinCode: '',
      bankName: '', bankAccountNo: '', ifscCode: '',
      openingBalance: 0, openingBalanceType: this.kind === 'customer' ? 'Dr' : 'Cr',
      creditDays: 0, creditLimit: 0, creditDaysExceedAction: 'Warning', creditAmountExceedAction: 'Warning',
      invoiceCreditDays: 0, singleInvoiceCreditLimit: 0, maxOpenCreditBills: 0,
      priceTier: 'SalesRate', listedInSupplier: false, remarks: '', isActive: true
    };
  }
}
