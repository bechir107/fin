import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { interval, Subscription } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

export type AdminSidebarKey =
  | 'dashboard'
  | 'patients'
  | 'rendez-vous'
  | 'consultations'
  | 'disponibilites'
  | 'plans'
  | 'avis'
  | 'notifications';

@Component({
  selector: 'app-admin-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './admin-sidebar.component.html'
})
export class AdminSidebarComponent implements OnInit, OnDestroy {
  @Input() active: AdminSidebarKey = 'dashboard';

  unreadCount = 0;
  private pollSub?: Subscription;

  constructor(
    private auth: AuthService,
    private router: Router,
    private notif: NotificationService,
  ) {}

  ngOnInit() {
    this.refreshUnread();
    this.pollSub = interval(60_000).subscribe(() => this.refreshUnread());
  }
  ngOnDestroy() { this.pollSub?.unsubscribe(); }

  private refreshUnread() {
    this.notif.unreadCount().subscribe({
      next: (res) => this.unreadCount = res?.count ?? 0,
      error: () => { /* silencieux : perte de session */ }
    });
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
