import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { FloatyService, type FloatyOpenChangeEvent } from 'ngx-floaty/core';

import { FloatyTooltip } from '../tooltip';

@Component({
  imports: [FloatyTooltip],
  template: `
    <button
      type="button"
      [floatyTooltip]="content()"
      [floatyTooltipContext]="{ name: name() }"
      [floatyTooltipDisabled]="disabled()"
      [floatyTooltipDelay]="delay()"
      floatyTooltipName="save"
      floatyTooltipClass="custom"
      [(floatyTooltipOpen)]="open"
      (floatyTooltipBeforeToggle)="onBeforeToggle($event)"
      (floatyTooltipHidden)="hiddenCount = hiddenCount + 1"
    >
      Save
    </button>
    <ng-template
      #greeting
      let-name="name"
    >
      Hello {{ name }}
    </ng-template>
    <button
      type="button"
      id="template-trigger"
      floatyTooltipDelay="0"
      [floatyTooltip]="greeting"
      [floatyTooltipContext]="{ name: name() }"
    >
      Greet
    </button>
  `,
})
class Host {
  readonly content = signal<string | null>('Save changes');
  readonly name = signal('Ada');
  readonly disabled = signal(false);
  readonly delay = signal(0);
  readonly open = signal(false);
  readonly events: FloatyOpenChangeEvent[] = [];
  cancelNext = false;
  hiddenCount = 0;

  onBeforeToggle(event: FloatyOpenChangeEvent): void {
    this.events.push(event);
    if (this.cancelNext) event.cancel();
  }
}

function hover(element: Element, type: 'pointerenter' | 'pointerleave'): void {
  element.dispatchEvent(new PointerEvent(type, { pointerType: 'mouse' }));
}

function tooltips(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-floaty="tooltip"]'));
}

describe('FloatyTooltip', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let trigger: HTMLButtonElement;

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    await settle();
    trigger = fixture.nativeElement.querySelector('button');
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  it('opens on hover with the text', () => {
    hover(trigger, 'pointerenter');

    const [tooltip] = tooltips();
    expect(tooltip.textContent).toBe('Save changes');
    expect(tooltip.className).toBe('floaty floaty-tooltip custom');
    expect(trigger.getAttribute('aria-describedby')).toBe(tooltip.id);
  });

  it('uses the delay input', async () => {
    host.delay.set(500);
    await settle();
    vi.useFakeTimers();

    hover(trigger, 'pointerenter');
    vi.advanceTimersByTime(499);
    expect(tooltips()).toHaveLength(0);

    vi.advanceTimersByTime(1);
    expect(tooltips()).toHaveLength(1);
  });

  it('syncs [(floatyTooltipOpen)] in both directions', async () => {
    host.open.set(true);
    await settle();
    expect(tooltips()).toHaveLength(1);

    hover(trigger, 'pointerleave');
    await new Promise(resolve => setTimeout(resolve, 150));
    expect(host.open()).toBe(false);
  });

  it('emits floatyTooltipBeforeToggle with the reason and can cancel', () => {
    host.cancelNext = true;

    hover(trigger, 'pointerenter');

    expect(host.events.at(-1)).toMatchObject({ open: true, reason: 'hover', canceled: true });
    expect(tooltips()).toHaveLength(0);
    expect(host.open()).toBe(false);
  });

  it('emits floatyTooltipHidden after closing', async () => {
    hover(trigger, 'pointerenter');
    trigger.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'mouse', bubbles: true }));
    await settle();

    expect(host.hiddenCount).toBe(1);
  });

  it('updates the text while open', async () => {
    hover(trigger, 'pointerenter');

    host.content.set('Saved');
    await settle();

    expect(tooltips()[0].textContent).toBe('Saved');
  });

  it('closes and stays closed while disabled or without content', async () => {
    hover(trigger, 'pointerenter');
    host.disabled.set(true);
    await settle();
    expect(host.open()).toBe(false);

    host.disabled.set(false);
    host.content.set(null);
    await settle();
    hover(trigger, 'pointerleave');
    hover(trigger, 'pointerenter');
    expect(tooltips()).toHaveLength(0);
  });

  it('renders a template with its context', async () => {
    const templateTrigger = fixture.nativeElement.querySelector('#template-trigger');
    hover(templateTrigger, 'pointerenter');
    expect(tooltips()[0].textContent?.trim()).toBe('Hello Ada');

    host.name.set('Grace');
    await settle();
    expect(tooltips()[0].textContent?.trim()).toBe('Hello Grace');
  });

  it('is reachable through FloatyService by name', () => {
    expect(TestBed.inject(FloatyService).open('save')).toBe(true);

    expect(tooltips()).toHaveLength(1);
  });

  it('cleans up when the host is destroyed', () => {
    hover(trigger, 'pointerenter');

    fixture.destroy();

    expect(tooltips()).toHaveLength(0);
    expect(trigger.hasAttribute('aria-describedby')).toBe(false);
    expect(TestBed.inject(FloatyService).instances()).toHaveLength(0);
  });
});
