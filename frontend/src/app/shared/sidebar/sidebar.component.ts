import { Component, Input, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Router } from '@angular/router';
import { interval, Subscription } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { NotificationService } from '../../services/notification.service';

export type SidebarKey = 'appointment' | 'records' | 'plan' | 'tracking' | 'avis' | 'profile' | 'notifications';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './sidebar.component.html'
})
export class SidebarComponent implements OnInit, OnDestroy {
  @Input() active: SidebarKey = 'records';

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
      error: () => { /* silencieux : page publique ou perte de session */ }
    });
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
