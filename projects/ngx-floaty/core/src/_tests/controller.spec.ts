import { ɵnormalizeContent, ɵoptionalBoolean, ɵoptionalNumber } from '../floaty-controller';

describe('directive input transforms', () => {
  it('ɵoptionalBoolean keeps absent values unset and reads attribute strings', () => {
    expect(ɵoptionalBoolean(undefined)).toBeUndefined();
    expect(ɵoptionalBoolean(null)).toBeUndefined();
    expect(ɵoptionalBoolean('')).toBe(true);
    expect(ɵoptionalBoolean('true')).toBe(true);
    expect(ɵoptionalBoolean(true)).toBe(true);
    expect(ɵoptionalBoolean('false')).toBe(false);
    expect(ɵoptionalBoolean(false)).toBe(false);
  });

  it('ɵoptionalNumber keeps absent, empty and invalid values unset', () => {
    expect(ɵoptionalNumber(undefined)).toBeUndefined();
    expect(ɵoptionalNumber(null)).toBeUndefined();
    expect(ɵoptionalNumber('')).toBeUndefined();
    expect(ɵoptionalNumber('abc')).toBeUndefined();
    expect(ɵoptionalNumber('0')).toBe(0);
    expect(ɵoptionalNumber(250)).toBe(250);
  });

  it('ɵnormalizeContent turns empty content into null', () => {
    expect(ɵnormalizeContent('')).toBeNull();
    expect(ɵnormalizeContent(undefined)).toBeNull();
    expect(ɵnormalizeContent(null)).toBeNull();
    expect(ɵnormalizeContent('Hint')).toBe('Hint');
  });
});
