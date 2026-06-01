import { Component, HostBinding, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SidebarComponent } from '../../shared/sidebar/sidebar.component';
import { TopbarComponent } from '../../shared/topbar/topbar.component';
import { ChatbotComponent } from '../../shared/chatbot/chatbot.component';
import { AvisService, Avis } from '../../services/avis.service';
import { UiService } from '../../services/ui.service';

@Component({
  selector: 'app-avis',
  standalone: true,
  imports: [CommonModule, FormsModule, SidebarComponent, TopbarComponent, ChatbotComponent],
  templateUrl: './avis.component.html',
  styleUrl: './avis.component.css'
})
export class AvisComponent implements OnInit, OnDestroy {
  @HostBinding('class.avis-host') hostClass = true;

  readonly stars = [1, 2, 3, 4, 5];
  note = 0;
  hoverNote = 0;
  commentaire = '';
  saving = false;

  myAvis: Avis[] = [];
  loading = true;

  constructor(private avisSvc: AvisService, private ui: UiService) {}

  ngOnInit() {
    document.body.classList.add('has-shell');
    this.load();
  }
  ngOnDestroy() {
    document.body.classList.remove('has-shell');
  }

  load() {
    this.loading = true;
    this.avisSvc.listMine().subscribe({
      next: (rows) => { this.myAvis = rows; this.loading = false; },
      error: () => { this.loading = false; }
    });
  }

  setNote(n: number) { this.note = n; }

  get noteLabel(): string {
    const n = this.hoverNote || this.note;
    return ['', 'Très insatisfait', 'Insatisfait', 'Correct', 'Satisfait', 'Excellent'][n] ?? '';
  }

  submit() {
    if (!this.note) { this.ui.error('Veuillez sélectionner une note.'); return; }
    this.ui.confirm({
      title: 'Envoyer votre avis',
      message: `Confirmer l'envoi de votre avis (${this.note}/5) ?`,
      confirmText: 'Envoyer',
    }).then(ok => {
      if (!ok) return;
      this.saving = true;
      this.avisSvc.create(this.note, this.commentaire.trim()).subscribe({
        next: () => {
          this.saving = false;
          this.note = 0;
          this.hoverNote = 0;
          this.commentaire = '';
          this.load();
        },
        error: (err) => { this.saving = false; this.ui.error(err.error?.error ?? 'Erreur lors de l’envoi.'); }
      });
    });
  }
}
