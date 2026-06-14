import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';

export interface Consultation {
  id: number;
  date: string;
  poids: number | null;
  taille: number | null;
  imc: number | null;
  glycemie: number | null;
  tension: string | null;
  tension_systolique: number | null;
  tension_diastolique: number | null;
  diagnostic: string | null;
  remarque: string | null;
  fichier_nom: string | null;
  has_fichier: boolean;
}

@Injectable({ providedIn: 'root' })
export class ConsultationService {
  private base = environment.apiUrl;

  constructor(private http: HttpClient, private auth: AuthService) {}

  private get headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.auth.token ?? ''}` });
  }

  list(): Observable<{ consultations: Consultation[] }> {
    return this.http.get<{ consultations: Consultation[] }>(`${this.base}/consultations`, { headers: this.headers });
  }

  downloadFichier(id_consultation: number, nom: string): Observable<Blob> {
    return this.http.get(`${this.base}/consultations/${id_consultation}/fichier`,
      { headers: this.headers, responseType: 'blob' });
  }
}
