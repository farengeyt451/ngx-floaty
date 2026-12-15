import { Component, inject, Injector, PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { FLOATY_CONFIG } from '../config';
import { FloatyRef } from '../floaty-ref';
import { FloatyService } from '../floaty.service';
import { createTrigger, floatyRoots, pointer } from './helpers';

describe('FloatyService', () => {
  let service: FloatyService;

  beforeEach(() => {
    service = TestBed.inject(FloatyService);
  });

  afterEach(() => {
    for (const ref of service.instances()) ref.destroy();
    document.body.replaceChildren();
  });

  it('tracks instances until destroyed', () => {
    const ref = service.create(createTrigger(), { kind: 'tooltip', content: 'Hint' });
    expect(service.instances()).toEqual([ref]);

    ref.destroy();

    expect(service.instances()).toEqual([]);
  });

  describe('names', () => {
    it('opens and closes by name', () => {
      const ref = service.create(createTrigger(), { kind: 'popover', content: 'Panel', name: 'settings' });

      expect(service.get('settings')).toBe(ref);
      expect(service.open('settings')).toBe(true);
      expect(ref.isOpen()).toBe(true);
      expect(service.close('settings')).toBe(true);
      expect(ref.isOpen()).toBe(false);
    });

    it('returns false and warns for unknown names', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      expect(service.open('missing')).toBe(false);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('"missing"'));
      warn.mockRestore();
    });

    it('rejects duplicate names', () => {
      service.create(createTrigger(), { kind: 'tooltip', content: 'A', name: 'dup' });

      expect(() => service.create(createTrigger(), { kind: 'tooltip', content: 'B', name: 'dup' })).toThrow(
        /already exists/
      );
    });

    it('follows renames and releases names on destroy', () => {
      const ref = service.create(createTrigger(), { kind: 'tooltip', content: 'A', name: 'old' });

      ref.setOptions({ name: 'new' });
      expect(service.get('old')).toBeUndefined();
      expect(service.get('new')).toBe(ref);

      ref.destroy();
      expect(service.get('new')).toBeUndefined();
    });
  });

  it('closes all except the excluded ones', () => {
    const options = { kind: 'popover', autoFocus: false } as const;
    const first = service.create(createTrigger(), { ...options, content: 'A', name: 'first' });
    const second = service.create(createTrigger(), { ...options, content: 'B' });
    const third = service.create(createTrigger(), { ...options, content: 'C' });
    for (const ref of [first, second, third]) ref.open();

    service.closeAll({ exclude: ['first', third] });

    expect([first.isOpen(), second.isOpen(), third.isOpen()]).toEqual([true, false, true]);
  });

  describe('injector', () => {
    @Component({
      selector: 'floaty-test-closer',
      template: `<button
        type="button"
        (click)="ref.close()"
      >
        Close
      </button>`,
    })
    class Closer {
      readonly ref = inject(FloatyRef);
    }

    it('reads the config from the given injector', () => {
      const injector = Injector.create({
        providers: [{ provide: FLOATY_CONFIG, useValue: { arrow: true } }],
        parent: TestBed.inject(Injector),
      });
      const scoped = service.create(createTrigger(), { kind: 'popover', content: 'A', autoFocus: false }, injector);
      const global = service.create(createTrigger(), { kind: 'popover', content: 'B', autoFocus: false });

      scoped.open();
      global.open();

      expect(scoped.element?.querySelector('[data-floaty-arrow]')).not.toBeNull();
      expect(global.element?.querySelector('[data-floaty-arrow]')).toBeNull();
    });

    it('lets content components inject their FloatyRef', () => {
      const ref = service.create(createTrigger(), { kind: 'popover', content: Closer });
      ref.open();

      ref.element!.querySelector('button')!.click();

      expect(ref.isOpen()).toBe(false);
    });
  });

  describe('nesting', () => {
    @Component({
      selector: 'floaty-test-nested',
      template: `<button type="button">Inner</button>`,
    })
    class Nested {
      static instance: Nested | null = null;
      readonly injector = inject(Injector);

      constructor() {
        Nested.instance = this;
      }
    }

    it('links a floaty created from content to its parent', () => {
      const outer = service.create(createTrigger(), { kind: 'popover', content: Nested });
      outer.open();
      const innerTrigger = outer.element!.querySelector('button')!;

      const inner = service.create(innerTrigger, { kind: 'popover', content: 'Inner' }, Nested.instance!.injector);
      inner.open();

      expect(inner.parent).toBe(outer);

      pointer(inner.element!, 'pointerdown');
      expect(outer.isOpen()).toBe(true);
      expect(inner.isOpen()).toBe(true);

      outer.close();
      expect(inner.isOpen()).toBe(false);
    });
  });

  describe('on the server', () => {
    beforeEach(() => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
      service = TestBed.inject(FloatyService);
    });

    it('creates an inert ref', () => {
      const trigger = createTrigger();
      const ref = service.create(trigger, { kind: 'popover', content: 'Panel' });

      ref.open();
      trigger.click();

      expect(ref.isOpen()).toBe(false);
      expect(floatyRoots()).toHaveLength(0);
      expect(trigger.hasAttribute('aria-expanded')).toBe(false);
    });
  });
});
