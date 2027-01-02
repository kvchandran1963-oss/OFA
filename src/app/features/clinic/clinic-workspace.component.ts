import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { MasterCacheStore } from '../../core/cache/master-cache.store';
import { OfaApiService } from '../../core/services/ofa-api.service';
import { ErpAutocompleteComponent } from '../../shared/ui/erp-autocomplete.component';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

type ClinicTab = 'calendar' | 'patients' | 'consult' | 'lab' | 'doctors';

@Component({
  selector: 'ofa-clinic-workspace',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent, ErpAutocompleteComponent],
  template: `
    <ofa-page-header
      breadcrumb="Operations > Clinic & EMR"
      title="Clinic, Appointments, EMR &amp; Lab Operations"
      subtitle="Calendar scheduling, Patient history, Doctor prescriptions, Lab test results &amp; integrated Accounts billing">
      <button type="button" class="ofa-btn ofa-btn-outline" (click)="loadAll()">
        <i class="fa-solid fa-rotate"></i> Refresh
      </button>
      <button type="button" class="ofa-btn ofa-btn-primary" (click)="activeTab.set('calendar'); showApptModal.set(true)">
        <i class="fa-solid fa-calendar-plus"></i> Book Appointment
      </button>
    </ofa-page-header>

    @if (toastMsg()) {
      <div class="ok-box"><i class="fa-solid fa-circle-check"></i> {{ toastMsg() }}</div>
    }
    @if (errMsg()) {
      <div class="err-box"><i class="fa-solid fa-circle-exclamation"></i> {{ errMsg() }}</div>
    }

    <div class="ofa-card" style="margin-bottom:1rem;">
      <div class="ofa-tab-underline" style="margin-bottom:1rem;">
        <button type="button" [class.active]="activeTab() === 'calendar'" (click)="activeTab.set('calendar')">
          <i class="fa-solid fa-calendar-days"></i> 1. Appointments Calendar
        </button>
        <button type="button" [class.active]="activeTab() === 'patients'" (click)="activeTab.set('patients')">
          <i class="fa-solid fa-hospital-user"></i> 2. Patients &amp; History
        </button>
        <button type="button" [class.active]="activeTab() === 'consult'" (click)="activeTab.set('consult')">
          <i class="fa-solid fa-stethoscope"></i> 3. Doctor Consultation &amp; Rx
        </button>
        <button type="button" [class.active]="activeTab() === 'lab'" (click)="activeTab.set('lab')">
          <i class="fa-solid fa-flask-vial"></i> 4. Lab Tests &amp; Results
        </button>
        <button type="button" [class.active]="activeTab() === 'doctors'" (click)="activeTab.set('doctors')">
          <i class="fa-solid fa-user-doctor"></i> 5. Doctors
        </button>
      </div>

      <!-- 1. APPOINTMENTS & CALENDAR -->
      @if (activeTab() === 'calendar') {
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.65rem;margin-bottom:0.85rem;">
          <div style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;">
            <label style="font-size:0.82rem;font-weight:600;">Date:
              <input type="date" [(ngModel)]="calDate" (ngModelChange)="loadAppointments()" style="margin-left:0.35rem;" />
            </label>
            <select [(ngModel)]="calDoctorId" (ngModelChange)="loadAppointments()">
              <option [ngValue]="null">All Doctors</option>
              @for (d of doctors(); track d['id']) { <option [ngValue]="d['id']">Dr. {{ d['name'] }} ({{ d['specialization'] }})</option> }
            </select>
          </div>
          <button type="button" class="ofa-btn ofa-btn-primary" (click)="showApptModal.set(true)">+ New Appointment</button>
        </div>

        <div style="overflow-x:auto;">
          <table class="erp-table">
            <thead>
              <tr><th>Appt #</th><th>Date</th><th>Time</th><th>Patient</th><th>Doctor</th><th>Reason</th><th>Status</th><th style="text-align:right;">Actions</th></tr>
            </thead>
            <tbody>
              @for (a of appointments(); track a['id']) {
                <tr>
                  <td><code>{{ a['appointmentNumber'] }}</code></td>
                  <td>{{ a['appointmentDate'] }}</td>
                  <td><strong>{{ a['slotTime'] }}</strong></td>
                  <td>{{ patientName(a['patientId']) }}</td>
                  <td>Dr. {{ doctorName(a['doctorId']) }}</td>
                  <td>{{ a['reason'] || '-' }}</td>
                  <td><span class="st-pill" [class]="'st-' + (a['status'] || '').toLowerCase()">{{ a['status'] }}</span></td>
                  <td style="text-align:right;white-space:nowrap;">
                    @if (a['status'] === 'Scheduled') {
                      <button type="button" class="act-btn" (click)="setApptStatus(a['id'], 'CheckedIn')">Check In</button>
                    }
                    @if (a['status'] !== 'Cancelled' && a['status'] !== 'Completed') {
                      <button type="button" class="act-btn edit" (click)="startConsultFromAppt(a)">Consult</button>
                      <button type="button" class="act-btn" (click)="openReschedule(a)">Reschedule</button>
                      <button type="button" class="act-btn del" (click)="setApptStatus(a['id'], 'Cancelled')">Cancel</button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="8" style="text-align:center;padding:1.5rem;color:var(--ofa-muted);">No appointments for selected filter.</td></tr>
              }
            </tbody>
          </table>
        </div>
      }

      <!-- 2. PATIENTS & HISTORY -->
      @if (activeTab() === 'patients') {
        <div style="display:grid;grid-template-columns:1fr 1.2fr;gap:1rem;align-items:start;">
          <form class="sec-box" (ngSubmit)="savePatient()">
            <h4 style="margin:0 0 0.65rem;">Register / Update Patient</h4>
            <div class="ofa-form-grid">
              <div class="ofa-field"><label class="ofa-field-req">Full Name</label><input [(ngModel)]="patForm.name" name="pName" required /></div>
              <div class="ofa-field"><label>Phone</label><input [(ngModel)]="patForm.phone" name="pPhone" /></div>
              <div class="ofa-field">
                <label>Gender</label>
                <select [(ngModel)]="patForm.gender" name="pGen"><option>Male</option><option>Female</option><option>Other</option></select>
              </div>
              <div class="ofa-field"><label>Date of Birth</label><input type="date" [(ngModel)]="patForm.dateOfBirth" name="pDob" /></div>
              <div class="ofa-field"><label>Blood Group</label><input [(ngModel)]="patForm.bloodGroup" name="pBg" placeholder="e.g. O+" /></div>
              <div class="ofa-field"><label>Emergency Contact</label><input [(ngModel)]="patForm.emergencyContact" name="pEmg" /></div>
              <div class="ofa-field" style="grid-column:1 / -1;"><label>Allergies</label><input [(ngModel)]="patForm.allergies" name="pAll" placeholder="e.g. Penicillin, Dust" /></div>
              <div class="ofa-field" style="grid-column:1 / -1;"><label>Chronic Conditions</label><input [(ngModel)]="patForm.chronicConditions" name="pChr" placeholder="e.g. Diabetes, Hypertension" /></div>
            </div>
            <div style="margin-top:0.75rem;display:flex;justify-content:flex-end;">
              <button type="submit" class="ofa-btn ofa-btn-primary">Save Patient</button>
            </div>
          </form>

          <div class="sec-box">
            <h4 style="margin:0 0 0.65rem;">Registered Patients ({{ patients().length }})</h4>
            <div style="max-height:360px;overflow-y:auto;">
              <table class="erp-table">
                <thead><tr><th>Code</th><th>Name</th><th>Phone</th><th>Blood</th><th></th></tr></thead>
                <tbody>
                  @for (p of patients(); track p['id']) {
                    <tr>
                      <td><code>{{ p['patientCode'] }}</code></td>
                      <td><strong>{{ p['name'] }}</strong></td>
                      <td>{{ p['phone'] || '-' }}</td>
                      <td>{{ p['bloodGroup'] || '-' }}</td>
                      <td style="text-align:right;">
                        <button type="button" class="act-btn" (click)="viewHistory(p['id'])"><i class="fa-solid fa-clock-rotate-left"></i> History</button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>

        @if (historyData()) {
          <div class="sec-box" style="margin-top:1rem;background:#f8fafc;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
              <h4 style="margin:0;">Patient History: {{ historyData()!.patient['name'] }} ({{ historyData()!.patient['patientCode'] }})</h4>
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="historyData.set(null)">Close</button>
            </div>
            <div style="font-size:0.8rem;color:#334155;margin-bottom:0.65rem;">
              Allergies: <strong>{{ historyData()!.patient['allergies'] || 'None' }}</strong> |
              Chronic: <strong>{{ historyData()!.patient['chronicConditions'] || 'None' }}</strong>
            </div>
            <table class="erp-table">
              <thead><tr><th>Visit Date</th><th>Diagnosis</th><th>Doctor Notes</th><th>Billed</th></tr></thead>
              <tbody>
                @for (c of historyData()!.consultations; track c['id']) {
                  <tr>
                    <td>{{ c['visitDate'] }}</td>
                    <td><strong>{{ c['diagnosis'] || c['chiefComplaint'] || '-' }}</strong></td>
                    <td>{{ c['doctorNotes'] || '-' }}</td>
                    <td>{{ c['billedInvoiceId'] ? 'Invoice #' + c['billedInvoiceId'] : 'Unbilled' }}</td>
                  </tr>
                } @empty {
                  <tr><td colspan="4" style="text-align:center;color:var(--ofa-muted);">No consultations recorded yet.</td></tr>
                }
              </tbody>
            </table>
          </div>
        }
      }

      <!-- 3. DOCTOR CONSULTATION & RX -->
      @if (activeTab() === 'consult') {
        <form (ngSubmit)="saveConsultation()">
          <div class="sec-box" style="margin-bottom:0.85rem;">
            <h4 style="margin:0 0 0.65rem;">Consultation, Vitals &amp; Diagnosis</h4>
            <div class="ofa-form-grid">
              <div class="ofa-field">
                <label class="ofa-field-req">Patient</label>
                <select [(ngModel)]="consForm.patientId" name="cPat" required>
                  <option [ngValue]="0">Select Patient...</option>
                  @for (p of patients(); track p['id']) { <option [ngValue]="p['id']">{{ p['name'] }} ({{ p['patientCode'] }})</option> }
                </select>
              </div>
              <div class="ofa-field">
                <label class="ofa-field-req">Doctor</label>
                <select [(ngModel)]="consForm.doctorId" (ngModelChange)="onConsultDoctorChanged($event)" name="cDoc" required>
                  <option [ngValue]="0">Select Doctor...</option>
                  @for (d of doctors(); track d['id']) { <option [ngValue]="d['id']">Dr. {{ d['name'] }} (Fee ₹{{ d['consultationFee'] }})</option> }
                </select>
              </div>
              <div class="ofa-field"><label>Visit Date</label><input type="date" [(ngModel)]="consForm.visitDate" name="cDate" /></div>
              <div class="ofa-field"><label>Registration Fee (₹)</label><input type="number" step="0.01" [(ngModel)]="consForm.registrationFee" name="cRegFee" /></div>
              <div class="ofa-field"><label>BP / Temp / Pulse / SpO2</label><input [(ngModel)]="consForm.vitals" name="cVit" placeholder="120/80 · 98.6°F · 76 bpm · 98%" /></div>
              <div class="ofa-field"><label>Chief Complaint</label><input [(ngModel)]="consForm.chiefComplaint" name="cComp" placeholder="Fever, cough since 2 days" /></div>
              <div class="ofa-field"><label>Examination Findings</label><input [(ngModel)]="consForm.examinationFindings" name="cExam" placeholder="Throat congested, chest clear" /></div>
              <div class="ofa-field"><label>Diagnosis / Analysis</label><input [(ngModel)]="consForm.diagnosis" name="cDiag" placeholder="Viral URI" /></div>
              <div class="ofa-field"><label>Follow-Up Date</label><input type="date" [(ngModel)]="consForm.followUpDate" name="cFup" /></div>
              <div class="ofa-field"><label>Dispensed By (Pharmacist / Staff)</label><input [(ngModel)]="consForm.dispensedBy" name="cDisp" placeholder="Staff / Pharmacist name" /></div>
              <div class="ofa-field" style="grid-column:1 / -1;"><label>Doctor Description / Clinical Notes</label><textarea rows="2" [(ngModel)]="consForm.doctorNotes" name="cNotes"></textarea></div>
              <div class="ofa-field"><label>Diet &amp; Rest Advice</label><input [(ngModel)]="consForm.advice" name="cAdv" placeholder="Warm fluids, 2 days rest" /></div>
              <div class="ofa-field"><label>Referral Note (If Any)</label><input [(ngModel)]="consForm.referralNote" name="cRef" placeholder="Refer to ENT / Cardiologist" /></div>
            </div>
          </div>

          <div class="sec-box" style="margin-bottom:0.85rem;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.5rem;">
              <h4 style="margin:0;">Prescribe Medicines</h4>
              <button type="button" class="ofa-btn ofa-btn-outline" (click)="addRx()">+ Add Medicine</button>
            </div>
            <table class="erp-table">
              <thead><tr><th>Medicine (From Inventory)</th><th>Dosage</th><th>Frequency</th><th>Days</th><th>Qty</th><th>Instructions</th><th></th></tr></thead>
              <tbody>
                @for (r of rxList(); track $index) {
                  <tr>
                    <td style="min-width:210px;">
                      <ofa-erp-autocomplete
                        [(ngModel)]="r.itemId"
                        [name]="'rxIt_' + $index"
                        [items]="cache.items()"
                        (picked)="onRxPicked(r, $event)"
                        placeholder="Search medicine..."></ofa-erp-autocomplete>
                    </td>
                    <td><input [(ngModel)]="r.dosage" [name]="'rxDos_' + $index" placeholder="500mg / 5ml" style="width:95px;" /></td>
                    <td><input [(ngModel)]="r.frequency" (ngModelChange)="recalcRxQty(r)" [name]="'rxFrq_' + $index" placeholder="1-0-1 / 1-2-2" style="width:95px;" /></td>
                    <td><input type="number" [(ngModel)]="r.durationDays" (ngModelChange)="recalcRxQty(r)" [name]="'rxDay_' + $index" style="width:70px;" /></td>
                    <td><input type="number" step="0.01" [(ngModel)]="r.quantity" [name]="'rxQty_' + $index" style="width:75px;" /></td>
                    <td><input [(ngModel)]="r.instructions" [name]="'rxIns_' + $index" placeholder="After food" /></td>
                    <td><button type="button" class="act-btn del" (click)="removeRx($index)">×</button></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <div class="sec-box" style="margin-bottom:0.85rem;">
            <h4 style="margin:0 0 0.5rem;">Order Lab Tests / Scans (Blood Check, ECG, MRI, etc.)</h4>
            <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
              @for (t of tests(); track t['id']) {
                <label class="ofa-check-pill">
                  <input type="checkbox" [checked]="selectedTestIds().includes(t['id'])" (change)="toggleTest(t['id'], $any($event.target).checked)" />
                  <span>{{ t['name'] }} (₹{{ t['price'] }})</span>
                </label>
              } @empty {
                <small style="color:var(--ofa-muted);">No lab tests configured yet. Add tests in Tab 4.</small>
              }
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:0.55rem;">
            <button type="submit" class="ofa-btn ofa-btn-primary">Save Consultation, Rx &amp; Lab Orders</button>
          </div>
        </form>

        <div class="sec-box" style="margin-top:1rem;">
          <h4 style="margin:0 0 0.5rem;">Recent Consultations &amp; One-Click Billing</h4>
          <table class="erp-table">
            <thead><tr><th>Date</th><th>Patient</th><th>Doctor</th><th>Diagnosis</th><th>Billing Status</th><th style="text-align:right;">Action</th></tr></thead>
            <tbody>
              @for (c of consultations(); track c['id']) {
                <tr>
                  <td>{{ c['visitDate'] }}</td>
                  <td>{{ patientName(c['patientId']) }}</td>
                  <td>Dr. {{ doctorName(c['doctorId']) }}</td>
                  <td>{{ c['diagnosis'] || '-' }}</td>
                  <td>{{ c['billedInvoiceId'] ? 'Billed (Inv #' + c['billedInvoiceId'] + ')' : 'Pending Bill' }}</td>
                  <td style="text-align:right;">
                    @if (!c['billedInvoiceId']) {
                      <button type="button" class="ofa-btn ofa-btn-primary" (click)="billConsultation(c['id'])">
                        <i class="fa-solid fa-file-invoice-dollar"></i> Bill &amp; Collect Cash
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <!-- 4. LAB TESTS & RESULTS -->
      @if (activeTab() === 'lab') {
        <div style="display:grid;grid-template-columns:1fr 1.3fr;gap:1rem;align-items:start;">
          <form class="sec-box" (ngSubmit)="saveTest()">
            <h4 style="margin:0 0 0.65rem;">+ Add Lab Test / Scan</h4>
            <div class="ofa-form-grid">
              <div class="ofa-field"><label class="ofa-field-req">Test Name</label><input [(ngModel)]="testForm.name" name="tName" placeholder="e.g. Complete Blood Count (CBC)" required /></div>
              <div class="ofa-field">
                <label>Category</label>
                <select [(ngModel)]="testForm.category" name="tCat">
                  <option>Blood Check</option><option>Imaging / Scan</option><option>Cardiac</option><option>Urine</option>
                </select>
              </div>
              <div class="ofa-field"><label>Sample Type</label><input [(ngModel)]="testForm.sampleType" name="tSamp" placeholder="Blood / Urine / Scan" /></div>
              <div class="ofa-field"><label>Normal Range</label><input [(ngModel)]="testForm.normalRange" name="tNorm" placeholder="e.g. 4.5 - 11.0" /></div>
              <div class="ofa-field"><label>Unit</label><input [(ngModel)]="testForm.unit" name="tUnit" placeholder="e.g. mg/dL" /></div>
              <div class="ofa-field"><label>Price (₹)</label><input type="number" [(ngModel)]="testForm.price" name="tPrice" /></div>
            </div>
            <div style="margin-top:0.75rem;display:flex;justify-content:flex-end;">
              <button type="submit" class="ofa-btn ofa-btn-primary">Save Test</button>
            </div>
          </form>

          <div class="sec-box">
            <h4 style="margin:0 0 0.65rem;">Lab Orders &amp; Result Entry</h4>
            <table class="erp-table">
              <thead><tr><th>Patient</th><th>Test</th><th>Status</th><th>Result</th><th>Flag</th><th>Performed By</th><th></th></tr></thead>
              <tbody>
                @for (o of labOrders(); track o['id']) {
                  <tr>
                    <td>{{ patientName(o['patientId']) }}</td>
                    <td><strong>{{ o['testName'] }}</strong></td>
                    <td>{{ o['status'] }}</td>
                    <td><input [(ngModel)]="o['resultValue']" [name]="'res_' + o['id']" placeholder="Result value" style="width:100px;" /></td>
                    <td>
                      <select [(ngModel)]="o['resultFlag']" [name]="'flg_' + o['id']">
                        <option>Normal</option><option>High</option><option>Low</option>
                      </select>
                    </td>
                    <td><input [(ngModel)]="o['performedBy']" [name]="'perf_' + o['id']" placeholder="Lab Tech" style="width:95px;" /></td>
                    <td>
                      <button type="button" class="ofa-btn ofa-btn-outline" (click)="saveLabResult(o)">Save</button>
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="7" style="text-align:center;color:var(--ofa-muted);">No lab orders yet.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- 5. DOCTORS & SCHEDULES -->
      @if (activeTab() === 'doctors') {
        <div style="display:grid;grid-template-columns:1fr 1.2fr;gap:1rem;align-items:start;">
          <form class="sec-box" (ngSubmit)="saveDoctor()">
            <h4 style="margin:0 0 0.65rem;">+ Add / Configure Doctor &amp; Schedule</h4>
            <div class="ofa-form-grid">
              <div class="ofa-field"><label class="ofa-field-req">Doctor Name</label><input [(ngModel)]="docForm.name" name="dName" required /></div>
              <div class="ofa-field"><label>Specialization</label><input [(ngModel)]="docForm.specialization" name="dSpec" /></div>
              <div class="ofa-field"><label>Consultation Fee (₹)</label><input type="number" [(ngModel)]="docForm.consultationFee" name="dFee" /></div>
              <div class="ofa-field"><label>Registration Fee (₹)</label><input type="number" [(ngModel)]="docForm.registrationFee" name="dRegFee" /></div>
              <div class="ofa-field"><label>Working Days</label><input [(ngModel)]="docForm.workingDays" name="dDays" placeholder="Mon,Tue,Wed,Thu,Fri,Sat" /></div>
              <div class="ofa-field"><label>Slot Duration (Mins)</label><input type="number" min="5" max="120" [(ngModel)]="docForm.slotMinutes" name="dSlot" /></div>
              <div class="ofa-field"><label>Start Time</label><input type="time" [(ngModel)]="docForm.startTime" name="dStart" /></div>
              <div class="ofa-field"><label>End Time</label><input type="time" [(ngModel)]="docForm.endTime" name="dEnd" /></div>
              <div class="ofa-field"><label>Phone</label><input [(ngModel)]="docForm.phone" name="dPhone" /></div>
            </div>
            <div style="margin-top:0.75rem;display:flex;justify-content:flex-end;">
              <button type="submit" class="ofa-btn ofa-btn-primary">Save Doctor &amp; Schedule</button>
            </div>
          </form>
          <div class="sec-box">
            <h4 style="margin:0 0 0.65rem;">Doctors &amp; Schedules Directory</h4>
            <table class="erp-table">
              <thead><tr><th>Code</th><th>Name</th><th>Schedule</th><th style="text-align:right;">Reg Fee</th><th style="text-align:right;">Consult Fee</th></tr></thead>
              <tbody>
                @for (d of doctors(); track d['id']) {
                  <tr>
                    <td><code>{{ d['code'] }}</code></td>
                    <td><strong>Dr. {{ d['name'] }}</strong><div style="font-size:0.74rem;color:var(--ofa-muted);">{{ d['specialization'] }}</div></td>
                    <td><small>{{ d['workingDays'] || 'Mon-Sat' }} · {{ d['startTime'] || '09:00' }}–{{ d['endTime'] || '17:00' }} ({{ d['slotMinutes'] || 15 }}m)</small></td>
                    <td style="text-align:right;">₹{{ d['registrationFee'] ?? 50 }}</td>
                    <td style="text-align:right;">₹{{ d['consultationFee'] }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }
    </div>

    <!-- Book / Reschedule Appointment Modal -->
    @if (showApptModal()) {
      <div class="ofa-modal-backdrop" (click)="showApptModal.set(false)">
        <form class="ofa-modal" style="max-width:520px;" (click)="$event.stopPropagation()" (ngSubmit)="saveAppointment()">
          <div class="ofa-modal-head">
            <h3>{{ reschedulingId() ? 'Reschedule Appointment' : 'Book Appointment' }}</h3>
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showApptModal.set(false)">×</button>
          </div>
          <div class="ofa-form-grid">
            @if (!reschedulingId()) {
              <div class="ofa-field">
                <label class="ofa-field-req">Patient</label>
                <select [(ngModel)]="apptForm.patientId" name="aPat" required>
                  <option [ngValue]="0">Select Patient...</option>
                  @for (p of patients(); track p['id']) { <option [ngValue]="p['id']">{{ p['name'] }} ({{ p['phone'] }})</option> }
                </select>
              </div>
            }
            <div class="ofa-field">
              <label class="ofa-field-req">Doctor</label>
              <select [(ngModel)]="apptForm.doctorId" (ngModelChange)="loadAvailableSlots()" name="aDoc" required>
                <option [ngValue]="0">Select Doctor...</option>
                @for (d of doctors(); track d['id']) { <option [ngValue]="d['id']">Dr. {{ d['name'] }} ({{ d['startTime'] || '09:00' }}–{{ d['endTime'] || '17:00' }})</option> }
              </select>
            </div>
            <div class="ofa-field"><label class="ofa-field-req">Date</label><input type="date" [(ngModel)]="apptForm.appointmentDate" (ngModelChange)="loadAvailableSlots()" name="aDate" required /></div>
            <div class="ofa-field"><label class="ofa-field-req">Time Slot</label><input type="time" [(ngModel)]="apptForm.slotTime" name="aTime" required /></div>
            @if (doctorSlots().length > 0) {
              <div class="ofa-field" style="grid-column:1 / -1;">
                <label>Available Doctor Slots</label>
                <div style="display:flex;flex-wrap:wrap;gap:0.35rem;max-height:110px;overflow-y:auto;">
                  @for (sl of doctorSlots(); track sl.time) {
                    <button type="button" class="slot-btn" [class.booked]="sl.isBooked" [class.picked]="apptForm.slotTime === sl.time" [disabled]="sl.isBooked" (click)="apptForm.slotTime = sl.time">
                      {{ sl.time }}
                    </button>
                  }
                </div>
              </div>
            }
            <div class="ofa-field" style="grid-column:1 / -1;"><label>Reason / Notes</label><input [(ngModel)]="apptForm.reason" name="aReason" /></div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:0.5rem;margin-top:1rem;">
            <button type="button" class="ofa-btn ofa-btn-outline" (click)="showApptModal.set(false)">Cancel</button>
            <button type="submit" class="ofa-btn ofa-btn-primary">Save Appointment</button>
          </div>
        </form>
      </div>
    }
  `,
  styles: [`
    .sec-box { border: 1px solid var(--ofa-border); border-radius: 10px; padding: 0.9rem; background: #fff; }
    .ok-box { background: #f0fdf4; color: #166534; border: 1px solid #bbf7d0; padding: 0.55rem 0.8rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.84rem; }
    .err-box { background: #fef2f2; color: #b91c1c; border: 1px solid #fecaca; padding: 0.55rem 0.8rem; border-radius: 8px; margin-bottom: 0.75rem; font-size: 0.84rem; }
    .st-pill { padding: 0.18rem 0.5rem; border-radius: 999px; font-size: 0.74rem; font-weight: 600; background: #e2e8f0; }
    .st-scheduled { background: #dbeafe; color: #1d4ed8; }
    .st-checkedin { background: #fef3c7; color: #92400e; }
    .st-completed { background: #dcfce7; color: #166534; }
    .st-cancelled { background: #fee2e2; color: #b91c1c; }
    .act-btn { border: 1px solid var(--ofa-border); background: #fff; border-radius: 6px; padding: 0.25rem 0.5rem; cursor: pointer; margin-left: 0.25rem; font-size: 0.76rem; }
    .act-btn.edit { color: #2563eb; }
    .act-btn.del { color: #dc2626; }
    .slot-btn { padding: 0.25rem 0.5rem; border: 1px solid var(--ofa-border); border-radius: 6px; background: #fff; font-size: 0.75rem; cursor: pointer; }
    .slot-btn.picked { background: var(--ofa-primary); color: #fff; border-color: var(--ofa-primary); }
    .slot-btn.booked { background: #fee2e2; color: #991b1b; text-decoration: line-through; cursor: not-allowed; }
  `]
})
export class ClinicWorkspaceComponent implements OnInit {
  readonly cache = inject(MasterCacheStore);
  private readonly api = inject(OfaApiService);
  private readonly route = inject(ActivatedRoute);

  readonly activeTab = signal<ClinicTab>('calendar');
  readonly doctors = signal<Record<string, any>[]>([]);
  readonly patients = signal<Record<string, any>[]>([]);
  readonly appointments = signal<Record<string, any>[]>([]);
  readonly consultations = signal<Record<string, any>[]>([]);
  readonly tests = signal<Record<string, any>[]>([]);
  readonly labOrders = signal<Record<string, any>[]>([]);
  readonly historyData = signal<{ patient: Record<string, any>; consultations: Record<string, any>[] } | null>(null);

  readonly showApptModal = signal(false);
  readonly reschedulingId = signal<number | null>(null);
  readonly doctorSlots = signal<{ time: string; isBooked: boolean }[]>([]);
  readonly selectedTestIds = signal<number[]>([]);
  readonly rxList = signal<{ itemId: number; medicineName: string; dosage: string; frequency: string; durationDays: number; quantity: number; instructions: string }[]>([]);
  readonly toastMsg = signal('');
  readonly errMsg = signal('');

  calDate = new Date().toISOString().slice(0, 10);
  calDoctorId: number | null = null;

  apptForm = { patientId: 0, doctorId: 0, appointmentDate: new Date().toISOString().slice(0, 10), slotTime: '10:00', reason: '' };
  patForm = { name: '', phone: '', gender: 'Male', dateOfBirth: '', bloodGroup: '', allergies: '', chronicConditions: '', emergencyContact: '' };
  docForm = { name: '', specialization: 'General Physician', consultationFee: 300, registrationFee: 50, workingDays: 'Mon,Tue,Wed,Thu,Fri,Sat', startTime: '09:00', endTime: '17:00', slotMinutes: 15, phone: '', isActive: true };
  testForm = { name: '', category: 'Blood Check', sampleType: 'Blood', normalRange: '', unit: '', price: 250, isActive: true };
  consForm = { appointmentId: null as number | null, patientId: 0, doctorId: 0, visitDate: new Date().toISOString().slice(0, 10), registrationFee: 50, vitals: '', chiefComplaint: '', examinationFindings: '', diagnosis: '', doctorNotes: '', advice: '', referralNote: '', followUpDate: '', dispensedBy: '' };

  ngOnInit(): void {
    const tab = this.route.snapshot.data['tab'] as ClinicTab | undefined;
    if (tab) this.activeTab.set(tab);
    this.loadAll();
  }

  onConsultDoctorChanged(docId: number): void {
    const d = this.doctors().find(x => x['id'] == docId);
    if (d && d['registrationFee'] !== undefined) {
      this.consForm.registrationFee = Number(d['registrationFee']);
    }
  }

  loadAvailableSlots(): void {
    if (!this.apptForm.doctorId || !this.apptForm.appointmentDate) {
      this.doctorSlots.set([]);
      return;
    }
    this.api.getList(`clinic/doctors/${this.apptForm.doctorId}/slots?date=${this.apptForm.appointmentDate}`).subscribe(r => {
      if (r.success && r.data) this.doctorSlots.set(r.data as unknown as { time: string; isBooked: boolean }[]);
    });
  }

  loadAll(): void {
    this.api.getList('clinic/doctors').subscribe(r => r.success && r.data && this.doctors.set(r.data));
    this.api.getList('clinic/patients').subscribe(r => r.success && r.data && this.patients.set(r.data));
    this.api.getList('clinic/consultations').subscribe(r => r.success && r.data && this.consultations.set(r.data));
    this.api.getList('clinic/tests').subscribe(r => r.success && r.data && this.tests.set(r.data));
    this.api.getList('clinic/lab-orders').subscribe(r => r.success && r.data && this.labOrders.set(r.data));
    this.loadAppointments();
  }

  loadAppointments(): void {
    const q = [`from=${this.calDate}`, `to=${this.calDate}`];
    if (this.calDoctorId) q.push(`doctorId=${this.calDoctorId}`);
    this.api.getList(`clinic/appointments?${q.join('&')}`).subscribe(r => r.success && r.data && this.appointments.set(r.data));
  }

  patientName(id: number): string {
    return String(this.patients().find(p => p['id'] == id)?.['name'] ?? `#${id}`);
  }

  doctorName(id: number): string {
    return String(this.doctors().find(d => d['id'] == id)?.['name'] ?? `#${id}`);
  }

  saveDoctor(): void {
    this.api.postSave('clinic/doctors', this.docForm).subscribe(r => {
      if (r.success) {
        this.docForm = { name: '', specialization: 'General Physician', consultationFee: 300, registrationFee: 50, workingDays: 'Mon,Tue,Wed,Thu,Fri,Sat', startTime: '09:00', endTime: '17:00', slotMinutes: 15, phone: '', isActive: true };
        this.notify('Doctor saved.');
        this.loadAll();
      }
    });
  }

  savePatient(): void {
    this.api.postSave('clinic/patients', { ...this.patForm, dateOfBirth: this.patForm.dateOfBirth || null }).subscribe(r => {
      if (r.success) {
        this.patForm = { name: '', phone: '', gender: 'Male', dateOfBirth: '', bloodGroup: '', allergies: '', chronicConditions: '', emergencyContact: '' };
        this.notify('Patient registered & linked to Customer Ledger.');
        this.loadAll();
      }
    });
  }

  viewHistory(id: number): void {
    this.api.getList(`clinic/patients/${id}/history`).subscribe(r => {
      if (r.success && r.data) this.historyData.set(r.data as unknown as { patient: Record<string, any>; consultations: Record<string, any>[] });
    });
  }

  openReschedule(a: Record<string, any>): void {
    this.reschedulingId.set(Number(a['id']));
    this.apptForm = {
      patientId: Number(a['patientId']),
      doctorId: Number(a['doctorId']),
      appointmentDate: String(a['appointmentDate']),
      slotTime: String(a['slotTime']),
      reason: String(a['reason'] ?? '')
    };
    this.showApptModal.set(true);
  }

  saveAppointment(): void {
    const rid = this.reschedulingId();
    if (rid) {
      this.api.putSave(`clinic/appointments/${rid}/reschedule`, {
        appointmentDate: this.apptForm.appointmentDate,
        slotTime: this.apptForm.slotTime,
        doctorId: this.apptForm.doctorId,
        notes: this.apptForm.reason
      }).subscribe(r => {
        if (r.success) {
          this.showApptModal.set(false);
          this.reschedulingId.set(null);
          this.notify('Appointment rescheduled.');
          this.loadAppointments();
        }
      });
      return;
    }
    this.api.postSave('clinic/appointments', this.apptForm).subscribe(r => {
      if (r.success) {
        this.showApptModal.set(false);
        this.notify('Appointment booked.');
        this.loadAppointments();
      }
    });
  }

  setApptStatus(id: number, status: string): void {
    this.api.putSave(`clinic/appointments/${id}/status?status=${status}`, {}).subscribe(r => {
      if (r.success) {
        this.notify(`Appointment ${status}.`);
        this.loadAppointments();
      }
    });
  }

  startConsultFromAppt(a: Record<string, any>): void {
    this.consForm.appointmentId = Number(a['id']);
    this.consForm.patientId = Number(a['patientId']);
    this.consForm.doctorId = Number(a['doctorId']);
    this.activeTab.set('consult');
  }

  addRx(): void {
    this.rxList.update(l => [...l, { itemId: 0, medicineName: '', dosage: '', frequency: '1-0-1', durationDays: 5, quantity: 10, instructions: 'After food' }]);
  }

  recalcRxQty(r: { frequency: string; durationDays: number; quantity: number }): void {
    const parts = String(r.frequency || '')
      .split(/[-+/\s]+/)
      .map(x => parseFloat(x))
      .filter(n => !isNaN(n) && n >= 0);
    if (parts.length === 0) return;
    const daily = parts.reduce((a, b) => a + b, 0);
    const days = Math.max(1, Number(r.durationDays || 1));
    if (daily > 0) r.quantity = +(daily * days).toFixed(2);
  }

  removeRx(i: number): void {
    this.rxList.update(l => l.filter((_, idx) => idx !== i));
  }

  onRxPicked(row: { itemId: number; medicineName: string }, picked: Record<string, any> | null): void {
    if (picked) row.medicineName = String(picked['name'] ?? '');
  }

  toggleTest(id: number, checked: boolean): void {
    this.selectedTestIds.update(ids => checked ? Array.from(new Set([...ids, id])) : ids.filter(x => x !== id));
  }

  saveConsultation(): void {
    this.api.postSave('clinic/consultations', {
      appointmentId: this.consForm.appointmentId,
      patientId: this.consForm.patientId,
      doctorId: this.consForm.doctorId,
      visitDate: this.consForm.visitDate,
      vitalsJson: this.consForm.vitals,
      chiefComplaint: this.consForm.chiefComplaint,
      examinationFindings: this.consForm.examinationFindings,
      diagnosis: this.consForm.diagnosis,
      doctorNotes: this.consForm.doctorNotes,
      advice: this.consForm.advice,
      referralNote: this.consForm.referralNote,
      followUpDate: this.consForm.followUpDate || null,
      registrationFee: Number(this.consForm.registrationFee || 0),
      dispensedBy: this.consForm.dispensedBy || null,
      prescriptions: this.rxList().filter(r => r.medicineName || r.itemId > 0),
      testCatalogIds: this.selectedTestIds()
    }).subscribe(r => {
      if (r.success) {
        this.rxList.set([]);
        this.selectedTestIds.set([]);
        this.consForm = { appointmentId: null, patientId: 0, doctorId: 0, visitDate: new Date().toISOString().slice(0, 10), registrationFee: 50, vitals: '', chiefComplaint: '', examinationFindings: '', diagnosis: '', doctorNotes: '', advice: '', referralNote: '', followUpDate: '', dispensedBy: '' };
        this.notify('Consultation, Prescription & Lab Orders saved.');
        this.loadAll();
      }
    });
  }

  billConsultation(id: number): void {
    this.api.postSave(`clinic/consultations/${id}/bill`, { paymentMode: 'Cash' }).subscribe({
      next: r => {
        if (r.success) {
          this.notify(r.message || 'Clinic bill posted to Accounts.');
          this.loadAll();
        }
      },
      error: e => this.errMsg.set(e?.error?.message ?? 'Billing failed.')
    });
  }

  saveTest(): void {
    this.api.postSave('clinic/tests', this.testForm).subscribe(r => {
      if (r.success) {
        this.testForm = { name: '', category: 'Blood Check', sampleType: 'Blood', normalRange: '', unit: '', price: 250, isActive: true };
        this.notify('Lab test added.');
        this.loadAll();
      }
    });
  }

  saveLabResult(o: Record<string, any>): void {
    this.api.postSave(`clinic/lab-orders/${o['id']}/result`, {
      status: 'Completed',
      resultValue: o['resultValue'],
      resultFlag: o['resultFlag'] || 'Normal',
      technicianRemarks: '',
      performedBy: o['performedBy'] || null
    }).subscribe(r => {
      if (r.success) {
        this.notify('Lab result saved.');
        this.loadAll();
      }
    });
  }

  private notify(msg: string): void {
    this.errMsg.set('');
    this.toastMsg.set(msg);
    setTimeout(() => this.toastMsg.set(''), 3500);
  }
}
