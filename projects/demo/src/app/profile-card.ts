import { Component, inject, input } from '@angular/core';
import { FloatyRef } from 'ngx-floaty';

/** Popover content as a component: receives inputs and closes its popover through `FloatyRef`. */
@Component({
  selector: 'app-profile-card',
  template: `
    <p class="profile-card__name">{{ name() }}</p>
    <p class="profile-card__role">{{ role() }}</p>
    <button
      type="button"
      (click)="ref.close()"
    >
      Close
    </button>
  `,
  host: { class: 'profile-card' },
})
export class ProfileCard {
  readonly name = input('');
  readonly role = input('');
  protected readonly ref = inject(FloatyRef);
}
