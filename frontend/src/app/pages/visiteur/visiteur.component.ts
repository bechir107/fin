import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-visiteur',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './visiteur.component.html',
  styleUrl: './visiteur.component.css'
})
export class VisiteurComponent {
  activeCalc: 'imc' | 'calories' = 'imc';

  // IMC
  imcTaille: number | null = null;
  imcPoids:  number | null = null;

  get imc(): number | null {
    if (!this.imcTaille || !this.imcPoids || this.imcTaille <= 0) return null;
    const t = this.imcTaille / 100;
    return Math.round((this.imcPoids / (t * t)) * 10) / 10;
  }

  get imcCategorie(): { label: string; cls: string } {
    const v = this.imc;
    if (v == null) return { label: '—', cls: '' };
    if (v < 18.5) return { label: 'Insuffisance pondérale', cls: 'info' };
    if (v < 25)   return { label: 'Corpulence normale',     cls: 'ok' };
    if (v < 30)   return { label: 'Surpoids',               cls: 'warn' };
    return { label: 'Obésité', cls: 'danger' };
  }

  // Calories
  calSexe: 'M' | 'F' = 'F';
  calAge:    number | null = null;
  calTaille: number | null = null;
  calPoids:  number | null = null;
  calActivite: 'sedentaire' | 'leger' | 'modere' | 'intense' | 'tres_intense' = 'modere';

  readonly activites = [
    { value: 'sedentaire',   label: 'Sédentaire',   desc: 'peu ou pas d\'exercice',             factor: 1.2   },
    { value: 'leger',        label: 'Léger',        desc: '1 à 3 jours / semaine',              factor: 1.375 },
    { value: 'modere',       label: 'Modéré',       desc: '3 à 5 jours / semaine',              factor: 1.55  },
    { value: 'intense',      label: 'Intense',      desc: '6 à 7 jours / semaine',              factor: 1.725 },
    { value: 'tres_intense', label: 'Très intense', desc: 'sport quotidien + travail physique', factor: 1.9   },
  ];

  get calories(): number | null {
    if (!this.calAge || !this.calTaille || !this.calPoids) return null;
    const base = 10 * this.calPoids + 6.25 * this.calTaille - 5 * this.calAge;
    const bmr = this.calSexe === 'M' ? base + 5 : base - 161;
    const a = this.activites.find(x => x.value === this.calActivite);
    return a ? Math.round(bmr * a.factor) : null;
  }
}
