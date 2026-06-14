import { Component, ElementRef, HostListener, Input, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { NotificationService, AppNotification } from '../../services/notification.service';
import { UiService } from '../../services/ui.service';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.css'
})
export class TopbarComponent implements OnInit, OnDestroy {
  @Input() userName = '';
  @Input() userRole = 'Patient';
  @Input() initials = '';

  notifications: AppNotification[] = [];
  unreadCount = 0;
  panelOpen = false;
  menuOpen = false;
  loading = false;

  clockDate = '';
  clockTime = '';

  // Changement de mot de passe (modal)
  pwdModalOpen = false;
  pwdSaving = false;
  pwdError = '';
  pwd = { current_password: '', new_password: '', confirm: '' };

  private pollTimer: any = null;
  private clockTimer: any = null;

  constructor(
    private auth: AuthService,
    private notif: NotificationService,
    private router: Router,
    private host: ElementRef<HTMLElement>,
    private ui: UiService,
  ) {}

  get isPatient(): boolean {
    return this.auth.currentUser?.role === 'patient';
  }

  ngOnInit() {
    const user = this.auth.currentUser;
    if (user) {
      if (!this.userName) this.userName = `${user.prenom} ${user.nom}`;
      if (!this.initials) this.initials = (user.prenom[0] + user.nom[0]).toUpperCase();
    }
    this.refresh();
    this.pollTimer = setInterval(() => this.refresh(), 30_000);

    this.updateClock();
    this.clockTimer = setInterval(() => this.updateClock(), 1000);
  }

  ngOnDestroy() {
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.clockTimer) clearInterval(this.clockTimer);
  }

  private updateClock() {
    const now = new Date();
    this.clockDate = now.toLocaleDateString('fr-FR', {
      weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Tunis'
    });
    this.clockTime = now.toLocaleTimeString('fr-FR', {
      hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Africa/Tunis'
    });
  }

  @HostListener('document:click', ['$event'])
  onDocClick(ev: MouseEvent) {
    if (!this.panelOpen && !this.menuOpen) return;
    if (!this.host.nativeElement.contains(ev.target as Node)) {
      this.panelOpen = false;
      this.menuOpen = false;
    }
  }

  togglePanel() {
    this.menuOpen = false;
    this.panelOpen = !this.panelOpen;
    if (this.panelOpen) this.openAndClear();
  }

  toggleMenu(ev: MouseEvent) {
    ev.stopPropagation();
    this.panelOpen = false;
    this.menuOpen = !this.menuOpen;
  }

  logout() {
    this.menuOpen = false;
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  openPasswordModal() {
    this.menuOpen = false;
    this.pwd = { current_password: '', new_password: '', confirm: '' };
    this.pwdError = '';
    this.pwdModalOpen = true;
  }

  closePasswordModal() {
    if (!this.pwdSaving) this.pwdModalOpen = false;
  }

  changePassword() {
    this.pwdError = '';
    if (!this.pwd.current_password || !this.pwd.new_password) {
      this.pwdError = 'Renseignez le mot de passe actuel et le nouveau.';
      return;
    }
    if (this.pwd.new_password.length < 8) {
      this.pwdError = 'Le nouveau mot de passe doit contenir au moins 8 caractères.';
      return;
    }
    if (this.pwd.new_password !== this.pwd.confirm) {
      this.pwdError = 'La confirmation ne correspond pas.';
      return;
    }
    this.pwdSaving = true;
    this.auth.changePassword({
      current_password: this.pwd.current_password,
      new_password: this.pwd.new_password,
    }).subscribe({
      next: () => { this.pwdSaving = false; this.pwdModalOpen = false; this.ui.success('Mot de passe modifié.'); },
      error: (err) => { this.pwdSaving = false; this.pwdError = err.error?.error ?? 'Erreur lors du changement.'; }
    });
  }

  forgotPassword() {
    const email = this.auth.currentUser?.email;
    if (!email) { this.pwdError = 'Adresse e-mail introuvable.'; return; }
    this.ui.confirm({
      title: 'Mot de passe oublié',
      message: `Envoyer un e-mail à ${email} pour créer un nouveau mot de passe ?`,
      confirmText: 'Envoyer l’e-mail',
    }).then(ok => {
      if (!ok) return;
      const done = () => {
        this.pwdModalOpen = false;
        this.ui.success(`Un e-mail pour créer un nouveau mot de passe a été envoyé à ${email}.`);
      };
      this.auth.forgotPassword(email).subscribe({ next: done, error: done });
    });
  }

  private openAndClear() {
    if (!this.auth.token) return;
    this.loading = true;
    this.notif.list().subscribe({
      next: (rows) => {
        this.notifications = rows;
        this.loading = false;
        if (rows.some(n => !n.lu)) {
          this.notif.markAllRead().subscribe({ error: () => {} });
        }
        this.notifications.forEach(n => n.lu = true);
        this.unreadCount = 0;
      },
      error: () => { this.loading = false; }
    });
  }

  refresh() {
    if (!this.auth.token) return;
    this.loading = true;
    this.notif.list().subscribe({
      next: (rows) => {
        this.notifications = rows;
        this.unreadCount = rows.filter(n => !n.lu).length;
        this.loading = false;
      },
      error: () => { this.loading = false; }
    });
  }

  open(n: AppNotification) {
    if (!n.lu) {
      this.notif.markRead(n.id).subscribe(() => {
        n.lu = true;
        this.unreadCount = this.notifications.filter(x => !x.lu).length;
      });
    }
    this.panelOpen = false;
    if (n.lien) this.router.navigateByUrl(n.lien);
  }

  markAll(ev: MouseEvent) {
    ev.stopPropagation();
    this.notif.markAllRead().subscribe(() => {
      this.notifications.forEach(n => n.lu = true);
      this.unreadCount = 0;
    });
  }

  formatTime(iso: string | null): string {
    if (!iso) return '';
    const d = new Date(iso);
    const diffMin = Math.floor((Date.now() - d.getTime()) / 60_000);
    if (diffMin < 1) return "À l'instant";
    if (diffMin < 60) return `Il y a ${diffMin} min`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `Il y a ${diffH}h`;
    const diffD = Math.floor(diffH / 24);
    if (diffD === 1) return 'Hier';
    if (diffD < 7) return `Il y a ${diffD} jours`;
    const months = ['jan','fév','mar','avr','mai','jun','jul','aoû','sep','oct','nov','déc'];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }
}
