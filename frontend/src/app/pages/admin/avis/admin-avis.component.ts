import { Component, HostBinding, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminSidebarComponent } from '../../../shared/admin-sidebar/admin-sidebar.component';
import { TopbarComponent } from '../../../shared/topbar/topbar.component';
import { AvisService, Avis } from '../../../services/avis.service';
import { UiService } from '../../../services/ui.service';

@Component({
  selector: 'app-admin-avis',
  standalone: true,
  imports: [CommonModule, AdminSidebarComponent, TopbarComponent],
  templateUrl: './admin-avis.component.html',
  styleUrl: './admin-avis.component.css'
})
export class AdminAvisComponent implements OnInit, OnDestroy {
  @HostBinding('class.admin-host') hostClass = true;

  readonly stars = [1, 2, 3, 4, 5];
  avis: Avis[] = [];
  loading = true;
  error = '';

  constructor(private avisSvc: AvisService, private ui: UiService) {}

  ngOnInit() {
    document.body.classList.add('has-shell');
    this.load();
  }
  ngOnDestroy() {
    document.body.classList.remove('has-shell');
  }

  load() {
    this.loading = true;
    this.avisSvc.listAll().subscribe({
      next: (rows) => { this.avis = rows; this.loading = false; },
      error: (err) => { this.error = err.error?.error ?? 'Erreur'; this.loading = false; }
    });
  }

  get displayedCount(): number {
    return this.avis.filter(a => a.affiche).length;
  }

  get average(): number {
    if (this.avis.length === 0) return 0;
    return Math.round((this.avis.reduce((s, a) => s + a.note, 0) / this.avis.length) * 10) / 10;
  }

  patientName(a: Avis): string {
    return `${a.patient?.prenom ?? ''} ${a.patient?.nom ?? ''}`.trim() || 'Patient';
  }

  toggle(a: Avis) {
    const publishing = !a.affiche;
    this.ui.confirm({
      title: publishing ? 'Afficher l’avis' : 'Retirer l’avis',
      message: publishing
        ? `Afficher l’avis de ${this.patientName(a)} sur la page d’accueil ?`
        : `Retirer l’avis de ${this.patientName(a)} du site ?`,
      confirmText: publishing ? 'Afficher' : 'Retirer',
      danger: !publishing,
    }).then(ok => {
      if (!ok) return;
      this.avisSvc.setDisplay(a.id_avis, publishing).subscribe({
        next: (updated) => { a.affiche = updated.affiche; },
        error: (err) => this.ui.error(err.error?.error ?? 'Erreur')
      });
    });
  }
}
