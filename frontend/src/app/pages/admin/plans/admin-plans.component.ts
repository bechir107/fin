import { Component, HostBinding, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar/admin-sidebar.component';
import { TopbarComponent } from '../../../shared/topbar/topbar.component';
import {
  AdminService,
  MealPlanTemplate,
  PatientRow,
  PatientMealPlan,
} from '../../../services/admin.service';
import { UiService } from '../../../services/ui.service';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const MEALS = ['petit_dej', 'dej', 'collation', 'diner'];

@Component({
  selector: 'app-admin-plans',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminSidebarComponent, TopbarComponent],
  templateUrl: './admin-plans.component.html',
  styleUrl: './admin-plans.component.css'
})
export class AdminPlansComponent implements OnInit, OnDestroy {
  @HostBinding('class.admin-host') hostClass = true;

  tab: 'patients' | 'templates' = 'patients';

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

  // ── Templates ──────────────────────────────────────────────────
  templates: MealPlanTemplate[] = [];
  templateQuery = '';
  loading = true;
  error = '';
  modalOpen = false;
  editing: MealPlanTemplate | null = null;
  form: any = this._emptyForm();

  // Sélecteur de patient dans le formulaire de template (assignation directe)
  tplPatientQuery = '';
  tplPatientDropdownOpen = false;
  tplSelectedPatient: PatientRow | null = null;

  readonly jours = JOURS;
  readonly meals = MEALS;
  readonly objectifs = ['perte_poids', 'prise_masse', 'equilibre', 'maintien'];
  readonly mealLabels: Record<string, string> = {
    petit_dej: 'Petit-déjeuner', dej: 'Déjeuner', collation: 'Collation', diner: 'Dîner'
  };

  private readonly DAY_ORDER = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
  private readonly MEAL_ORDER = ['petit_dejeuner','dejeuner','collation','diner'];

  constructor(private admin: AdminService, private ui: UiService) {}

  ngOnInit() {
    document.body.classList.add('has-shell');
    this.admin.listPatients().subscribe({ next: (rows) => { this.patients = rows; }, error: () => {} });
    this.loadTemplates();
  }
  ngOnDestroy() { document.body.classList.remove('has-shell'); }

  setTab(t: 'patients' | 'templates') { this.tab = t; }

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

  // ── Templates ──────────────────────────────────────────────────

  private _emptyForm() {
    const contenu: any = {};
    for (const j of JOURS) { contenu[j] = {}; for (const m of MEALS) contenu[j][m] = ''; }
    return { nom: '', objectif: 'equilibre', description: '', kcal_total: 0, contenu };
  }

  get filteredTemplates(): MealPlanTemplate[] {
    const q = this.templateQuery.trim().toLowerCase();
    if (!q) return this.templates;
    return this.templates.filter(t =>
      `${t.nom} ${t.objectif ?? ''} ${t.description ?? ''}`.toLowerCase().includes(q)
    );
  }

  loadTemplates() {
    this.loading = true;
    this.admin.listTemplates().subscribe({
      next: (rows) => { this.templates = rows; this.loading = false; },
      error: (err) => { this.error = err.error?.error ?? 'Erreur'; this.loading = false; }
    });
  }

  openCreate() {
    this.editing = null;
    this.form = this._emptyForm();
    this.resetTplPatient();
    this.modalOpen = true;
  }

  openEdit(t: MealPlanTemplate) {
    this.editing = t;
    const contenu: any = this._emptyForm().contenu;
    for (const j of JOURS) for (const m of MEALS) contenu[j][m] = t.contenu?.[j]?.[m] || '';
    this.form = { nom: t.nom, objectif: t.objectif || 'equilibre', description: t.description || '', kcal_total: t.kcal_total || 0, contenu };
    this.resetTplPatient();
    this.modalOpen = true;
  }

  close() { this.modalOpen = false; }

  // ── Sélecteur de patient (modal template) ──────────────────────
  private resetTplPatient() {
    this.tplPatientQuery = '';
    this.tplSelectedPatient = null;
    this.tplPatientDropdownOpen = false;
  }

  get filteredTplPatients(): PatientRow[] {
    const q = this.tplPatientQuery.trim().toLowerCase();
    if (!q) return this.patients;
    return this.patients.filter(p => {
      const u = p.user;
      return `${u?.prenom ?? ''} ${u?.nom ?? ''} ${u?.email ?? ''} ${u?.telephone ?? ''}`.toLowerCase().includes(q);
    });
  }

  onTplPatientInput() {
    this.tplPatientDropdownOpen = true;
    if (this.tplSelectedPatient && this.tplPatientQuery !== this.patientLabel(this.tplSelectedPatient)) {
      this.tplSelectedPatient = null;
    }
  }

  selectTplPatient(p: PatientRow) {
    this.tplSelectedPatient = p;
    this.tplPatientQuery = this.patientLabel(p);
    this.tplPatientDropdownOpen = false;
  }

  clearTplSearch() {
    this.tplPatientQuery = '';
    this.tplSelectedPatient = null;
    this.tplPatientDropdownOpen = false;
  }

  closeTplDropdown() { setTimeout(() => { this.tplPatientDropdownOpen = false; }, 150); }

  save() {
    if (this.editing) {
      this.admin.updateTemplate(this.editing.id, this.form).subscribe({
        next: () => { this.close(); this.loadTemplates(); this.ui.success('Template mis à jour.'); },
        error: (err) => this.ui.error(err.error?.error ?? 'Erreur')
      });
      return;
    }

    const patient = this.tplSelectedPatient;
    this.admin.createTemplate(this.form).subscribe({
      next: (created) => {
        if (patient) {
          this.admin.assignPlan(patient.id_patient, { id_template: created.id, nom: this.form.nom }).subscribe({
            next: () => {
              this.close(); this.loadTemplates();
              this.ui.success(`Template créé et assigné à ${this.patientLabel(patient)}.`);
            },
            error: (err) => {
              this.close(); this.loadTemplates();
              this.ui.error(err.error?.error ?? 'Template créé, mais erreur lors de l’assignation au patient.');
            }
          });
        } else {
          this.close(); this.loadTemplates();
          this.ui.success('Template créé.');
        }
      },
      error: (err) => this.ui.error(err.error?.error ?? 'Erreur')
    });
  }

  remove(t: MealPlanTemplate) {
    this.ui.confirm({
      title: 'Supprimer le modèle',
      message: `Supprimer « ${t.nom} » ?`,
      confirmText: 'Supprimer',
      danger: true,
    }).then(ok => {
      if (!ok) return;
      this.admin.deleteTemplate(t.id).subscribe(() => this.loadTemplates());
    });
  }
}
