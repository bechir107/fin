import { Component, HostBinding, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar/admin-sidebar.component';
import { TopbarComponent } from '../../../shared/topbar/topbar.component';
import {
  AdminService,
  PatientRow,
  PatientMealPlan,
} from '../../../services/admin.service';
import { UiService } from '../../../services/ui.service';

@Component({
  selector: 'app-admin-plans',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminSidebarComponent, TopbarComponent],
  templateUrl: './admin-plans.component.html',
  styleUrl: './admin-plans.component.css'
})
export class AdminPlansComponent implements OnInit, OnDestroy {
  @HostBinding('class.admin-host') hostClass = true;

  // ── Patient plans ──────────────────────────────────────────────
  patients: PatientRow[] = [];
  selectedPatient: PatientRow | null = null;
  patientQuery = '';
  patientDropdownOpen = false;
  patientPlans: PatientMealPlan[] = [];
  plansLoading = false;
  planSelectedDay: Record<number, string> = {};

  aiModalOpen = false;
  aiForm = { cuisine: '', notes: '' };
  aiGenerating = false;
  aiError = '';

  editPlanModalOpen = false;
  editPlanSaving = false;
  editPlanError = '';
  editPlanTarget: PatientMealPlan | null = null;
  editPlanForm = { nom: '', date_debut: '', date_fin: '', notes: '', contenu: '' };

  readonly cuisines = [
    'Mediterranean', 'Indian', 'Asian', 'American',
    'Middle Eastern', 'African', 'European', 'Latin American',
  ];

  readonly mealDisplayLabels: Record<string, string> = {
    petit_dejeuner: 'Petit-déjeuner', dejeuner: 'Déjeuner', collation: 'Collation', diner: 'Dîner',
  };

  private readonly DAY_ORDER = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
  private readonly MEAL_ORDER = ['petit_dejeuner','dejeuner','collation','diner'];

  constructor(private admin: AdminService, private ui: UiService) {}

  ngOnInit() {
    document.body.classList.add('has-shell');
    this.admin.listPatients().subscribe({ next: (rows) => { this.patients = rows; }, error: () => {} });
  }
  ngOnDestroy() { document.body.classList.remove('has-shell'); }

  // ── Patient dropdown ───────────────────────────────────────────

  patientLabel(p: PatientRow): string {
    return `${p.user?.prenom ?? ''} ${p.user?.nom ?? ''}`.trim();
  }

  get filteredPatients(): PatientRow[] {
    const q = this.patientQuery.trim().toLowerCase();
    if (!q) return this.patients;
    return this.patients.filter(p => {
      const u = p.user;
      return `${u?.prenom ?? ''} ${u?.nom ?? ''} ${u?.email ?? ''} ${u?.telephone ?? ''}`.toLowerCase().includes(q);
    });
  }

  clearSearch() {
    this.patientQuery = '';
    this.selectedPatient = null;
    this.patientPlans = [];
    this.planSelectedDay = {};
    this.patientDropdownOpen = false;
  }

  initials(p: PatientRow): string {
    return `${p.user?.prenom?.[0] ?? ''}${p.user?.nom?.[0] ?? ''}`.toUpperCase();
  }

  getDayForPlan(planId: number, days: string[]): string {
    return this.planSelectedDay[planId] ?? (days[0] ?? '');
  }

  setDayForPlan(planId: number, day: string) {
    this.planSelectedDay[planId] = day;
  }

  onPatientInput() {
    this.patientDropdownOpen = true;
    if (this.selectedPatient && this.patientQuery !== this.patientLabel(this.selectedPatient)) {
      this.selectedPatient = null;
      this.patientPlans = [];
    }
  }

  selectPatient(p: PatientRow) {
    this.selectedPatient = p;
    this.patientQuery = this.patientLabel(p);
    this.patientDropdownOpen = false;
    this.loadPatientPlans();
  }

  closeDropdown() { setTimeout(() => { this.patientDropdownOpen = false; }, 150); }

  loadPatientPlans() {
    if (!this.selectedPatient) return;
    this.plansLoading = true;
    this.admin.listPatientPlans(this.selectedPatient.id_patient).subscribe({
      next: (rows) => {
        this.patientPlans = rows;
        this.planSelectedDay = {};
        for (const p of rows) {
          const days = this.contenuKeys(p.contenu);
          if (days.length) this.planSelectedDay[p.id] = days[0];
        }
        this.plansLoading = false;
      },
      error: () => { this.plansLoading = false; }
    });
  }

  deletePlan(p: PatientMealPlan) {
    this.ui.confirm({
      title: 'Supprimer le plan',
      message: `Supprimer « ${p.nom} » ?`,
      confirmText: 'Supprimer',
      danger: true,
    }).then(ok => {
      if (!ok) return;
      this.admin.deletePatientPlan(p.id).subscribe(() => this.loadPatientPlans());
    });
  }

  // ── Impression / export PDF du plan ─────────────────────────────
  printPlan(p: PatientMealPlan) {
    const win = window.open('', '_blank', 'width=900,height=1100');
    if (!win) {
      this.ui.error('Le navigateur a bloqué l\'ouverture de la fenêtre d\'impression.');
      return;
    }
    win.document.write(this.buildPrintHtml(p));
    win.document.close();
    // Laisse le temps aux ressources de se charger avant la boîte d'impression
    win.onload = () => { setTimeout(() => { win.focus(); win.print(); }, 250); };
  }

  private esc(s: any): string {
    if (s === null || s === undefined) return '';
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  private buildPrintHtml(p: PatientMealPlan): string {
    const patient = this.selectedPatient;
    const patientName = patient ? this.esc(this.patientLabel(patient)) : '';
    const patientMeta = patient
      ? [patient.user?.email, patient.user?.telephone].filter(Boolean).map(x => this.esc(x)).join(' · ')
      : '';
    const dates = p.date_debut
      ? `Du ${this.esc(p.date_debut)} au ${this.esc(p.date_fin || '—')}`
      : 'Durée non spécifiée';
    const now = new Date().toLocaleDateString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });

    const days = this.contenuKeys(p.contenu);
    const daysHtml = days.length === 0
      ? '<p class="empty">Aucun repas défini.</p>'
      : days.map(jour => this.buildDayHtml(jour, p.contenu[jour])).join('');

    return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <title>${this.esc(p.nom)} — ${patientName || 'Plan alimentaire'}</title>
  <style>
    @page { size: A4; margin: 16mm 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      color: #0f1530; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    .hd { display: flex; justify-content: space-between; align-items: flex-start;
          border-bottom: 2px solid #4f46e5; padding-bottom: 14px; margin-bottom: 22px; }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand-mark { width: 32px; height: 32px; border-radius: 8px; background: #4f46e5;
                  color: #fff; display: grid; place-items: center; font-weight: 800; font-size: 13px; }
    .brand-name { font-weight: 800; font-size: 18px; letter-spacing: -0.01em; }
    .brand-name span { color: #4f46e5; }
    .hd-meta { font-size: 10.5px; color: #6b7280; text-align: right; line-height: 1.5; }
    h1 { font-size: 22px; margin: 0 0 4px; letter-spacing: -0.02em; }
    .sub { color: #6b7280; font-size: 12.5px; margin-bottom: 18px; }
    .patient-box { background: #eef2ff; border-left: 3px solid #4f46e5;
                   padding: 10px 14px; border-radius: 6px; margin-bottom: 22px; }
    .patient-name { font-weight: 700; font-size: 14px; }
    .patient-meta { font-size: 11.5px; color: #4b5563; margin-top: 2px; }
    .day { margin: 0 0 16px; page-break-inside: avoid; }
    .day-name { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;
                color: #4f46e5; padding-bottom: 4px; border-bottom: 1px solid #e5e7eb; margin-bottom: 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th { text-align: left; font-weight: 600; color: #6b7280; font-size: 10.5px;
         text-transform: uppercase; letter-spacing: 0.04em; padding: 6px 8px;
         border-bottom: 1px solid #e5e7eb; }
    td { padding: 8px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
    td.meal { font-weight: 600; color: #0f1530; width: 110px; white-space: nowrap; }
    td.dish { color: #1f2937; }
    td.kcal, td.macro { text-align: right; font-variant-numeric: tabular-nums;
                        color: #4b5563; white-space: nowrap; font-size: 11.5px; }
    td.kcal { font-weight: 700; color: #4f46e5; }
    .notes { margin-top: 18px; padding: 12px 14px; background: #fef3c7;
             border-left: 3px solid #f59e0b; border-radius: 6px; font-size: 12px; line-height: 1.5; }
    .notes-lbl { font-weight: 700; color: #92400e; font-size: 11px;
                 text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 4px; }
    .ft { margin-top: 26px; padding-top: 12px; border-top: 1px solid #e5e7eb;
          font-size: 10px; color: #9ca3af; text-align: center; line-height: 1.5; }
    .empty { color: #6b7280; font-style: italic; padding: 14px; text-align: center; }
    @media print { .no-print { display: none !important; } }
  </style>
</head>
<body>
  <header class="hd">
    <div class="brand">
      <div class="brand-mark">N</div>
      <div class="brand-name">Nutri<span>Net</span></div>
    </div>
    <div class="hd-meta">
      Imprimé le ${now}<br>
      Cabinet Dr. Sarah Benali
    </div>
  </header>

  <h1>${this.esc(p.nom)}</h1>
  <div class="sub">${dates}</div>

  ${patient ? `
  <div class="patient-box">
    <div class="patient-name">${patientName}</div>
    ${patientMeta ? `<div class="patient-meta">${patientMeta}</div>` : ''}
  </div>` : ''}

  ${daysHtml}

  ${p.notes ? `
  <div class="notes">
    <div class="notes-lbl">Notes du nutritionniste</div>
    ${this.esc(p.notes)}
  </div>` : ''}

  <div class="ft">
    Ce document est un plan alimentaire personnalisé établi par votre nutritionniste.<br>
    Pour toute question, contactez votre praticien via la plateforme NutriNet.
  </div>
</body>
</html>`;
  }

  private buildDayHtml(jour: string, repas: any): string {
    const mealKeys = this.contenuMealKeys({ [jour]: repas }, jour);
    if (mealKeys.length === 0) return '';
    const rows = mealKeys.map(meal => {
      const val = repas[meal];
      const label = this.esc(this.mealDisplayLabels[meal] || meal);
      if (val !== null && typeof val === 'object') {
        const macros: string[] = [];
        if (val.proteines) macros.push(`P ${this.esc(val.proteines)}g`);
        if (val.glucides)  macros.push(`G ${this.esc(val.glucides)}g`);
        if (val.lipides)   macros.push(`L ${this.esc(val.lipides)}g`);
        return `<tr>
          <td class="meal">${label}</td>
          <td class="dish">${this.esc(val.repas || '—')}</td>
          <td class="kcal">${val.calories ? this.esc(val.calories) + ' kcal' : ''}</td>
          <td class="macro">${macros.join(' · ')}</td>
        </tr>`;
      }
      return `<tr>
        <td class="meal">${label}</td>
        <td class="dish" colspan="3">${this.esc(val || '—')}</td>
      </tr>`;
    }).join('');
    return `<div class="day">
      <div class="day-name">${this.esc(jour)}</div>
      <table>
        <thead><tr><th>Repas</th><th>Plat</th><th style="text-align:right">Énergie</th><th style="text-align:right">Macros</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  }

  openEditPlan(p: PatientMealPlan) {
    this.editPlanTarget = p;
    this.editPlanError = '';
    this.editPlanForm = {
      nom: p.nom ?? '',
      date_debut: p.date_debut ?? '',
      date_fin: p.date_fin ?? '',
      notes: p.notes ?? '',
      contenu: JSON.stringify(p.contenu ?? {}, null, 2),
    };
    this.editPlanModalOpen = true;
  }
  closeEditPlan() { if (!this.editPlanSaving) this.editPlanModalOpen = false; }
  formatPlanJson() {
    try {
      const parsed = JSON.parse(this.editPlanForm.contenu || '{}');
      this.editPlanForm.contenu = JSON.stringify(parsed, null, 2);
      this.editPlanError = '';
    } catch {
      this.editPlanError = 'JSON invalide — impossible de formater.';
    }
  }
  saveEditPlan() {
    if (!this.editPlanTarget) return;
    this.editPlanError = '';
    let contenu: any;
    try {
      contenu = this.editPlanForm.contenu.trim() ? JSON.parse(this.editPlanForm.contenu) : {};
    } catch {
      this.editPlanError = 'Le contenu doit être un JSON valide.';
      return;
    }
    const body: any = {
      nom: this.editPlanForm.nom.trim() || undefined,
      date_debut: this.editPlanForm.date_debut || null,
      date_fin: this.editPlanForm.date_fin || null,
      notes: this.editPlanForm.notes || null,
      contenu,
    };
    this.editPlanSaving = true;
    this.admin.updatePatientPlan(this.editPlanTarget.id, body).subscribe({
      next: () => {
        this.editPlanSaving = false;
        this.editPlanModalOpen = false;
        this.loadPatientPlans();
        this.ui.success('Plan mis à jour.');
      },
      error: (err) => {
        this.editPlanSaving = false;
        this.editPlanError = err.error?.error ?? 'Erreur lors de la mise à jour.';
      }
    });
  }

  openAi() { this.aiModalOpen = true; this.aiForm = { cuisine: '', notes: '' }; this.aiError = ''; }
  closeAi() { if (!this.aiGenerating) this.aiModalOpen = false; }

  generateAi() {
    if (!this.aiForm.cuisine) { this.aiError = 'Choisissez une cuisine.'; return; }
    if (!this.selectedPatient) return;
    this.aiGenerating = true;
    this.aiError = '';
    this.admin.generateAiPlan(this.selectedPatient.id_patient, this.aiForm.cuisine, this.aiForm.notes).subscribe({
      next: () => { this.aiGenerating = false; this.closeAi(); this.loadPatientPlans(); },
      error: (err: any) => {
        this.aiGenerating = false;
        this.aiError = err.error?.error ?? 'Erreur lors de la génération.';
      },
    });
  }

  // ── Plan content helpers ───────────────────────────────────────

  contenuKeys(c: any): string[] {
    return Object.keys(c || {}).sort((a, b) => {
      const ia = this.DAY_ORDER.indexOf(a), ib = this.DAY_ORDER.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }

  contenuMealKeys(c: any, jour: string): string[] {
    return Object.keys(c?.[jour] || {}).sort((a, b) => {
      const ia = this.MEAL_ORDER.indexOf(a), ib = this.MEAL_ORDER.indexOf(b);
      if (ia === -1 && ib === -1) return a.localeCompare(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }

  isMealObject(v: any): boolean { return v !== null && typeof v === 'object'; }
}
