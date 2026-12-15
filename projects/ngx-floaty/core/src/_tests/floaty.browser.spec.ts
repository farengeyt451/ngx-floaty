import { TestBed } from '@angular/core/testing';
import { userEvent } from 'vitest/browser';

import type { FloatyRef } from '../floaty-ref';
import { FloatyService } from '../floaty.service';
import type { FloatyOptions } from '../types';

describe('floaty (browser)', () => {
  let trigger: HTMLButtonElement;
  let ref: FloatyRef;

  function place(top: number, left = 200): void {
    Object.assign(trigger.style, { position: 'fixed', top: `${top}px`, left: `${left}px`, width: '100px' });
  }

  function create(options: Partial<FloatyOptions> = {}): FloatyRef {
    ref = TestBed.inject(FloatyService).create(trigger, { kind: 'popover', content: 'Panel', ...options });
    return ref;
  }

  function root(): HTMLElement {
    return ref.element!.parentElement!;
  }

  beforeEach(() => {
    trigger = document.createElement('button');
    trigger.textContent = 'Trigger';
    document.body.append(trigger);
    place(200);
  });

  afterEach(() => {
    ref?.destroy();
    document.body.replaceChildren();
    document.head.querySelectorAll('style[data-test]').forEach(style => style.remove());
  });

  it('renders in the top layer', () => {
    create().open();

    expect(root().matches(':popover-open')).toBe(true);
  });

  it('positions below the trigger with the offset', async () => {
    create({ placement: 'bottom', offset: 10 }).open();

    await vi.waitFor(() => expect(ref.element?.dataset['side']).toBe('bottom'));
    const triggerRect = trigger.getBoundingClientRect();
    const rootRect = root().getBoundingClientRect();
    expect(rootRect.top).toBeCloseTo(triggerRect.bottom + 10, 0);
    expect(rootRect.left + rootRect.width / 2).toBeCloseTo(triggerRect.left + triggerRect.width / 2, 0);
    expect(ref.element?.dataset['align']).toBe('center');
    expect(root().style.getPropertyValue('--floaty-anchor-width')).toBe('100px');
  });

  it('flips when there is no room', async () => {
    place(window.innerHeight - 30);

    create({ placement: 'bottom' }).open();

    await vi.waitFor(() => expect(ref.element?.dataset['side']).toBe('top'));
  });

  it('places the arrow on the edge facing the trigger', async () => {
    create({ placement: 'bottom', arrow: true }).open();
    const arrow = ref.element!.querySelector<HTMLElement>('[data-floaty-arrow]')!;
    Object.assign(arrow.style, { width: '10px', height: '10px' });
    ref.update();

    await vi.waitFor(() => expect(arrow.style.top).toBe('-5px'));
    expect(arrow.style.left).not.toBe('');
  });

  it('keeps the element mounted until the exit animation finishes', async () => {
    const style = document.createElement('style');
    style.dataset['test'] = '';
    style.textContent = `
      @keyframes floaty-test-out { to { opacity: 0; } }
      [data-floaty][data-state='closed'] { animation: floaty-test-out 150ms; }
    `;
    document.head.append(style);
    const onHidden = vi.fn();
    create({ onHidden }).open();
    const element = ref.element!;

    ref.close();
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(element.isConnected).toBe(true);
    expect(onHidden).not.toHaveBeenCalled();

    await vi.waitFor(() => expect(onHidden).toHaveBeenCalledOnce());
    expect(element.isConnected).toBe(false);
  });

  describe('tooltip focus', () => {
    it('opens on keyboard focus', async () => {
      create({ kind: 'tooltip', content: 'Hint' });

      await userEvent.tab();

      expect(document.activeElement).toBe(trigger);
      expect(ref.isOpen()).toBe(true);
    });

    it('does not open on mouse focus', async () => {
      create({ kind: 'tooltip', content: 'Hint', delayDuration: 10_000 });

      await userEvent.click(trigger);

      expect(document.activeElement).toBe(trigger);
      expect(ref.isOpen()).toBe(false);
    });
  });
});
