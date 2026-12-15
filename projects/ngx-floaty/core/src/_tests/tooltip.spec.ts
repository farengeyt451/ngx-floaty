import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideFloaty } from '../config';
import type { FloatyRef } from '../floaty-ref';
import { FloatyService } from '../floaty.service';
import type { FloatyOpenChangeEvent, FloatyOptions } from '../types';
import { createTrigger, floatyRoots, focusAs, key, pointer, settle } from './helpers';

@Component({
  selector: 'floaty-test-focusable-hint',
  template: `<a href="/help">Help</a>`,
})
class FocusableHint {}

describe('tooltip', () => {
  let trigger: HTMLButtonElement;
  const refs: FloatyRef[] = [];

  function create(options: Partial<FloatyOptions> = {}, reference: Element = trigger): FloatyRef {
    const ref = TestBed.inject(FloatyService).create(reference, { kind: 'tooltip', content: 'Hint', ...options });
    refs.push(ref);
    return ref;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    trigger = createTrigger();
  });

  afterEach(() => {
    for (const ref of refs.splice(0)) ref.destroy();
    document.body.replaceChildren();
    vi.useRealTimers();
  });

  describe('hover', () => {
    it('opens after the delay', () => {
      const ref = create();

      pointer(trigger, 'pointerenter');
      vi.advanceTimersByTime(699);
      expect(ref.isOpen()).toBe(false);

      vi.advanceTimersByTime(1);
      expect(ref.isOpen()).toBe(true);
      expect(ref.element?.textContent).toBe('Hint');
    });

    it('uses the configured delay', () => {
      TestBed.configureTestingModule({ providers: [provideFloaty({ tooltip: { delayDuration: 200 } })] });
      const ref = create();

      pointer(trigger, 'pointerenter');
      vi.advanceTimersByTime(200);

      expect(ref.isOpen()).toBe(true);
    });

    it('cancels opening when the pointer leaves before the delay', () => {
      const ref = create();

      pointer(trigger, 'pointerenter');
      vi.advanceTimersByTime(300);
      pointer(trigger, 'pointerleave');
      vi.advanceTimersByTime(1000);

      expect(ref.isOpen()).toBe(false);
    });

    it('closes after the close delay', () => {
      const ref = create({ delayDuration: 0 });
      pointer(trigger, 'pointerenter');

      pointer(trigger, 'pointerleave');
      vi.advanceTimersByTime(99);
      expect(ref.isOpen()).toBe(true);

      vi.advanceTimersByTime(1);
      expect(ref.isOpen()).toBe(false);
    });

    it('stays open while the pointer is over the tooltip', () => {
      const ref = create({ delayDuration: 0 });
      pointer(trigger, 'pointerenter');
      const root = floatyRoots()[0];

      pointer(trigger, 'pointerleave');
      pointer(root, 'pointerenter');
      vi.advanceTimersByTime(500);
      expect(ref.isOpen()).toBe(true);

      pointer(root, 'pointerleave');
      vi.advanceTimersByTime(100);
      expect(ref.isOpen()).toBe(false);
    });

    it('ignores touch', () => {
      const ref = create({ delayDuration: 0 });

      pointer(trigger, 'pointerenter', 'touch');

      expect(ref.isOpen()).toBe(false);
    });

    it('opens without delay right after another tooltip closed', () => {
      const other = createTrigger('Other');
      const first = create({ delayDuration: 0 });
      const second = create({}, other);

      pointer(trigger, 'pointerenter');
      pointer(trigger, 'pointerleave');
      vi.advanceTimersByTime(100);
      expect(first.isOpen()).toBe(false);

      pointer(other, 'pointerenter');
      expect(second.isOpen()).toBe(true);
    });

    it('uses the full delay again after the skip window', () => {
      const other = createTrigger('Other');
      create({ delayDuration: 0 });
      const second = create({}, other);

      pointer(trigger, 'pointerenter');
      pointer(trigger, 'pointerleave');
      vi.advanceTimersByTime(100 + 300);

      pointer(other, 'pointerenter');
      expect(second.isOpen()).toBe(false);
    });

    it('closes the other open tooltip', () => {
      const other = createTrigger('Other');
      const first = create({ delayDuration: 0 });
      const second = create({ delayDuration: 0 }, other);

      pointer(trigger, 'pointerenter');
      pointer(other, 'pointerenter');

      expect(first.isOpen()).toBe(false);
      expect(second.isOpen()).toBe(true);
    });
  });

  describe('focus and press', () => {
    it('opens immediately on focus and closes on blur', () => {
      const onOpenChange = vi.fn<(event: FloatyOpenChangeEvent) => void>();
      const ref = create({ onOpenChange });

      focusAs(trigger, true);
      expect(ref.isOpen()).toBe(true);
      expect(onOpenChange).toHaveBeenLastCalledWith(expect.objectContaining({ open: true, reason: 'focus' }));

      trigger.blur();
      expect(ref.isOpen()).toBe(false);
      expect(onOpenChange).toHaveBeenLastCalledWith(expect.objectContaining({ open: false, reason: 'blur' }));
    });

    it('does not open on mouse focus', () => {
      const ref = create();

      focusAs(trigger, false);

      expect(ref.isOpen()).toBe(false);
    });

    it('closes on press and stays closed until the pointer leaves', () => {
      const ref = create({ delayDuration: 0 });
      pointer(trigger, 'pointerenter');

      pointer(trigger, 'pointerdown');
      expect(ref.isOpen()).toBe(false);

      pointer(trigger, 'pointerenter');
      expect(ref.isOpen()).toBe(false);

      pointer(trigger, 'pointerleave');
      pointer(trigger, 'pointerenter');
      expect(ref.isOpen()).toBe(true);
    });

    it('closes on Enter', () => {
      const ref = create();
      ref.open();

      key(trigger, 'Enter');

      expect(ref.isOpen()).toBe(false);
    });

    it('closes on Escape', () => {
      const onOpenChange = vi.fn<(event: FloatyOpenChangeEvent) => void>();
      const ref = create({ onOpenChange });
      ref.open();

      key(trigger, 'Escape');

      expect(ref.isOpen()).toBe(false);
      expect(onOpenChange).toHaveBeenLastCalledWith(expect.objectContaining({ reason: 'escape' }));
    });
  });

  describe('ARIA', () => {
    it('describes the trigger only while open', async () => {
      trigger.setAttribute('aria-describedby', 'existing');
      const ref = create();

      ref.open();
      const id = ref.element!.id;
      expect(ref.element?.getAttribute('role')).toBe('tooltip');
      expect(trigger.getAttribute('aria-describedby')).toBe(`existing ${id}`);

      ref.close();
      await settle();
      expect(trigger.getAttribute('aria-describedby')).toBe('existing');
    });
  });

  describe('DOM', () => {
    it('mounts on open and unmounts after close', async () => {
      const onHidden = vi.fn();
      const ref = create({ className: 'custom', onHidden });
      expect(floatyRoots()).toHaveLength(0);

      ref.open();
      const box = ref.element!;
      expect(floatyRoots()).toHaveLength(1);
      expect(box.className).toBe('floaty floaty-tooltip custom');
      expect(box.dataset['floaty']).toBe('tooltip');
      expect(box.dataset['state']).toBe('open');

      ref.close();
      expect(box.dataset['state']).toBe('closed');
      await settle();
      expect(floatyRoots()).toHaveLength(0);
      expect(ref.element).toBeNull();
      expect(onHidden).toHaveBeenCalledOnce();
    });

    it('marks instant opens', () => {
      const ref = create();

      focusAs(trigger, true);

      expect(ref.element?.hasAttribute('data-instant')).toBe(true);
    });

    it('renders an arrow when enabled', () => {
      const ref = create({ arrow: true });

      ref.open();

      expect(ref.element?.lastElementChild?.hasAttribute('data-floaty-arrow')).toBe(true);
    });

    it('warns in dev mode when the content is focusable', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const ref = create({ content: FocusableHint });

      ref.open();

      expect(warn).toHaveBeenCalledWith(expect.stringContaining('focusable elements'));
      warn.mockRestore();
    });

    it('reopens during closing without remounting', () => {
      const ref = create();
      ref.open();
      const box = ref.element;

      ref.close();
      ref.open();

      expect(ref.element).toBe(box);
      expect(floatyRoots()).toHaveLength(1);
    });
  });

  describe('options', () => {
    it('does not open when disabled', () => {
      const ref = create({ disabled: true });

      ref.open();

      expect(ref.isOpen()).toBe(false);
    });

    it('closes when disabled while open', () => {
      const ref = create();
      ref.open();

      ref.setOptions({ disabled: true });

      expect(ref.isOpen()).toBe(false);
    });

    it('does not open without content', () => {
      const ref = create({ content: null });

      ref.open();

      expect(ref.isOpen()).toBe(false);
    });

    it('updates text while open', () => {
      const ref = create();
      ref.open();

      ref.setOptions({ content: 'Updated' });

      expect(ref.element?.textContent).toBe('Updated');
    });

    it('keeps the state when the change is canceled', () => {
      const ref = create({ onOpenChange: event => event.cancel() });

      ref.open();

      expect(ref.isOpen()).toBe(false);
    });
  });

  describe('destroy', () => {
    it('removes listeners, element and ARIA, and is idempotent', () => {
      const ref = create({ delayDuration: 0 });
      ref.open();

      ref.destroy();
      ref.destroy();
      pointer(trigger, 'pointerenter');

      expect(ref.destroyed).toBe(true);
      expect(ref.isOpen()).toBe(false);
      expect(floatyRoots()).toHaveLength(0);
      expect(trigger.hasAttribute('aria-describedby')).toBe(false);
    });
  });
});
