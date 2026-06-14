import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { environment } from '../../environments/environment';

const API = environment.apiUrl;

export interface Avis {
  id_avis: number;
  id_patient: number;
  note: number;
  commentaire: string | null;
  affiche: boolean;
  created_at: string | null;
  patient?: { prenom: string; nom: string; email: string };
}

@Injectable({ providedIn: 'root' })
export class AvisService {
  constructor(private http: HttpClient, private auth: AuthService) {}

  private get headers(): HttpHeaders {
    return new HttpHeaders({ Authorization: `Bearer ${this.auth.token ?? ''}` });
  }

  // patient
  create(note: number, commentaire: string): Observable<Avis> {
    return this.http.post<Avis>(`${API}/avis`, { note, commentaire }, { headers: this.headers });
  }
  listMine(): Observable<Avis[]> {
    return this.http.get<Avis[]>(`${API}/avis/mine`, { headers: this.headers });
  }

  // public (page d'accueil)
  listPublic(): Observable<Avis[]> {
    return this.http.get<Avis[]>(`${API}/avis/public`);
  }

  // admin
  listAll(): Observable<Avis[]> {
    return this.http.get<Avis[]>(`${API}/admin/avis`, { headers: this.headers });
  }
  setDisplay(id: number, affiche: boolean): Observable<Avis> {
    return this.http.patch<Avis>(`${API}/admin/avis/${id}/display`, { affiche }, { headers: this.headers });
  }
}
