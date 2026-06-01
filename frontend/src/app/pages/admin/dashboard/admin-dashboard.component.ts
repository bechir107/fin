import { AfterViewInit, Component, ElementRef, HostBinding, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar/admin-sidebar.component';
import { TopbarComponent } from '../../../shared/topbar/topbar.component';
import { AdminService, AdminStats, PatientRow, RdvRow } from '../../../services/admin.service';
import { UiService } from '../../../services/ui.service';

Chart.register(...registerables);

interface DayBar {
  label: string;
  date: string;
  confirme: number;
  en_attente: number;
  annule: number;
  total: number;
  isToday: boolean;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, AdminSidebarComponent, TopbarComponent],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.css'
})
export class AdminDashboardComponent implements OnInit, OnDestroy, AfterViewInit {
  @HostBinding('class.admin-host') hostClass = true;

  loading = true;
  error = '';
  stats: AdminStats | null = null;
  todayRdv: RdvRow[] = [];
  upcomingRdv: RdvRow[] = [];
  nutritionnisteName = 'Dr. Sarra Benali';

  weekBars: DayBar[] = [];
  maxDayTotal = 1;
  statusDist = { confirme: 0, en_attente: 0, annule: 0, total: 0 };

  patients: PatientRow[] = [];
  patientsLoaded = false;
  totalPatients = 0;

  @ViewChild('sexChart')        sexCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('objectifChart')   objectifCanvas?: ElementRef<HTMLCanvasElement>;
  @ViewChild('ageChart')        ageCanvas?: ElementRef<HTMLCanvasElement>;

  private chartSex?: Chart;
  private chartObjectif?: Chart;
  private chartAge?: Chart;
  private viewReady = false;

  constructor(private admin: AdminService, private ui: UiService) {}

  ngOnInit() {
    document.body.classList.add('has-shell');
    this.load();
  }

  ngAfterViewInit() {
    this.viewReady = true;
    if (this.patientsLoaded) this.scheduleChartRender();
  }

  ngOnDestroy() {
    document.body.classList.remove('has-shell');
    this.chartSex?.destroy();
    this.chartObjectif?.destroy();
    this.chartAge?.destroy();
  }

  load() {
    this.loading = true;
    this.admin.getStats().subscribe({
      next: (s) => this.stats = s,
      error: (err) => this.error = err.error?.error ?? 'Erreur de chargement'
    });

    this.admin.listRdv({}).subscribe({
      next: (rows) => {
        const todayIso = this.iso(new Date());
        this.todayRdv = rows
          .filter(r => r.date_rendez_vous === todayIso)
          .sort((a, b) => (a.heure ?? '').localeCompare(b.heure ?? ''));
        this.upcomingRdv = rows
          .filter(r => r.statut === 'en_attente')
          .sort((a, b) => (a.date_rendez_vous + a.heure).localeCompare(b.date_rendez_vous + b.heure))
          .slice(0, 5);
        this.buildWeek(rows);
        this.buildStatusDist(rows);
        this.loading = false;
      },
      error: () => this.loading = false
    });

    this.admin.listPatients('active').subscribe({
      next: (rows) => {
        this.patients = rows;
        this.totalPatients = rows.length;
        this.patientsLoaded = true;
        this.scheduleChartRender();
      },
      error: () => { this.patientsLoaded = true; }
    });
  }

  private scheduleChartRender() {
    // Attend deux frames pour que Angular ait appliqué *ngIf et que le canvas ait des dimensions.
    requestAnimationFrame(() => requestAnimationFrame(() => this.renderPatientCharts()));
  }

  // ── Patient demographics charts ────────────────────────────────

  private ageFromDdn(ddn: string | null | undefined): number | null {
    if (!ddn) return null;
    const birth = new Date(ddn);
    if (isNaN(birth.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age >= 0 && age < 130 ? age : null;
  }

  private buildSexData() {
    let h = 0, f = 0, n = 0;
    for (const p of this.patients) {
      const s = (p.sexe || '').toUpperCase();
      if (s === 'M' || s === 'H' || s.startsWith('HOM')) h++;
      else if (s === 'F' || s.startsWith('FEM')) f++;
      else n++;
    }
    return { labels: ['Hommes', 'Femmes', 'Non renseigné'], data: [h, f, n] };
  }

  private buildObjectifData() {
    const buckets = {
      perte: 0, prise: 0, maintien: 0, equilibre: 0, sport: 0, medical: 0, nd: 0,
    };
    for (const p of this.patients) {
      const o = (p.objectif || '').toLowerCase().trim();
      if (!o)                              buckets.nd++;
      else if (o.includes('perte'))        buckets.perte++;
      else if (o.includes('prise'))        buckets.prise++;
      else if (o === 'maintien')           buckets.maintien++;
      else if (o === 'equilibre')          buckets.equilibre++;
      else if (o === 'sport')              buckets.sport++;
      else if (o === 'medical')            buckets.medical++;
      else                                 buckets.nd++;
    }
    return {
      labels: ['Perte de poids', 'Prise de masse', 'Maintien', 'Alimentation saine', 'Sport', 'Médical', 'Non défini'],
      data:   [buckets.perte, buckets.prise, buckets.maintien, buckets.equilibre, buckets.sport, buckets.medical, buckets.nd],
    };
  }

  private buildAgeData() {
    const buckets = { '<18': 0, '18-29': 0, '30-44': 0, '45-59': 0, '60+': 0, 'NR': 0 };
    for (const p of this.patients) {
      const age = this.ageFromDdn(p.user?.ddn);
      if (age === null)        buckets['NR']++;
      else if (age < 18)       buckets['<18']++;
      else if (age < 30)       buckets['18-29']++;
      else if (age < 45)       buckets['30-44']++;
      else if (age < 60)       buckets['45-59']++;
      else                     buckets['60+']++;
    }
    return {
      labels: ['<18', '18-29', '30-44', '45-59', '60+', 'NR'],
      data:   [buckets['<18'], buckets['18-29'], buckets['30-44'], buckets['45-59'], buckets['60+'], buckets['NR']],
    };
  }

  private renderPatientCharts() {
    if (this.totalPatients === 0) return;
    try {
      // Sexe — doughnut (palette du design system)
      if (this.sexCanvas?.nativeElement) {
        const { labels, data } = this.buildSexData();
        this.chartSex?.destroy();
        this.chartSex = new Chart(this.sexCanvas.nativeElement, {
          type: 'doughnut',
          data: {
            labels,
            datasets: [{
              data,
              backgroundColor: ['#4f46e5', '#06b6d4', '#cbd5e1'],
              borderWidth: 2,
              borderColor: '#fff',
            }],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            plugins: {
              legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 12 } } },
              tooltip: { callbacks: { label: (c) => `${c.label} : ${c.parsed} patient(s)` } },
            },
          },
        });
      }

      // Objectif — bar horizontal
      if (this.objectifCanvas?.nativeElement) {
        const { labels, data } = this.buildObjectifData();
        this.chartObjectif?.destroy();
        this.chartObjectif = new Chart(this.objectifCanvas.nativeElement, {
          type: 'bar',
          data: {
            labels,
            datasets: [{
              label: 'Patients',
              data,
              backgroundColor: ['#10b981', '#f59e0b', '#4338ca', '#06b6d4', '#4f46e5', '#ef4444', '#cbd5e1'],
              borderRadius: 6,
              borderSkipped: false,
            }],
          },
          options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { beginAtZero: true, ticks: { stepSize: 1, precision: 0 }, grid: { color: '#f1f5f9' } },
              y: { grid: { display: false } },
            },
          },
        });
      }

      // Âge — bar vertical
      if (this.ageCanvas?.nativeElement) {
        const { labels, data } = this.buildAgeData();
        this.chartAge?.destroy();
        this.chartAge = new Chart(this.ageCanvas.nativeElement, {
          type: 'bar',
          data: {
            labels,
            datasets: [{
              label: 'Patients',
              data,
              backgroundColor: '#4f46e5',
              borderRadius: 6,
              borderSkipped: false,
            }],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
              x: { grid: { display: false } },
              y: { beginAtZero: true, ticks: { stepSize: 1, precision: 0 }, grid: { color: '#f1f5f9' } },
            },
          },
        });
      }
    } catch (e) {
      console.error('[admin-dashboard] Chart render failed:', e);
    }
  }

  private iso(d: Date): string {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private buildWeek(rows: RdvRow[]) {
    const labels = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
    const now = new Date();
    const offset = (now.getDay() + 6) % 7; // Monday = 0
    const monday = new Date(now);
    monday.setDate(now.getDate() - offset);
    const todayIso = this.iso(now);

    this.weekBars = labels.map((label, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const date = this.iso(d);
      const dayRows = rows.filter(r => r.date_rendez_vous === date);
      return {
        label,
        date,
        confirme: dayRows.filter(r => r.statut === 'confirme').length,
        en_attente: dayRows.filter(r => r.statut === 'en_attente').length,
        annule: dayRows.filter(r => r.statut === 'annule').length,
        total: dayRows.length,
        isToday: date === todayIso,
      };
    });
    this.maxDayTotal = Math.max(1, ...this.weekBars.map(b => b.total));
  }

  private buildStatusDist(rows: RdvRow[]) {
    this.statusDist = {
      confirme: rows.filter(r => r.statut === 'confirme').length,
      en_attente: rows.filter(r => r.statut === 'en_attente').length,
      annule: rows.filter(r => r.statut === 'annule').length,
      total: rows.length,
    };
  }

  barHeight(b: DayBar): number {
    return b.total ? Math.round((b.total / this.maxDayTotal) * 150) : 0;
  }

  pct(n: number): number {
    return this.statusDist.total ? (n / this.statusDist.total) * 100 : 0;
  }

  confirm(rdv: RdvRow) {
    this.admin.updateRdvStatus(rdv.id_rendez_vous, 'confirme').subscribe(() => this.load());
  }
  cancel(rdv: RdvRow) {
    this.ui.confirm({
      title: 'Annuler le rendez-vous',
      message: 'Annuler ce rendez-vous ?',
      confirmText: 'Annuler le RDV',
      cancelText: 'Retour',
      danger: true,
    }).then(ok => {
      if (!ok) return;
      this.admin.updateRdvStatus(rdv.id_rendez_vous, 'annule').subscribe(() => this.load());
    });
  }
}
