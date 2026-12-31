import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { WorkContextStore } from '../../core/context/work-context.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

@Component({
  selector: 'ofa-production-workspace',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, ErpAutocompleteComponent],
  template: `
    <ofa-page-header
      title="Production, Job Cards, Process Stages &amp; Material Issue"
      subtitle="Manage BOM recipes, Manufacturing Entries, Shop-Floor Job Cards &amp; Stages, Grades, Process Types, and Material Issues">
    </ofa-page-header>

    <div class="tab-bar">
      <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'bom'" (click)="tab.set('bom'); load()">BOM &amp; Production Entry</button>
      <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'jobcards'" (click)="tab.set('jobcards'); loadExtras()">Job Cards &amp; Stages</button>
      <button type="button" class="ofa-btn" [class.ofa-btn-primary]="tab() === 'masters'" (click)="tab.set('masters'); loadExtras()">Process, Grades, Stages &amp; Material Issue</button>
    </div>

    @if (tab() === 'bom') {
      <div class="split-2">
        <form class="ofa-card form-stack" (ngSubmit)="createBom()">
          <h3>1. Create BOM Recipe (Multi-Material)</h3>
          <input [(ngModel)]="bomForm.code" name="code" placeholder="BOM Code" required />
          <input [(ngModel)]="bomForm.name" name="name" placeholder="BOM Name" required />
          <ofa-erp-autocomplete [(ngModel)]="bomForm.finishedItemId" name="finId" [items]="cache.items()" remoteEndpoint="masters/items" [required]="true" placeholder="Finished Product (Autocomplete)..."></ofa-erp-autocomplete>
          @for (m of bomMaterials(); track $index) {
            <div style="display:flex;gap:0.4rem;align-items:center;">
              <div style="flex:1;"><ofa-erp-autocomplete [(ngModel)]="m.rawItemId" [ngModelOptions]="{standalone: true}" [items]="cache.items()" remoteEndpoint="masters/items" placeholder="Raw Material..."></ofa-erp-autocomplete></div>
              <input type="number" [(ngModel)]="m.quantity" [ngModelOptions]="{standalone: true}" step="0.01" min="0.01" placeholder="Qty" style="width:80px;" required />
              @if (bomMaterials().length > 1) { <button type="button" class="ofa-btn ofa-btn-outline" (click)="removeBomMat($index)">×</button> }
            </div>
          }
          <div style="display:flex;gap:0.5rem;">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="addBomMat()">+ Raw Material</button>
            <button type="submit" class="ofa-btn ofa-btn-primary">Save BOM ({{ bomMaterials().length }})</button>
          </div>
        </form>

        <form class="ofa-card form-stack" (ngSubmit)="postProduction()">
          <h3>2. Post Production Entry</h3>
          <select [(ngModel)]="prodForm.billOfMaterialId" name="bomId" required>
            <option [ngValue]="0">Select BOM...</option>
            @for (b of boms(); track b['id']) { <option [ngValue]="b['id']">{{ b['name'] }} ({{ b['code'] }})</option> }
          </select>
          <select [(ngModel)]="prodForm.rawMaterialGodownId" name="rawGd" title="Raw Material Godown">
            @for (g of godowns(); track g['id']) { <option [ngValue]="g['id']">RM Store: {{ g['name'] }}</option> }
          </select>
          <select [(ngModel)]="prodForm.finishedGoodsGodownId" name="finGd" title="Finished Goods Godown">
            @for (g of godowns(); track g['id']) { <option [ngValue]="g['id']">FG Store: {{ g['name'] }}</option> }
          </select>
          <input type="date" [(ngModel)]="prodForm.productionDate" name="pDate" required />
          <input type="number" [(ngModel)]="prodForm.producedQuantity" name="pQty" step="0.01" placeholder="Produced Qty" required />
          <input [(ngModel)]="prodForm.outputBatchNo" name="batch" placeholder="Output Batch #" />
          <button type="submit" class="ofa-btn ofa-btn-primary">Post Production</button>
        </form>
      </div>

      <div class="ofa-card">
        <h3>Posted Production Entries</h3>
        <table class="erp-table">
          <thead><tr><th>Entry #</th><th>Date</th><th class="num">Qty</th><th class="num">Material Cost</th><th class="num">Unit Cost</th></tr></thead>
          <tbody>
            @for (e of entries(); track e['id']) {
              <tr>
                <td><strong>{{ e['entryNumber'] }}</strong></td>
                <td>{{ e['productionDate'] }}</td>
                <td class="num">{{ e['producedQuantity'] }}</td>
                <td class="num">{{ e['totalMaterialCost'] }}</td>
                <td class="num"><strong>{{ e['unitProductionCost'] }}</strong></td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }

    @if (tab() === 'jobcards') {
      <form class="ofa-card form-grid" (ngSubmit)="createJobCard()">
        <input type="date" [(ngModel)]="jcForm.scheduledDate" name="jcDate" required />
        <select [(ngModel)]="jcForm.billOfMaterialId" name="jcBom" required>
          <option [ngValue]="0">Select BOM...</option>
          @for (b of boms(); track b['id']) { <option [ngValue]="b['id']">{{ b['name'] }}</option> }
        </select>
        <select [(ngModel)]="jcForm.processTypeId" name="jcProc">
          <option [ngValue]="null">Process Type...</option>
          @for (p of processTypes(); track p['id']) { <option [ngValue]="p['id']">{{ p['name'] }}</option> }
        </select>
        <select [(ngModel)]="jcForm.gradeId" name="jcGrade">
          <option [ngValue]="null">Quality Grade...</option>
          @for (g of grades(); track g['id']) { <option [ngValue]="g['id']">{{ g['name'] }}</option> }
        </select>
        <input type="number" step="0.01" [(ngModel)]="jcForm.plannedQuantity" name="jcQty" placeholder="Planned Qty" required />
        <input [(ngModel)]="jcForm.assignedWorkerName" name="jcWorker" placeholder="Supervisor / Worker" />
        <button type="submit" class="ofa-btn ofa-btn-primary">+ Create Job Card</button>
      </form>

      <div class="ofa-card">
        <table class="erp-table">
          <thead><tr><th>Job Card #</th><th>Date</th><th>Planned</th><th>Stage</th><th>Status</th><th>Action</th></tr></thead>
          <tbody>
            @for (j of jobCards(); track j['id']) {
              <tr>
                <td><strong>{{ j['jobCardNumber'] }}</strong></td>
                <td>{{ j['scheduledDate'] }}</td>
                <td>{{ j['plannedQuantity'] }} (Done: {{ j['completedQuantity'] }})</td>
                <td>{{ j['stageName'] }}</td>
                <td>{{ j['status'] }}</td>
                <td>
                  <button type="button" class="ofa-btn ofa-btn-outline" (click)="markCompleted(j)">Mark Completed</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }

    @if (tab() === 'masters') {
      <div class="split-2">
        <form class="ofa-card form-stack" (ngSubmit)="saveProcessType()">
          <h3>Process Types &amp; Stages</h3>
          <input [(ngModel)]="procForm.code" name="pCode" placeholder="Code (e.g. CUT)" required />
          <input [(ngModel)]="procForm.name" name="pName" placeholder="Process Name (e.g. Cutting &amp; Grading)" required />
          <button type="submit" class="ofa-btn ofa-btn-primary">Add Process Type</button>
        </form>

        <form class="ofa-card form-stack" (ngSubmit)="saveGrade()">
          <h3>Production Quality Grades</h3>
          <input [(ngModel)]="gradeForm.code" name="gCode" placeholder="Grade Code (e.g. GRADE-A)" required />
          <input [(ngModel)]="gradeForm.name" name="gName" placeholder="Grade Name (e.g. Export Grade A)" required />
          <button type="submit" class="ofa-btn ofa-btn-primary">Add Grade</button>
        </form>
      </div>

      <form class="ofa-card" (ngSubmit)="postMaterialIssue()">
        <div class="ofa-card-head">
          <h3>Multi-Item Material Issue ({{ miLines().length }})</h3>
          <button type="submit" class="ofa-btn ofa-btn-primary">Issue Raw Materials</button>
        </div>
        <div class="form-grid" style="margin-bottom:0.75rem;">
          <input type="date" [(ngModel)]="miForm.issueDate" name="miDate" required />
          <select [(ngModel)]="miForm.fromGodownId" name="miGd" title="From Godown">
            @for (g of godowns(); track g['id']) { <option [ngValue]="g['id']">From: {{ g['name'] }}</option> }
          </select>
          <input [(ngModel)]="miForm.issuedToDepartment" name="miDept" placeholder="Department / Floor" />
        </div>
        @for (ml of miLines(); track $index) {
          <div style="display:flex;gap:0.5rem;align-items:center;margin-bottom:0.45rem;">
            <div style="flex:1;"><ofa-erp-autocomplete [(ngModel)]="ml.rawItemId" [ngModelOptions]="{standalone: true}" [items]="cache.items()" remoteEndpoint="masters/items" placeholder="Raw Material to Issue..."></ofa-erp-autocomplete></div>
            <input type="number" step="0.01" min="0.01" [(ngModel)]="ml.issuedQuantity" [ngModelOptions]="{standalone: true}" placeholder="Issue Qty" style="width:110px;" required />
            @if (miLines().length > 1) { <button type="button" class="ofa-btn ofa-btn-outline" (click)="removeMiLine($index)">×</button> }
          </div>
        }
        <button type="button" class="ofa-btn ofa-btn-outline" (click)="addMiLine()">+ Add Material Row</button>
      </form>
    }
  `,
  styles: [`
    .tab-bar { display: flex; gap: 0.5rem; margin-bottom: 1rem; flex-wrap: wrap; }
    .tab-bar button { padding: 0.45rem 0.9rem; border: 1px solid var(--ofa-border); border-radius: 8px; background: var(--ofa-surface); cursor: pointer; font-weight: 600; }
    .tab-bar button.active { background: var(--ofa-primary); color: #fff; border-color: var(--ofa-primary); }
    .split-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem; margin-bottom: 1rem; }
    .form-stack { display: flex; flex-direction: column; gap: 0.65rem; }
    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(165px, 1fr)); gap: 0.65rem; margin-bottom: 1rem; }
    input, select { padding: 0.42rem 0.6rem; border: 1px solid var(--ofa-border); border-radius: var(--ofa-radius); }
    .erp-table { width: 100%; border-collapse: collapse; }
    .erp-table th, .erp-table td { padding: var(--ofa-density-pad) 0.6rem; border-bottom: 1px solid var(--ofa-border); text-align: left; }
    .erp-table th.num, .erp-table td.num { text-align: right; }
  `]
})
export class ProductionWorkspaceComponent implements OnInit {
  readonly cache = inject(MasterCacheStore);
  private readonly api = inject(OfaApiService);
  private readonly context = inject(WorkContextStore);

  readonly tab = signal<'bom' | 'jobcards' | 'masters'>('bom');
  readonly boms = signal<Record<string, unknown>[]>([]);
  readonly entries = signal<Record<string, unknown>[]>([]);
  readonly jobCards = signal<Record<string, unknown>[]>([]);
  readonly processTypes = signal<Record<string, unknown>[]>([]);
  readonly grades = signal<Record<string, unknown>[]>([]);
  readonly godowns = signal<Record<string, any>[]>([]);

  bomForm = { code: '', name: '', finishedItemId: 0, standardOutputQty: 1 };
  readonly bomMaterials = signal([{ rawItemId: 0, quantity: 1, wastagePercent: 0 }]);
  prodForm = { branchId: 1, documentTypeId: 1, financialYearId: 1, billOfMaterialId: 0, productionDate: new Date().toISOString().slice(0, 10), rawMaterialGodownId: 1, finishedGoodsGodownId: 1, producedQuantity: 1, outputBatchNo: '' };

  jcForm = { branchId: 1, scheduledDate: new Date().toISOString().slice(0, 10), billOfMaterialId: 0, processTypeId: null as number | null, gradeId: null as number | null, plannedQuantity: 10, assignedWorkerName: '' };
  procForm = { code: '', name: '', sequenceOrder: 1 };
  gradeForm = { code: '', name: '', qualityNotes: '' };
  miForm = { branchId: 1, documentTypeId: 1, financialYearId: 1, issueDate: new Date().toISOString().slice(0, 10), fromGodownId: 1, issuedToDepartment: '' };
  readonly miLines = signal([{ rawItemId: 0, issuedQuantity: 1 }]);

  ngOnInit(): void {
    this.load();
    const bid = this.context.branchId();
    this.api.getGodowns(bid).subscribe(r => {
      if (r.success && r.data) {
        const list = r.data as Record<string, any>[];
        this.godowns.set(list);
        if (list.length > 0) {
          this.prodForm.rawMaterialGodownId = Number(list[0]['id']);
          this.prodForm.finishedGoodsGodownId = Number(list[0]['id']);
          this.miForm.fromGodownId = Number(list[0]['id']);
        }
      }
    });
    this.api.getDocumentTypes(bid).subscribe(r => {
      if (r.success && r.data) {
        const prd = (r.data as Record<string, any>[]).find(d => d['transactionKind'] === 17);
        if (prd) { this.prodForm.documentTypeId = Number(prd['id']); this.miForm.documentTypeId = Number(prd['id']); }
      }
    });
  }

  addBomMat(): void { this.bomMaterials.update(a => [...a, { rawItemId: 0, quantity: 1, wastagePercent: 0 }]); }
  removeBomMat(i: number): void { this.bomMaterials.update(a => a.filter((_, idx) => idx !== i)); }
  addMiLine(): void { this.miLines.update(a => [...a, { rawItemId: 0, issuedQuantity: 1 }]); }
  removeMiLine(i: number): void { this.miLines.update(a => a.filter((_, idx) => idx !== i)); }

  load(): void {
    this.api.getBoms().subscribe(res => { if (res.success && res.data) this.boms.set(res.data as Record<string, unknown>[]); });
    this.api.getProductionEntries().subscribe(res => { if (res.success && res.data) this.entries.set(res.data as Record<string, unknown>[]); });
  }

  loadExtras(): void {
    this.api.getJobCards().subscribe(res => { if (res.success && res.data) this.jobCards.set(res.data as Record<string, unknown>[]); });
    this.api.getProcessTypes().subscribe(res => { if (res.success && res.data) this.processTypes.set(res.data as Record<string, unknown>[]); });
    this.api.getGrades().subscribe(res => { if (res.success && res.data) this.grades.set(res.data as Record<string, unknown>[]); });
  }

  createBom(): void {
    const mats = this.bomMaterials().filter(m => m.rawItemId > 0 && m.quantity > 0);
    if (!this.bomForm.finishedItemId || mats.length === 0) return;
    this.api.createBom({ ...this.bomForm, materials: mats }).subscribe(() => {
      this.bomMaterials.set([{ rawItemId: 0, quantity: 1, wastagePercent: 0 }]);
      this.load();
    });
  }

  postProduction(): void {
    this.prodForm.branchId = this.context.branchId() ?? 1;
    this.api.postProductionEntry(this.prodForm).subscribe(() => this.load());
  }

  createJobCard(): void {
    this.jcForm.branchId = this.context.branchId() ?? 1;
    this.api.createJobCard(this.jcForm).subscribe(() => this.loadExtras());
  }

  markCompleted(j: Record<string, unknown>): void {
    this.api.advanceJobCard(Number(j['id']), {
      stageName: 'Completed',
      status: 'Completed',
      completedQuantity: Number(j['plannedQuantity']),
      wastageQuantity: 0
    }).subscribe(() => this.loadExtras());
  }

  saveProcessType(): void {
    this.api.createProcessType(this.procForm).subscribe(() => { this.procForm.code = ''; this.procForm.name = ''; this.loadExtras(); });
  }

  saveGrade(): void {
    this.api.createGrade(this.gradeForm).subscribe(() => { this.gradeForm.code = ''; this.gradeForm.name = ''; this.loadExtras(); });
  }

  postMaterialIssue(): void {
    const valid = this.miLines().filter(l => l.rawItemId > 0 && l.issuedQuantity > 0);
    if (valid.length === 0) return;
    this.miForm.branchId = this.context.branchId() ?? 1;
    this.api.issueMaterials({ ...this.miForm, lines: valid }).subscribe(() => {
      this.miLines.set([{ rawItemId: 0, issuedQuantity: 1 }]);
      this.loadExtras();
    });
  }
}
