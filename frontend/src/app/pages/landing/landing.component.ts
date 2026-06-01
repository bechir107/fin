import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AvisService, Avis } from '../../services/avis.service';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.css'
})
export class LandingComponent implements OnInit {
  avis: Avis[] = [];

  constructor(private avisSvc: AvisService) {}

  ngOnInit() {
    this.avisSvc.listPublic().subscribe({
      next: (rows) => this.avis = rows,
      error: () => { /* page publique : on garde les témoignages par défaut */ }
    });
  }

  get totalAvis(): number {
    return this.avis.length;
  }

  get avgRating(): string {
    if (!this.avis.length) return '—';
    const sum = this.avis.reduce((s, a) => s + (a.note || 0), 0);
    return (sum / this.avis.length).toFixed(1).replace('.', ',');
  }

  stars(n: number): string {
    return '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n));
  }

  authorName(a: Avis): string {
    const p = a.patient;
    const nom = p?.nom ? `${p.nom[0].toUpperCase()}.` : '';
    return `${p?.prenom ?? ''} ${nom}`.trim() || 'Patient';
  }

  authorInitials(a: Avis): string {
    const p = a.patient;
    return `${p?.prenom?.[0] ?? ''}${p?.nom?.[0] ?? ''}`.toUpperCase() || 'P';
  }
}
