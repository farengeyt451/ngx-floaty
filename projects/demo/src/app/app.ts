import { Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import {
  FloatyPopover,
  FloatyService,
  FloatyTooltip,
  type FloatyOpenChangeEvent,
  type FloatyPlacement,
} from 'ngx-floaty';

import { ProfileCard } from './profile-card';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, FloatyTooltip, FloatyPopover],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly floaty = inject(FloatyService);

  protected readonly placements: FloatyPlacement[] = ['top', 'right', 'bottom', 'left'];
  protected readonly formatting = ['Bold', 'Italic', 'Underline', 'Strikethrough'];
  protected readonly profileCard = ProfileCard;
  protected readonly user = signal({ name: 'Ada Lovelace', role: 'Analyst' });

  protected readonly tooltipsEnabled = signal(true);
  protected readonly settingsOpen = signal(false);
  protected readonly notifications = signal(true);
  protected readonly events = signal<string[]>([]);

  protected logEvent(event: FloatyOpenChangeEvent): void {
    const entry = `${event.open ? 'open' : 'close'} (${event.reason})`;
    this.events.update(events => [entry, ...events].slice(0, 5));
  }

  protected switchUser(): void {
    this.user.update(user =>
      user.name === 'Ada Lovelace'
        ? { name: 'Grace Hopper', role: 'Admiral' }
        : { name: 'Ada Lovelace', role: 'Analyst' }
    );
  }

  protected openHelp(): void {
    this.floaty.open('help');
  }
}
