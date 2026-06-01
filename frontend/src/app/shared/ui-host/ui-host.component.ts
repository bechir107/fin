import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UiService } from '../../services/ui.service';

@Component({
  selector: 'app-ui-host',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ui-host.component.html',
  styleUrl: './ui-host.component.css'
})
export class UiHostComponent {
  constructor(public ui: UiService) {}
}
