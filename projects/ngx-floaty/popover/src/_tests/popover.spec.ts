import { Component, input, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { FloatyTooltip } from 'ngx-floaty/tooltip';

import { FloatyPopover } from '../popover';

@Component({
  selector: 'floaty-test-profile',
  template: `<p>{{ user() }}</p>`,
})
class Profile {
  readonly user = input('');
}

@Component({
  imports: [FloatyPopover, FloatyTooltip],
  template: `
    <button
      type="button"
      id="menu-trigger"
      [floatyPopover]="menu"
      floatyPopoverAriaLabel="Account"
      [(floatyPopoverOpen)]="open"
      #popover="floatyPopover"
    >
      Account
    </button>
    <button
      type="button"
      id="close-from-outside"
      (click)="popover.hide()"
    >
      Close menu
    </button>
    <ng-template
      #menu
      let-close="close"
    >
      <a href="/profile">Profile</a>
      <button
        type="button"
        id="sign-out"
        (click)="close()"
      >
        Sign out
      </button>
      <button
        type="button"
        id="more-trigger"
        floatyPopover="More options"
      >
        More
      </button>
    </ng-template>

    <button
      type="button"
      id="profile-trigger"
      [floatyPopover]="profile"
      [floatyPopoverInputs]="{ user: user() }"
    >
      Profile
    </button>

    <button
      type="button"
      id="combo-trigger"
      floatyTooltip="Settings"
      floatyTooltipDelay="0"
      floatyPopover="Settings panel"
    >
      ⚙
    </button>
  `,
})
class Host {
  readonly profile = Profile;
  readonly open = signal(false);
  readonly user = signal('Ada');
}

function popovers(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-floaty="popover"]'));
}

function escape(): void {
  document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}

describe('FloatyPopover', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  function button(id: string): HTMLButtonElement {
    return document.getElementById(id) as HTMLButtonElement;
  }

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    document.body.append(fixture.nativeElement);
    await settle();
  });

  afterEach(() => {
    fixture.destroy();
    fixture.nativeElement.remove();
  });

  it('toggles on click and wires ARIA', () => {
    const trigger = button('menu-trigger');
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');

    trigger.click();
    const [popover] = popovers();
    expect(popover.getAttribute('role')).toBe('dialog');
    expect(popover.getAttribute('aria-label')).toBe('Account');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.getAttribute('aria-controls')).toBe(popover.id);
    expect(host.open()).toBe(true);

    trigger.click();
    expect(host.open()).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('moves focus in on open and back on Escape', () => {
    const trigger = button('menu-trigger');
    trigger.focus();

    trigger.click();
    expect(document.activeElement?.textContent).toBe('Profile');

    escape();
    expect(host.open()).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it('opens from [(floatyPopoverOpen)]', async () => {
    host.open.set(true);
    await settle();

    expect(popovers()).toHaveLength(1);
  });

  it('closes through close() in the template context', () => {
    button('menu-trigger').click();

    button('sign-out').click();

    expect(host.open()).toBe(false);
  });

  it('closes through the exported directive', () => {
    button('menu-trigger').click();

    button('close-from-outside').click();

    expect(host.open()).toBe(false);
  });

  it('nests popovers declared in its content', async () => {
    button('menu-trigger').click();
    const outer = popovers()[0];
    await settle();

    button('more-trigger').click();
    expect(popovers()).toHaveLength(2);

    button('more-trigger').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    popovers()[1].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(popovers()).toHaveLength(2);

    escape();
    expect(popovers().filter(p => p.dataset['state'] === 'open')).toEqual([outer]);
  });

  it('renders a component with inputs', async () => {
    button('profile-trigger').click();
    expect(popovers()[0].textContent).toBe('Ada');

    host.user.set('Grace');
    await settle();
    expect(popovers()[0].textContent).toBe('Grace');
  });

  it('works together with a tooltip on the same trigger', () => {
    const trigger = button('combo-trigger');

    trigger.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    expect(document.querySelector('[data-floaty="tooltip"]')?.textContent).toBe('Settings');

    trigger.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', bubbles: true }));
    trigger.click();
    expect(document.querySelector('[data-floaty="tooltip"]')?.getAttribute('data-state')).toBe('closed');
    expect(popovers()[0].textContent).toBe('Settings panel');
  });
});
