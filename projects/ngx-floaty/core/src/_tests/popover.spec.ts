import { TestBed } from '@angular/core/testing';

import type { FloatyRef } from '../floaty-ref';
import { FloatyService } from '../floaty.service';
import type { FloatyOpenChangeEvent, FloatyOptions } from '../types';
import { createTrigger, floatyRoots, key, pointer, settle } from './helpers';

describe('popover', () => {
  let trigger: HTMLButtonElement;
  const refs: FloatyRef[] = [];

  function create(options: Partial<FloatyOptions> = {}, reference: Element = trigger): FloatyRef {
    const ref = TestBed.inject(FloatyService).create(reference, { kind: 'popover', content: 'Panel', ...options });
    refs.push(ref);
    return ref;
  }

  beforeEach(() => {
    trigger = createTrigger();
  });

  afterEach(() => {
    for (const ref of refs.splice(0)) ref.destroy();
    document.body.replaceChildren();
  });

  it('toggles on click', () => {
    const onOpenChange = vi.fn<(event: FloatyOpenChangeEvent) => void>();
    const ref = create({ onOpenChange });

    trigger.click();
    expect(ref.isOpen()).toBe(true);
    expect(onOpenChange).toHaveBeenLastCalledWith(expect.objectContaining({ open: true, reason: 'press' }));

    trigger.click();
    expect(ref.isOpen()).toBe(false);
    expect(onOpenChange).toHaveBeenLastCalledWith(expect.objectContaining({ open: false, reason: 'press' }));
  });

  describe('ARIA', () => {
    it('marks the trigger as a dialog trigger', async () => {
      const ref = create({ ariaLabel: 'Settings' });
      expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
      expect(trigger.getAttribute('aria-expanded')).toBe('false');

      ref.open();
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      expect(trigger.getAttribute('aria-controls')).toBe(ref.element?.id);
      expect(ref.element?.getAttribute('role')).toBe('dialog');
      expect(ref.element?.getAttribute('aria-label')).toBe('Settings');

      ref.close();
      await settle();
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
      expect(trigger.hasAttribute('aria-controls')).toBe(false);
    });

    it('removes trigger attributes on destroy', () => {
      const ref = create();

      ref.destroy();

      expect(trigger.hasAttribute('aria-haspopup')).toBe(false);
      expect(trigger.hasAttribute('aria-expanded')).toBe(false);
    });
  });

  describe('dismissal', () => {
    it('closes on Escape', () => {
      const ref = create();
      ref.open();

      key(document.body, 'Escape');

      expect(ref.isOpen()).toBe(false);
    });

    it('closes only the topmost layer on Escape', () => {
      const other = createTrigger('Other');
      const first = create({ autoFocus: false });
      const second = create({ autoFocus: false }, other);
      first.open();
      second.open();

      key(document.body, 'Escape');
      expect(first.isOpen()).toBe(true);
      expect(second.isOpen()).toBe(false);

      key(document.body, 'Escape');
      expect(first.isOpen()).toBe(false);
    });

    it('stops Escape from reaching other handlers when it closes a popover', () => {
      const onKeydown = vi.fn();
      document.body.addEventListener('keydown', onKeydown);
      create().open();

      key(document.body, 'Escape');
      key(document.body, 'Escape');

      expect(onKeydown).toHaveBeenCalledOnce();
    });

    it('ignores Escape when closeOnEscape is false', () => {
      const ref = create({ closeOnEscape: false });
      ref.open();

      key(document.body, 'Escape');

      expect(ref.isOpen()).toBe(true);
    });

    it('closes on outside press', () => {
      const outside = createTrigger('Outside');
      const onOpenChange = vi.fn<(event: FloatyOpenChangeEvent) => void>();
      const ref = create({ onOpenChange });
      ref.open();

      pointer(ref.element!, 'pointerdown');
      expect(ref.isOpen()).toBe(true);

      pointer(outside, 'pointerdown');
      expect(ref.isOpen()).toBe(false);
      expect(onOpenChange).toHaveBeenLastCalledWith(expect.objectContaining({ reason: 'outside' }));
    });

    it('keeps open when the outside press is canceled', () => {
      const outside = createTrigger('Outside');
      const ref = create({ onOpenChange: event => event.reason === 'outside' && event.cancel() });
      ref.open();

      pointer(outside, 'pointerdown');

      expect(ref.isOpen()).toBe(true);
    });

    it('ignores outside press when closeOnOutsidePress is false', () => {
      const outside = createTrigger('Outside');
      const ref = create({ closeOnOutsidePress: false });
      ref.open();

      pointer(outside, 'pointerdown');

      expect(ref.isOpen()).toBe(true);
    });

    it('closes when another popover takes focus', () => {
      const first = create();
      const second = create({}, createTrigger('Other'));
      first.open();

      second.open();

      expect(first.isOpen()).toBe(false);
      expect(second.isOpen()).toBe(true);
    });

    it('closes when focus leaves the trigger and the popover', () => {
      const outside = createTrigger('Outside');
      const ref = create({ autoFocus: false });
      trigger.focus();
      ref.open();

      outside.focus();

      expect(ref.isOpen()).toBe(false);
    });
  });

  describe('focus', () => {
    it('moves focus to the popover on open and back to the trigger on close', async () => {
      const ref = create();
      trigger.focus();

      ref.open();
      expect(document.activeElement).toBe(ref.element);

      key(document.body, 'Escape');
      await settle();
      expect(document.activeElement).toBe(trigger);
    });

    it('does not move focus when autoFocus is false', () => {
      const ref = create({ autoFocus: false });
      trigger.focus();

      ref.open();

      expect(document.activeElement).toBe(trigger);
    });
  });

  it('removes the element after close', async () => {
    const ref = create();
    ref.open();

    ref.close();
    await settle();

    expect(floatyRoots()).toHaveLength(0);
  });
});
