import { TestBed } from '@angular/core/testing';

import { FLOATY_CONFIG, FloatyConfig, provideFloaty, resolveOptions, resolveSkipDelay } from '../config';
import type { FloatyOptions } from '../types';

describe('provideFloaty', () => {
  it('provides an empty config by default', () => {
    expect(TestBed.inject(FLOATY_CONFIG)).toEqual({});
  });

  it('provides the given config', () => {
    const mockConfig: FloatyConfig = { placement: 'right-start' };
    TestBed.configureTestingModule({ providers: [provideFloaty(mockConfig)] });

    expect(TestBed.inject(FLOATY_CONFIG)).toEqual(mockConfig);
  });
});

describe('resolveOptions', () => {
  const tooltip: FloatyOptions = { kind: 'tooltip', content: 'Hello' };
  const popover: FloatyOptions = { kind: 'popover', content: 'Hello' };

  it('uses the built-in defaults of each kind', () => {
    expect(resolveOptions({}, tooltip)).toMatchObject({
      placement: 'top',
      offset: 8,
      arrow: false,
      disabled: false,
      className: '',
      delayDuration: 700,
      closeDelay: 100,
      closeOnEscape: true,
    });
    expect(resolveOptions({}, popover)).toMatchObject({
      placement: 'bottom',
      delayDuration: 0,
      closeDelay: 0,
      closeOnOutsidePress: true,
      autoFocus: true,
      restoreFocus: true,
    });
  });

  it('applies the shared config to both kinds', () => {
    const config: FloatyConfig = { placement: 'right', offset: 4, arrow: true };

    expect(resolveOptions(config, tooltip)).toMatchObject({ placement: 'right', offset: 4, arrow: true });
    expect(resolveOptions(config, popover)).toMatchObject({ placement: 'right', offset: 4, arrow: true });
  });

  it('prefers the kind config over the shared config', () => {
    const config: FloatyConfig = { placement: 'right', tooltip: { placement: 'left' } };

    expect(resolveOptions(config, tooltip).placement).toBe('left');
    expect(resolveOptions(config, popover).placement).toBe('right');
  });

  it('prefers instance options over all config', () => {
    const config: FloatyConfig = { placement: 'right', tooltip: { placement: 'left', delayDuration: 200 } };

    expect(resolveOptions(config, { ...tooltip, placement: 'bottom', delayDuration: 0 })).toMatchObject({
      placement: 'bottom',
      delayDuration: 0,
    });
  });

  it('keeps falsy instance values', () => {
    const config: FloatyConfig = { offset: 12, arrow: true, popover: { autoFocus: true } };

    expect(resolveOptions(config, { ...popover, offset: 0, arrow: false, autoFocus: false })).toMatchObject({
      offset: 0,
      arrow: false,
      autoFocus: false,
    });
  });

  it('treats null as not set', () => {
    const untyped = { ...tooltip, placement: null, offset: null } as unknown as FloatyOptions;

    expect(resolveOptions({ placement: 'right' }, untyped)).toMatchObject({ placement: 'right', offset: 8 });
  });

  it('keeps null content, which disables the floaty', () => {
    expect(resolveOptions({}, { ...tooltip, content: null }).content).toBeNull();
  });
});

describe('resolveSkipDelay', () => {
  it('uses the tooltip config or the default', () => {
    expect(resolveSkipDelay({})).toBe(300);
    expect(resolveSkipDelay({ tooltip: { skipDelayDuration: 0 } })).toBe(0);
  });
});
