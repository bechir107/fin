import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';

const API = `${environment.apiUrl}/auth`;
const TOKEN_KEY = 'nutrinet_token';
const USER_KEY  = 'nutrinet_user';

export interface AuthUser {
  id: number;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  ddn?: string | null;
  role: 'patient' | 'nutritionniste';
  token: string;
  profile_complete?: boolean;
  patient?: {
    id_patient: number;
    sexe: string | null;
    adresse: string | null;
    taille: number | null;
    poids_initial: number | null;
    imc: number | null;
    allergie: string | null;
    maladie_chronique: string | null;
    objectif: string | null;
    profile_complete: boolean;
  };
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  constructor(private http: HttpClient) {}

  register(body: {
    nom: string; prenom: string; email: string;
    telephone: string; password: string; ddn?: string;
  }): Observable<AuthUser> {
    return this.http.post<AuthUser>(`${API}/register`, body).pipe(
      tap(res => this._store(res))
    );
  }

  login(body: { email: string; password: string }): Observable<AuthUser> {
    return this.http.post<AuthUser>(`${API}/login`, body).pipe(
      tap(res => this._store(res))
    );
  }

  completeProfile(body: {
    sexe: string; adresse: string; allergie: string;
    maladie_chronique: string; objectif: string;
  }): Observable<AuthUser> {
    return this.http.patch<AuthUser>(`${API}/complete-profile`, body, {
      headers: { Authorization: `Bearer ${this.token}` }
    }).pipe(tap(res => this._store(res)));
  }

  me(): Observable<AuthUser> {
    return this.http.get<AuthUser>(`${API}/me`, {
      headers: { Authorization: `Bearer ${this.token}` }
    }).pipe(tap(res => this._store(res)));
  }

  updateProfile(body: {
    nom?: string; prenom?: string; ddn?: string | null;
    telephone?: string; email?: string; sexe?: string;
    adresse?: string; allergie?: string;
    maladie_chronique?: string; objectif?: string;
    taille?: number | null; poids_initial?: number | null;
  }): Observable<AuthUser> {
    return this.http.patch<AuthUser>(`${API}/profile`, body, {
      headers: { Authorization: `Bearer ${this.token}` }
    }).pipe(tap(res => this._store(res)));
  }

  changePassword(body: {
    current_password: string; new_password: string;
  }): Observable<{ message: string }> {
    return this.http.patch<{ message: string }>(`${API}/password`, body, {
      headers: { Authorization: `Bearer ${this.token}` }
    });
  }

  forgotPassword(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API}/forgot-password`, { email });
  }

  resetPassword(token: string, new_password: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${API}/reset-password`, { token, new_password });
  }

  /**
   * Connexion Google via une fenêtre popup (au lieu d'une redirection pleine page).
   * Ouvre `/auth/google` dans un popup ; le backend renvoie le token par postMessage.
   * Émet l'utilisateur complet (après appel à /me), puis se termine.
   */
  loginWithGooglePopup(): Observable<AuthUser> {
    return new Observable<AuthUser>(observer => {
      const apiOrigin = new URL(environment.apiUrl).origin;
      const w = 420, h = 540;   // popup mini
      const left = window.screenX + (window.outerWidth - w) / 2;
      const top  = window.screenY + (window.outerHeight - h) / 2;
      const popup = window.open(
        `${API}/google`, 'google-oauth',
        `popup=yes,width=${w},height=${h},left=${left},top=${top}`
      );
      if (!popup) { observer.error(new Error('popup_blocked')); return; }

      let settled = false;
      const cleanup = () => {
        settled = true;
        window.removeEventListener('message', onMessage);
        clearInterval(timer);
      };

      const onMessage = (event: MessageEvent) => {
        if (event.origin !== apiOrigin) return;
        const data = event.data;
        if (!data || data.source !== 'google-oauth') return;
        cleanup();
        if (data.error || !data.token) {
          observer.error(new Error(data.error || 'oauth_failed'));
          return;
        }
        this.storeToken(data.token);
        this.me().subscribe({
          next: (user) => { observer.next(user); observer.complete(); },
          error: (err)  => observer.error(err),
        });
      };

      const timer = setInterval(() => {
        if (popup.closed && !settled) {
          clearInterval(timer);
          // Délai de grâce : le message peut encore être en transit au moment où le popup se ferme.
          setTimeout(() => {
            if (!settled) { cleanup(); observer.error(new Error('popup_closed')); }
          }, 500);
        }
      }, 500);

      window.addEventListener('message', onMessage);
    });
  }

  /** Temporarily stores a token (used after OAuth redirect before /me is called). */
  storeToken(token: string): void {
    localStorage.setItem(TOKEN_KEY, token);
  }

  get token(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  get currentUser(): AuthUser | null {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  }

  get isLoggedIn(): boolean {
    return !!this.token;
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  private _store(user: AuthUser): void {
    localStorage.setItem(TOKEN_KEY, user.token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
}
