import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { UiService } from '../../services/ui.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './register.component.html',
  styleUrl: '../login/auth.component.css'
})
export class RegisterComponent {
  firstName = '';
  lastName  = '';
  email     = '';
  phone     = '';
  password  = '';
  confirm   = '';
  accept    = false;
  loading   = false;
  error     = '';

  birthDay   = '';
  birthMonth = '';
  birthYear  = '';

  showPassword = false;
  showConfirm  = false;

  policyOpen: 'terms' | 'privacy' | null = null;
  openPolicy(kind: 'terms' | 'privacy') { this.policyOpen = kind; }
  closePolicy() { this.policyOpen = null; }

  countries = [
    { code: 'TN', name: 'Tunisie',     dial: '+216', min: 8,  max: 8,  placeholder: '22 451 308' },
    { code: 'FR', name: 'France',      dial: '+33',  min: 9,  max: 9,  placeholder: '6 12 34 56 78' },
    { code: 'DZ', name: 'Algérie',     dial: '+213', min: 9,  max: 9,  placeholder: '5 12 34 56 78' },
    { code: 'MA', name: 'Maroc',       dial: '+212', min: 9,  max: 9,  placeholder: '6 12 34 56 78' },
    { code: 'BE', name: 'Belgique',    dial: '+32',  min: 8,  max: 9,  placeholder: '470 12 34 56' },
    { code: 'CH', name: 'Suisse',      dial: '+41',  min: 9,  max: 9,  placeholder: '78 123 45 67' },
    { code: 'CA', name: 'Canada',      dial: '+1',   min: 10, max: 10, placeholder: '416 123 4567' },
    { code: 'US', name: 'États-Unis',  dial: '+1',   min: 10, max: 10, placeholder: '212 555 0123' },
    { code: 'GB', name: 'Royaume-Uni', dial: '+44',  min: 10, max: 10, placeholder: '7400 123456' },
    { code: 'DE', name: 'Allemagne',   dial: '+49',  min: 10, max: 11, placeholder: '1512 3456789' },
    { code: 'IT', name: 'Italie',      dial: '+39',  min: 9,  max: 10, placeholder: '312 345 6789' },
    { code: 'ES', name: 'Espagne',     dial: '+34',  min: 9,  max: 9,  placeholder: '612 34 56 78' },
  ];
  countryCode = 'TN';

  get selectedCountry() {
    return this.countries.find(c => c.code === this.countryCode) ?? this.countries[0];
  }
  get phonePlaceholder() {
    return this.selectedCountry.placeholder;
  }

  days   = Array.from({ length: 31 }, (_, i) => i + 1);
  months = [
    { value: 1,  label: 'Janvier' },
    { value: 2,  label: 'Février' },
    { value: 3,  label: 'Mars' },
    { value: 4,  label: 'Avril' },
    { value: 5,  label: 'Mai' },
    { value: 6,  label: 'Juin' },
    { value: 7,  label: 'Juillet' },
    { value: 8,  label: 'Août' },
    { value: 9,  label: 'Septembre' },
    { value: 10, label: 'Octobre' },
    { value: 11, label: 'Novembre' },
    { value: 12, label: 'Décembre' },
  ];
  years = (() => {
    const current = new Date().getFullYear();
    const list: number[] = [];
    for (let y = current; y >= current - 100; y--) list.push(y);
    return list;
  })();

  constructor(private router: Router, private auth: AuthService, private ui: UiService) {}

  togglePassword() { this.showPassword = !this.showPassword; }
  toggleConfirm()  { this.showConfirm  = !this.showConfirm; }

  get pwdChecks() {
    const p = this.password || '';
    return {
      length:    p.length >= 8,
      uppercase: /[A-Z]/.test(p),
      lowercase: /[a-z]/.test(p),
      digit:     /\d/.test(p),
      special:   /[^A-Za-z0-9]/.test(p),
    };
  }

  get pwdScore(): number {
    const c = this.pwdChecks;
    return [c.length, c.uppercase, c.lowercase, c.digit, c.special].filter(Boolean).length;
  }

  get pwdStrength(): { label: string; cls: string; level: number } {
    const score = this.pwdScore;
    if (!this.password) return { label: '', cls: '', level: 0 };
    if (score <= 2) return { label: 'Faible',  cls: 'weak',   level: 1 };
    if (score === 3) return { label: 'Moyen',  cls: 'medium', level: 2 };
    if (score === 4) return { label: 'Bon',    cls: 'good',   level: 3 };
    return { label: 'Fort',    cls: 'strong', level: 4 };
  }

  get pwdValid(): boolean {
    const c = this.pwdChecks;
    const classes = [c.uppercase, c.lowercase, c.digit, c.special].filter(Boolean).length;
    return c.length && classes >= 3;
  }

  private buildPhone(): string | null {
    const digits = (this.phone || '').replace(/\D/g, '');
    const c = this.selectedCountry;
    if (digits.length < c.min || digits.length > c.max) return null;
    return `${c.dial}${digits}`;
  }

  private buildBirthDate(): string | null {
    if (!this.birthDay || !this.birthMonth || !this.birthYear) return null;
    const d = Number(this.birthDay);
    const m = Number(this.birthMonth);
    const y = Number(this.birthYear);
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
    const mm = String(m).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    return `${y}-${mm}-${dd}`;
  }

  submit() {
    this.error = '';
    if (!this.firstName || !this.lastName || !this.email || !this.phone || !this.password) {
      this.error = 'Veuillez compléter tous les champs obligatoires.';
      return;
    }
    if (!this.birthDay || !this.birthMonth || !this.birthYear) {
      this.error = 'Veuillez renseigner votre date de naissance.';
      return;
    }
    const ddn = this.buildBirthDate();
    if (!ddn) {
      this.error = 'Date de naissance invalide.';
      return;
    }
    const telephone = this.buildPhone();
    if (!telephone) {
      const c = this.selectedCountry;
      const expected = c.min === c.max ? `${c.min} chiffres` : `${c.min} à ${c.max} chiffres`;
      this.error = `Numéro invalide pour ${c.name} (${c.dial}). Attendu : ${expected}.`;
      return;
    }
    if (!this.pwdValid) {
      this.error = 'Mot de passe trop faible : minimum 8 caractères avec au moins 3 types parmi majuscule, minuscule, chiffre et caractère spécial.';
      return;
    }
    if (this.password !== this.confirm) {
      this.error = 'Les mots de passe ne correspondent pas.';
      return;
    }
    if (!this.accept) {
      this.error = "Vous devez accepter les conditions d'utilisation.";
      return;
    }

    this.loading = true;
    this.auth.register({
      prenom: this.firstName.trim(),
      nom: this.lastName.trim(),
      email: this.email.trim().toLowerCase(),
      telephone,
      password: this.password,
      ddn,
    }).subscribe({
      next: () => {
        this.loading = false;
        // Drapeau consommé une seule fois par le dashboard (message de bienvenue
        // affiché après l'inscription, jamais à une simple connexion).
        sessionStorage.setItem('nutrinet_welcome', this.firstName.trim());
        this.router.navigate(['/complete-profile']);
      },
      error: (err) => {
        this.loading = false;
        this.error = err.error?.error ?? 'Une erreur est survenue. Veuillez réessayer.';
      }
    });
  }

  loginWithGoogle() {
    this.error = '';
    this.loading = true;
    this.auth.loginWithGooglePopup().subscribe({
      next: (user) => {
        this.loading = false;
        let dest = '/dashboard';
        if (user.role === 'nutritionniste') {
          dest = '/admin';
        } else if (user.profile_complete === false) {
          dest = '/complete-profile';
        }
        this.router.navigate([dest]);
      },
      error: (err) => {
        this.loading = false;
        if (err?.message === 'popup_closed') return; // l'utilisateur a fermé le popup
        this.error = 'La connexion avec Google a échoué. Veuillez réessayer.';
      }
    });
  }
}
