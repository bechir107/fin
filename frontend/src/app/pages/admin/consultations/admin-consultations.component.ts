import { Component, HostBinding, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar/admin-sidebar.component';
import { TopbarComponent } from '../../../shared/topbar/topbar.component';
import { AdminService, ConsultationRow, RdvRow } from '../../../services/admin.service';
import { UiService } from '../../../services/ui.service';

interface PatientGroup {
  id_patient: number;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  consultations: ConsultationRow[];
}

@Component({
  selector: 'app-admin-consultations',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminSidebarComponent, TopbarComponent],
  templateUrl: './admin-consultations.component.html',
  styleUrl: './admin-consultations.component.css'
})
export class AdminConsultationsComponent implements OnInit, OnDestroy {
  @HostBinding('class.admin-host') hostClass = true;

  consultations: ConsultationRow[] = [];
  patientGroups: PatientGroup[] = [];
  expandedGroups = new Set<number>();
  search = '';

  rdvList: RdvRow[] = [];
  filterPatientId: number | null = null;

  modalOpen = false;
  editing: ConsultationRow | null = null;
  pendingFile: File | null = null;
  uploadingFile = false;
  form: any = {
    id_rendez_vous: '',
    date_consultation: '',
    poids: '',
    tension_arterielle: '',
    glycemie: '',
    diagnostic: '',
    remarque: '',
  };

  loading = true;
  error = '';

  constructor(private admin: AdminService, private route: ActivatedRoute, private ui: UiService) {}

  ngOnInit() {
    document.body.classList.add('has-shell');
    this.load();
  }
  ngOnDestroy() { document.body.classList.remove('has-shell'); }

  load() {
    this.loading = true;
    this.admin.listConsultations().subscribe({
      next: (rows) => {
        this.consultations = rows;
        this.buildGroups();
        this.loading = false;
        const idRdv = this.route.snapshot.queryParamMap.get('id_rdv');
        if (idRdv) this.openCreate(Number(idRdv));
      },
      error: (err) => { this.error = err.error?.error ?? 'Erreur'; this.loading = false; }
    });
  }

  buildGroups() {
    const map: Record<number, PatientGroup> = {};
    for (const c of this.consultations) {
      if (!c.patient) continue;
      const pid = c.patient.id_patient;
      if (!map[pid]) {
        map[pid] = { ...c.patient, consultations: [] };
        this.expandedGroups.add(pid);
      }
      map[pid].consultations.push(c);
    }
    this.patientGroups = Object.values(map).sort((a, b) =>
      `${a.prenom} ${a.nom}`.localeCompare(`${b.prenom} ${b.nom}`)
    );
  }

  isExpanded(pid: number): boolean { return this.expandedGroups.has(pid); }
  toggleGroup(pid: number) {
    if (this.expandedGroups.has(pid)) this.expandedGroups.delete(pid);
    else this.expandedGroups.add(pid);
  }

  get filteredGroups(): PatientGroup[] {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.patientGroups;
    return this.patientGroups.filter(g => {
      const hay = [g.prenom, g.nom, g.email, g.telephone]
        .filter(Boolean).join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  initials(g: { prenom: string; nom: string }): string {
    return `${g.prenom[0] ?? ''}${g.nom[0] ?? ''}`.toUpperCase();
  }

  get filteredRdvList(): RdvRow[] {
    if (!this.filterPatientId) return this.rdvList;
    return this.rdvList.filter(r => r.id_patient === this.filterPatientId);
  }

  private ensureRdvList() {
    if (this.rdvList.length === 0) {
      this.admin.listRdv({ statut: 'confirme' }).subscribe(rows => { this.rdvList = rows; });
    }
  }

  openCreate(idRdv?: number) {
    this.editing = null;
    this.filterPatientId = null;
    this.pendingFile = null;
    this.form = {
      id_rendez_vous: idRdv ?? '',
      date_consultation: new Date().toISOString().split('T')[0],
      poids: '', tension_arterielle: '', glycemie: '', diagnostic: '', remarque: '',
    };
    this.ensureRdvList();
    this.modalOpen = true;
  }

  openCreateForPatient(g: PatientGroup) {
    this.editing = null;
    this.filterPatientId = g.id_patient;
    this.pendingFile = null;
    this.form = {
      id_rendez_vous: '',
      date_consultation: new Date().toISOString().split('T')[0],
      poids: '', tension_arterielle: '', glycemie: '', diagnostic: '', remarque: '',
    };
    this.ensureRdvList();
    this.modalOpen = true;
  }

  openEdit(c: ConsultationRow) {
    this.editing = c;
    this.filterPatientId = null;
    this.pendingFile = null;
    this.form = { ...c };
    this.ensureRdvList();
    this.modalOpen = true;
  }

  close() { this.modalOpen = false; this.pendingFile = null; }

  onFileSelected(ev: Event) {
    const input = ev.target as HTMLInputElement;
    this.pendingFile = input.files?.[0] ?? null;
    input.value = '';
  }

  formatSize(bytes: number | null | undefined): string {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
    return `${(bytes / 1024 / 1024).toFixed(1)} Mo`;
  }

  downloadFichier(c: ConsultationRow) {
    this.admin.downloadConsultationFichierAdmin(c.id_consultation, c.fichier_nom!).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = c.fichier_nom!;
        document.body.appendChild(a); a.click();
        document.body.removeChild(a); URL.revokeObjectURL(url);
      },
      error: () => this.ui.error('Téléchargement impossible.')
    });
  }

  deleteFichier(c: ConsultationRow) {
    this.ui.confirm({
      title: 'Supprimer le fichier',
      message: `Supprimer « ${c.fichier_nom} » de cette consultation ?`,
      confirmText: 'Supprimer',
      danger: true,
    }).then(ok => {
      if (!ok) return;
      this.admin.deleteConsultationFichier(c.id_consultation).subscribe({
        next: () => { this.load(); if (this.modalOpen) this.form.fichier_nom = null; },
        error: (err) => this.ui.error(err.error?.error ?? 'Erreur')
      });
    });
  }

  save() {
    const body: any = { ...this.form };
    const handleAfterSave = (consultation: ConsultationRow) => {
      if (this.pendingFile) {
        this.uploadingFile = true;
        this.admin.uploadConsultationFichier(consultation.id_consultation, this.pendingFile).subscribe({
          next: () => { this.uploadingFile = false; this.pendingFile = null; this.close(); this.load(); },
          error: (err) => { this.uploadingFile = false; this.ui.error(err.error?.error ?? 'Erreur upload'); this.load(); }
        });
      } else {
        this.close();
        this.load();
      }
    };
    if (this.editing) {
      this.admin.updateConsultation(this.editing.id_consultation, body).subscribe({
        next: (c) => handleAfterSave(c),
        error: (err) => this.ui.error(err.error?.error ?? 'Erreur')
      });
    } else {
      this.admin.createConsultation(body).subscribe({
        next: (c) => handleAfterSave(c),
        error: (err) => this.ui.error(err.error?.error ?? 'Erreur')
      });
    }
  }
}
