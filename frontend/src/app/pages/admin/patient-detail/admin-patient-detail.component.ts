import {
  AfterViewInit, Component, ElementRef, HostBinding, NgZone, OnDestroy, OnInit, ViewChild
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  Chart, ChartArea, Filler, LineController, LineElement, LinearScale, CategoryScale,
  PointElement, Scale, Tooltip, Legend
} from 'chart.js';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar/admin-sidebar.component';
import { TopbarComponent } from '../../../shared/topbar/topbar.component';
import {
  AdminService,
  PatientRow,
  ConsultationRow,
  PatientMealPlan,
  MealPlanTemplate
} from '../../../services/admin.service';
import { ageFromDdn } from '../../../utils/age';
import { UiService } from '../../../services/ui.service';

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend, Filler);

interface Zone { from: number; to: number; color: string; }

@Component({
  selector: 'app-admin-patient-detail',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AdminSidebarComponent, TopbarComponent],
  templateUrl: './admin-patient-detail.component.html',
  styleUrl: './admin-patient-detail.component.css'
})
export class AdminPatientDetailComponent implements OnInit, OnDestroy, AfterViewInit {
  @HostBinding('class.admin-host') hostClass = true;

  id!: number;
  patient: PatientRow | null = null;
  consultations: ConsultationRow[] = [];
  plans: PatientMealPlan[] = [];
  templates: MealPlanTemplate[] = [];

  @ViewChild('poidsCanvas')    poidsRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('imcCanvas')      imcRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('glycemieCanvas') glycemieRef?: ElementRef<HTMLCanvasElement>;
  @ViewChild('tensionCanvas')  tensionRef?: ElementRef<HTMLCanvasElement>;

  private charts: Chart[] = [];
  private viewReady = false;

  assignModalOpen = false;
  newPlan = { id_template: '', nom: '', date_debut: '', date_fin: '', notes: '' };

  aiModalOpen = false;
  aiForm = { cuisine: '', notes: '' };
  aiGenerating = false;
  aiError = '';

  readonly cuisines = [
    'Mediterranean', 'Indian', 'Asian', 'American',
    'Middle Eastern', 'African', 'European', 'Latin American',
  ];

  loading = true;
  error = '';

  editModalOpen = false;
  editSaving = false;
  editError = '';
  editForm: {
    sexe: string; adresse: string; taille: number | null;
    poids_initial: number | null; objectif: string;
    allergie: string; maladie_chronique: string;
  } = { sexe: '', adresse: '', taille: null, poids_initial: null, objectif: '', allergie: '', maladie_chronique: '' };

  readonly objectifs = [
    { value: 'perte_de_poids', label: 'Perte de poids' },
    { value: 'prise_de_masse', label: 'Prise de masse' },
    { value: 'maintien',       label: 'Maintien du poids' },
    { value: 'equilibre',      label: 'Alimentation saine' },
    { value: 'sport',          label: 'Nutrition sportive' },
    { value: 'medical',        label: 'Objectif médical' },
  ];

  constructor(
    private admin: AdminService,
    private route: ActivatedRoute,
    private ui: UiService,
    private zone: NgZone
  ) {}

  ngOnInit() {
    document.body.classList.add('has-shell');
    this.id = Number(this.route.snapshot.paramMap.get('id'));
    this.load();
  }
  ngAfterViewInit() {
    this.viewReady = true;
    if (this.consultations.length) this.scheduleBuildCharts();
  }
  ngOnDestroy() {
    document.body.classList.remove('has-shell');
    this.charts.forEach(c => c.destroy());
  }

  get age(): number | null {
    return ageFromDdn(this.patient?.user?.ddn);
  }

  load() {
    this.loading = true;
    this.admin.getPatient(this.id).subscribe({
      next: (p) => { this.patient = p; this.loading = false; },
      error: (err) => { this.error = err.error?.error ?? 'Erreur'; this.loading = false; }
    });
    this.admin.listConsultations(this.id).subscribe(rows => {
      this.consultations = (rows ?? []).slice().sort((a, b) =>
        (a.date_consultation ?? '').localeCompare(b.date_consultation ?? '')
      );
      if (this.viewReady) this.scheduleBuildCharts();
    });
    this.admin.listPatientPlans(this.id).subscribe(rows => this.plans = rows);
    this.admin.listTemplates().subscribe(rows => this.templates = rows);
  }

  openEdit() {
    if (!this.patient) return;
    this.editForm = {
      sexe: this.patient.sexe ?? '',
      adresse: this.patient.adresse ?? '',
      taille: this.patient.taille ?? null,
      poids_initial: this.patient.poids_initial ?? null,
      objectif: this.patient.objectif ?? '',
      allergie: this.patient.allergie ?? '',
      maladie_chronique: this.patient.maladie_chronique ?? '',
    };
    this.editError = '';
    this.editModalOpen = true;
  }
  closeEdit() { if (!this.editSaving) this.editModalOpen = false; }
  saveEdit() {
    this.editError = '';
    this.editSaving = true;
    const body = {
      sexe: this.editForm.sexe || null,
      adresse: this.editForm.adresse || null,
      taille: this.editForm.taille != null && (this.editForm.taille as any) !== '' ? Number(this.editForm.taille) : null,
      poids_initial: this.editForm.poids_initial != null && (this.editForm.poids_initial as any) !== '' ? Number(this.editForm.poids_initial) : null,
      objectif: this.editForm.objectif || null,
      allergie: this.editForm.allergie || null,
      maladie_chronique: this.editForm.maladie_chronique || null,
    };
    this.admin.updatePatient(this.id, body as any).subscribe({
      next: () => { this.editSaving = false; this.editModalOpen = false; this.load(); },
      error: (err) => { this.editSaving = false; this.editError = err.error?.error ?? 'Erreur lors de la mise à jour.'; }
    });
  }

  openAssign() { this.assignModalOpen = true; this.newPlan = { id_template: '', nom: '', date_debut: '', date_fin: '', notes: '' }; }
  closeAssign() { this.assignModalOpen = false; }
  assign() {
    const body: any = {
      id_template: this.newPlan.id_template ? Number(this.newPlan.id_template) : null,
      nom: this.newPlan.nom || undefined,
      date_debut: this.newPlan.date_debut || undefined,
      date_fin: this.newPlan.date_fin || undefined,
      notes: this.newPlan.notes || undefined,
    };
    this.admin.assignPlan(this.id, body).subscribe({
      next: () => { this.closeAssign(); this.load(); },
      error: (err) => this.ui.error(err.error?.error ?? 'Erreur')
    });
  }

  deletePlan(p: PatientMealPlan) {
    this.ui.confirm({
      title: 'Supprimer le plan',
      message: `Supprimer le plan « ${p.nom} » ?`,
      confirmText: 'Supprimer',
      danger: true,
    }).then(ok => {
      if (!ok) return;
      this.admin.deletePatientPlan(p.id).subscribe(() => this.load());
    });
  }

  openAi()  { this.aiModalOpen = true; this.aiForm = { cuisine: '', notes: '' }; this.aiError = ''; }
  closeAi() { if (!this.aiGenerating) this.aiModalOpen = false; }

  generateAi() {
    if (!this.aiForm.cuisine) { this.aiError = 'Choisissez une cuisine.'; return; }
    this.aiGenerating = true;
    this.aiError = '';
    this.admin.generateAiPlan(this.id, this.aiForm.cuisine, this.aiForm.notes).subscribe({
      next: () => { this.aiGenerating = false; this.closeAi(); this.load(); },
      error: (err: any) => {
        this.aiGenerating = false;
        this.aiError = err.error?.error ?? 'Erreur lors de la génération.';
      },
    });
  }

  private readonly DAY_ORDER = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
  private readonly MEAL_ORDER = ['petit_dejeuner','dejeuner','collation','diner'];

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

  // ── Stats charts (mêmes que la page suivi patient) ────────────

  private scheduleBuildCharts() {
    requestAnimationFrame(() => requestAnimationFrame(() => this.buildCharts()));
  }

  private buildCharts() {
    this.charts.forEach(c => c.destroy());
    this.charts = [];
    if (!this.consultations.length) return;
    if (!this.poidsRef?.nativeElement) return;

    this.zone.runOutsideAngular(() => {
      const labels = this.consultations.map(c => {
        const d = c.date_consultation ?? '';
        const parts = d.split('-');
        return parts.length === 3 ? `${parts[2]}/${parts[1]}` : d;
      });

      const brand  = '#4f46e5';
      const ok     = '#10b981';
      const warn   = '#f59e0b';
      const danger = '#ef4444';

      const ds = (color: string, label: string, data: (number | null)[]) => ({
        label,
        data,
        borderColor: color,
        backgroundColor: (ctx: { chart: Chart }) => {
          const c = ctx.chart.ctx;
          const g = c.createLinearGradient(0, 0, 0, 200);
          g.addColorStop(0, color + '40');
          g.addColorStop(1, color + '00');
          return g;
        },
        borderWidth: 2,
        pointRadius: 4,
        pointBackgroundColor: color,
        pointBorderColor: '#fff',
        pointBorderWidth: 1.5,
        pointHoverRadius: 6,
        tension: 0.35,
        fill: true,
      });

      const opts = (unit: string, yMin?: number, yMax?: number): any => ({
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#1e293b',
            padding: 10,
            callbacks: { label: (ctx: any) => ` ${ctx.dataset.label}: ${ctx.parsed.y}${unit ? ' ' + unit : ''}` }
          }
        },
        scales: {
          x: { grid: { color: '#f1f5f9' }, ticks: { font: { family: 'JetBrains Mono', size: 11 }, color: '#94a3b8' } },
          y: {
            suggestedMin: yMin, suggestedMax: yMax,
            grid: { color: '#f1f5f9' },
            ticks: { font: { family: 'JetBrains Mono', size: 11 }, color: '#94a3b8' }
          }
        }
      });

      if (this.poidsRef?.nativeElement) {
        this.charts.push(new Chart(this.poidsRef.nativeElement, {
          type: 'line',
          data: { labels, datasets: [ds(brand, 'Poids (kg)', this.consultations.map(c => c.poids))] },
          options: opts('kg')
        }));
      }

      if (this.imcRef?.nativeElement) {
        this.charts.push(new Chart(this.imcRef.nativeElement, {
          type: 'line',
          data: { labels, datasets: [ds(warn, 'IMC', this.consultations.map(c => c.imc))] },
          options: opts('', 18, 35),
          plugins: [this.zonesPlugin('imcZones', [
            { from: 0,    to: 18.5, color: '#06b6d418' },
            { from: 18.5, to: 25,   color: '#10b98120' },
            { from: 25,   to: 30,   color: '#f59e0b1f' },
            { from: 30,   to: 100,  color: '#ef44441c' },
          ])]
        }));
      }

      if (this.glycemieRef?.nativeElement) {
        this.charts.push(new Chart(this.glycemieRef.nativeElement, {
          type: 'line',
          data: { labels, datasets: [ds(ok, 'Glycémie (g/L)', this.consultations.map(c => c.glycemie))] },
          options: opts('g/L', 0.7, 1.6),
          plugins: [this.zonesPlugin('glyZones', [
            { from: 0,    to: 1.10, color: '#10b98120' },
            { from: 1.10, to: 1.26, color: '#f59e0b1f' },
            { from: 1.26, to: 5,    color: '#ef44441c' },
          ])]
        }));
      }

      if (this.tensionRef?.nativeElement) {
        this.charts.push(new Chart(this.tensionRef.nativeElement, {
          type: 'line',
          data: {
            labels,
            datasets: [
              ds(danger, 'Systolique',  this.consultations.map(c => c.tension_systolique)),
              ds(brand,  'Diastolique', this.consultations.map(c => c.tension_diastolique)),
            ]
          },
          options: {
            ...opts('cmHg'),
            plugins: {
              legend: { display: true, position: 'bottom', labels: { boxWidth: 12, font: { size: 12 }, color: '#64748b' } },
              tooltip: {
                backgroundColor: '#1e293b', padding: 10,
                callbacks: { label: (ctx: any) => ` ${ctx.dataset.label}: ${ctx.parsed.y} cmHg` }
              }
            }
          }
        }));
      }
    });
  }

  private zonesPlugin(id: string, zones: Zone[]) {
    return {
      id,
      beforeDatasetsDraw(chart: Chart) {
        const ctx = chart.ctx;
        const area = chart.chartArea as ChartArea;
        const y = chart.scales['y'] as Scale;
        if (!y || !area) return;
        ctx.save();
        for (const z of zones) {
          let top = y.getPixelForValue(z.to);
          let bot = y.getPixelForValue(z.from);
          top = Math.min(Math.max(top, area.top), area.bottom);
          bot = Math.min(Math.max(bot, area.top), area.bottom);
          if (bot <= top) continue;
          ctx.fillStyle = z.color;
          ctx.fillRect(area.left, top, area.right - area.left, bot - top);
        }
        ctx.restore();
      }
    };
  }
}
