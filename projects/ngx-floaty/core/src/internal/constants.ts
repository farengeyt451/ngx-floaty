/** Selectors for elements that can receive keyboard focus; see `firstTabbable()`. */
export const TABBABLE = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'audio[controls]',
  'video[controls]',
  'summary',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]',
].join(',');

// Author styles in `:where()` beat the UA `[popover]` styles while staying easy to override.
export const BASE_STYLES = `
:where([data-floaty-root]) {
  position: fixed;
  inset: auto;
  top: 0;
  left: 0;
  margin: 0;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  overflow: visible;
  width: max-content;
  max-width: none;
}
:where([data-floaty]) {
  position: relative;
}
:where([data-floaty-arrow]) {
  position: absolute;
}
`;

/** Upper bound so a broken or very long animation cannot keep an element mounted; see `waitForAnimations()`. */
export const MAX_ANIMATION_WAIT_MS = 2000;
