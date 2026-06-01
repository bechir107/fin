import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-complete-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './complete-profile.component.html',
  styleUrls: ['../login/auth.component.css', './complete-profile.component.css']
})
export class CompleteProfileComponent implements OnInit {
  sexe     = '';
  objectif = '';

  allergiesOptions = ['Gluten', 'Lactose', 'Arachides', 'Fruits à coque'];
  selectedAllergies: string[] = [];
  customAllergie = '';

  maladiesOptions = ['Diabète', 'Hypertension', 'Cholestérol', 'Asthme'];
  selectedMaladies: string[] = [];
  customMaladie = '';

  pays        = 'Tunisie';
  gouvernorat = '';
  rue         = '';

  loading = false;
  error   = '';

  userName = '';

  objectifs = [
    { value: 'perte_de_poids',  label: 'Perte de poids',     icon: '⚖️' },
    { value: 'prise_de_masse',  label: 'Prise de masse',     icon: '💪' },
    { value: 'maintien',        label: 'Maintien du poids',  icon: '🎯' },
  ];

  pays_list = [
    'Tunisie', 'Algérie', 'Maroc', 'France', 'Belgique', 'Suisse',
    'Canada', 'États-Unis', 'Royaume-Uni', 'Allemagne', 'Italie', 'Espagne',
  ];

  regions_by_country: Record<string, string[]> = {
    'Tunisie': [
      'Ariana', 'Béja', 'Ben Arous', 'Bizerte', 'Gabès', 'Gafsa',
      'Jendouba', 'Kairouan', 'Kasserine', 'Kébili', 'La Manouba', 'Le Kef',
      'Mahdia', 'Médenine', 'Monastir', 'Nabeul', 'Sfax', 'Sidi Bouzid',
      'Siliana', 'Sousse', 'Tataouine', 'Tozeur', 'Tunis', 'Zaghouan',
    ],
    'Algérie': [
      'Adrar', 'Chlef', 'Laghouat', 'Oum El Bouaghi', 'Batna', 'Béjaïa', 'Biskra',
      'Béchar', 'Blida', 'Bouira', 'Tamanrasset', 'Tébessa', 'Tlemcen', 'Tiaret',
      'Tizi Ouzou', 'Alger', 'Djelfa', 'Jijel', 'Sétif', 'Saïda', 'Skikda',
      'Sidi Bel Abbès', 'Annaba', 'Guelma', 'Constantine', 'Médéa', 'Mostaganem',
      'M\'Sila', 'Mascara', 'Ouargla', 'Oran', 'El Bayadh', 'Illizi',
      'Bordj Bou Arréridj', 'Boumerdès', 'El Tarf', 'Tindouf', 'Tissemsilt',
      'El Oued', 'Khenchela', 'Souk Ahras', 'Tipaza', 'Mila', 'Aïn Defla',
      'Naâma', 'Aïn Témouchent', 'Ghardaïa', 'Relizane',
    ],
    'Maroc': [
      'Tanger-Tétouan-Al Hoceïma', 'L\'Oriental', 'Fès-Meknès',
      'Rabat-Salé-Kénitra', 'Béni Mellal-Khénifra', 'Casablanca-Settat',
      'Marrakech-Safi', 'Drâa-Tafilalet', 'Souss-Massa',
      'Guelmim-Oued Noun', 'Laâyoune-Sakia El Hamra', 'Dakhla-Oued Ed-Dahab',
    ],
    'France': [
      'Auvergne-Rhône-Alpes', 'Bourgogne-Franche-Comté', 'Bretagne',
      'Centre-Val de Loire', 'Corse', 'Grand Est', 'Hauts-de-France',
      'Île-de-France', 'Normandie', 'Nouvelle-Aquitaine', 'Occitanie',
      'Pays de la Loire', 'Provence-Alpes-Côte d\'Azur',
      'Guadeloupe', 'Martinique', 'Guyane', 'La Réunion', 'Mayotte',
    ],
    'Belgique': [
      'Bruxelles-Capitale', 'Anvers', 'Brabant flamand', 'Brabant wallon',
      'Flandre-Orientale', 'Flandre-Occidentale', 'Hainaut', 'Liège',
      'Limbourg', 'Luxembourg', 'Namur',
    ],
    'Suisse': [
      'Argovie', 'Appenzell Rhodes-Extérieures', 'Appenzell Rhodes-Intérieures',
      'Bâle-Campagne', 'Bâle-Ville', 'Berne', 'Fribourg', 'Genève', 'Glaris',
      'Grisons', 'Jura', 'Lucerne', 'Neuchâtel', 'Nidwald', 'Obwald',
      'Saint-Gall', 'Schaffhouse', 'Schwytz', 'Soleure', 'Tessin', 'Thurgovie',
      'Uri', 'Valais', 'Vaud', 'Zoug', 'Zurich',
    ],
    'Canada': [
      'Alberta', 'Colombie-Britannique', 'Île-du-Prince-Édouard', 'Manitoba',
      'Nouveau-Brunswick', 'Nouvelle-Écosse', 'Nunavut', 'Ontario', 'Québec',
      'Saskatchewan', 'Terre-Neuve-et-Labrador', 'Territoires du Nord-Ouest',
      'Yukon',
    ],
    'États-Unis': [
      'Alabama', 'Alaska', 'Arizona', 'Arkansas', 'Californie', 'Caroline du Nord',
      'Caroline du Sud', 'Colorado', 'Connecticut', 'Dakota du Nord',
      'Dakota du Sud', 'Delaware', 'Floride', 'Géorgie', 'Hawaï', 'Idaho',
      'Illinois', 'Indiana', 'Iowa', 'Kansas', 'Kentucky', 'Louisiane', 'Maine',
      'Maryland', 'Massachusetts', 'Michigan', 'Minnesota', 'Mississippi',
      'Missouri', 'Montana', 'Nebraska', 'Nevada', 'New Hampshire', 'New Jersey',
      'New York', 'Nouveau-Mexique', 'Ohio', 'Oklahoma', 'Oregon',
      'Pennsylvanie', 'Rhode Island', 'Tennessee', 'Texas', 'Utah', 'Vermont',
      'Virginie', 'Virginie-Occidentale', 'Washington', 'Wisconsin', 'Wyoming',
    ],
    'Royaume-Uni': [
      'Angleterre', 'Écosse', 'Pays de Galles', 'Irlande du Nord',
    ],
    'Allemagne': [
      'Bade-Wurtemberg', 'Bavière', 'Berlin', 'Brandebourg', 'Brême',
      'Hambourg', 'Hesse', 'Mecklembourg-Poméranie-Occidentale', 'Basse-Saxe',
      'Rhénanie-du-Nord-Westphalie', 'Rhénanie-Palatinat', 'Sarre', 'Saxe',
      'Saxe-Anhalt', 'Schleswig-Holstein', 'Thuringe',
    ],
    'Italie': [
      'Abruzzes', 'Basilicate', 'Calabre', 'Campanie', 'Émilie-Romagne',
      'Frioul-Vénétie Julienne', 'Latium', 'Ligurie', 'Lombardie', 'Marches',
      'Molise', 'Ombrie', 'Piémont', 'Pouilles', 'Sardaigne', 'Sicile',
      'Toscane', 'Trentin-Haut-Adige', 'Vallée d\'Aoste', 'Vénétie',
    ],
    'Espagne': [
      'Andalousie', 'Aragon', 'Asturies', 'Îles Baléares', 'Pays Basque',
      'Îles Canaries', 'Cantabrie', 'Castille-La Manche', 'Castille-et-León',
      'Catalogne', 'Communauté valencienne', 'Estrémadure', 'Galice',
      'La Rioja', 'Madrid', 'Murcie', 'Navarre',
    ],
  };

  get available_regions(): string[] {
    return this.regions_by_country[this.pays] ?? [];
  }

  get region_label(): string {
    if (this.pays === 'Tunisie') return 'Gouvernorat';
    if (this.pays === 'Algérie') return 'Wilaya';
    if (this.pays === 'Canada')  return 'Province / Territoire';
    if (this.pays === 'États-Unis') return 'État';
    if (this.pays === 'Allemagne')  return 'Land';
    if (this.pays === 'Suisse')     return 'Canton';
    return 'Région';
  }

  onCountryChange() {
    this.gouvernorat = '';
  }

  toggleAllergie(name: string) {
    const i = this.selectedAllergies.indexOf(name);
    if (i >= 0) this.selectedAllergies.splice(i, 1);
    else this.selectedAllergies.push(name);
  }
  addCustomAllergie() {
    const v = this.customAllergie.trim();
    if (v && !this.selectedAllergies.includes(v)) this.selectedAllergies.push(v);
    this.customAllergie = '';
  }
  removeAllergie(name: string) {
    this.selectedAllergies = this.selectedAllergies.filter(x => x !== name);
  }

  toggleMaladie(name: string) {
    const i = this.selectedMaladies.indexOf(name);
    if (i >= 0) this.selectedMaladies.splice(i, 1);
    else this.selectedMaladies.push(name);
  }
  addCustomMaladie() {
    const v = this.customMaladie.trim();
    if (v && !this.selectedMaladies.includes(v)) this.selectedMaladies.push(v);
    this.customMaladie = '';
  }
  removeMaladie(name: string) {
    this.selectedMaladies = this.selectedMaladies.filter(x => x !== name);
  }

  constructor(private router: Router, private auth: AuthService) {}

  ngOnInit() {
    if (!this.auth.isLoggedIn) {
      this.router.navigate(['/register']);
      return;
    }
    const u = this.auth.currentUser;
    if (u) this.userName = u.prenom;
  }

  skip() {
    this.router.navigate(['/dashboard']);
  }

  private buildAddress(): string {
    return [this.rue.trim(), this.gouvernorat, this.pays].filter(Boolean).join(', ');
  }

  submit() {
    this.error = '';
    if (!this.sexe || !this.pays || !this.gouvernorat || !this.rue.trim() || !this.objectif) {
      this.error = `Veuillez renseigner le sexe, l'adresse complète (pays, ${this.region_label.toLowerCase()}, rue) et l'objectif.`;
      return;
    }
    this.loading = true;
    this.auth.completeProfile({
      sexe: this.sexe,
      adresse: this.buildAddress(),
      allergie: this.selectedAllergies.join(', '),
      maladie_chronique: this.selectedMaladies.join(', '),
      objectif: this.objectif.trim(),
    }).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.loading = false;
        this.error = err.error?.error ?? 'Une erreur est survenue.';
      }
    });
  }
}
