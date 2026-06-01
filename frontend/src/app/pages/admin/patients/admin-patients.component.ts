import { Component, HostBinding, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar/admin-sidebar.component';
import { TopbarComponent } from '../../../shared/topbar/topbar.component';
import { AdminService, PatientRow } from '../../../services/admin.service';
import { ageFromDdn } from '../../../utils/age';
import { UiService } from '../../../services/ui.service';

@Component({
  selector: 'app-admin-patients',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AdminSidebarComponent, TopbarComponent],
  templateUrl: './admin-patients.component.html',
  styleUrl: './admin-patients.component.css'
})
export class AdminPatientsComponent implements OnInit, OnDestroy {
  @HostBinding('class.admin-host') hostClass = true;

  patients: PatientRow[] = [];
  allPatients: PatientRow[] = [];
  statutFilter: 'active' | 'archived' = 'active';
  search = '';
  loading = true;
  error = '';

  // Formulaire « Ajouter un patient »
  showCreate = false;
  showPassword = false;
  creating = false;
  createError = '';
  form = {
    firstName: '', lastName: '', email: '', phone: '',
    password: '', confirm: '', sexe: '', objectif: '',
  };

  constructor(private admin: AdminService, private ui: UiService) {}

  ngOnInit() {
    document.body.classList.add('has-shell');
    this.load();
  }
  ngOnDestroy() {
    document.body.classList.remove('has-shell');
  }

  load() {
    this.loading = true;
    this.admin.listPatients(this.statutFilter).subscribe({
      next: (rows) => {
        this.allPatients = rows.sort((a, b) =>
          `${a.user?.prenom ?? ''} ${a.user?.nom ?? ''}`.localeCompare(
            `${b.user?.prenom ?? ''} ${b.user?.nom ?? ''}`, 'fr', { sensitivity: 'base' }
          )
        );
        this.applyFilter();
        this.loading = false;
      },
      error: (err) => { this.error = err.error?.error ?? 'Erreur'; this.loading = false; }
    });
  }

  onSearch() { this.applyFilter(); }

  setFilter(s: 'active' | 'archived') {
    if (this.statutFilter === s) return;
    this.statutFilter = s;
    this.load();
  }

  archive(p: PatientRow) {
    const name = `${p.user?.prenom ?? ''} ${p.user?.nom ?? ''}`.trim();
    this.ui.confirm({
      title: 'Archiver le patient',
      message: `Archiver « ${name} » ?\nSon historique est conservé et il pourra être restauré plus tard.`,
      confirmText: 'Archiver',
      danger: true,
    }).then(ok => {
      if (!ok) return;
      this.admin.archivePatient(p.id_patient).subscribe({
        next: () => { this.load(); this.ui.success('Patient archivé.'); },
        error: (err) => this.ui.error(err.error?.error ?? 'Erreur lors de l’archivage.')
      });
    });
  }

  restore(p: PatientRow) {
    this.admin.restorePatient(p.id_patient).subscribe({
      next: () => { this.load(); this.ui.success('Patient restauré.'); },
      error: (err) => this.ui.error(err.error?.error ?? 'Erreur lors de la restauration.')
    });
  }

  applyFilter() {
    const q = this.search.trim().toLowerCase();
    if (!q) { this.patients = this.allPatients; return; }
    this.patients = this.allPatients.filter(p => {
      const u = p.user;
      const hay = [u?.prenom, u?.nom, u?.email, u?.telephone]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }

  age(p: PatientRow): number | null {
    return ageFromDdn(p.user?.ddn);
  }

  openCreate() {
    this.createError = '';
    this.showPassword = false;
    this.form = {
      firstName: '', lastName: '', email: '', phone: '',
      password: '', confirm: '', sexe: '', objectif: '',
    };
    this.showCreate = true;
  }

  closeCreate() {
    if (this.creating) return;
    this.showCreate = false;
  }

  submitCreate() {
    this.createError = '';
    const f = this.form;
    if (!f.firstName || !f.lastName || !f.email || !f.phone || !f.password) {
      this.createError = 'Veuillez compléter tous les champs obligatoires.';
      return;
    }
    if (f.password.length < 8) {
      this.createError = 'Le mot de passe doit contenir au moins 8 caractères.';
      return;
    }
    if (f.password !== f.confirm) {
      this.createError = 'Les mots de passe ne correspondent pas.';
      return;
    }

    this.creating = true;
    this.admin.createPatient({
      prenom: f.firstName.trim(),
      nom: f.lastName.trim(),
      email: f.email.trim().toLowerCase(),
      telephone: f.phone.trim(),
      password: f.password,
      sexe: f.sexe || undefined,
      objectif: f.objectif.trim() || undefined,
    }).subscribe({
      next: () => {
        this.creating = false;
        this.showCreate = false;
        this.load();
      },
      error: (err) => {
        this.creating = false;
        this.createError = err.error?.error ?? 'Une erreur est survenue. Veuillez réessayer.';
      }
    });
  }
}
