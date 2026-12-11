import type { Nullable } from '../utility-types';
import { BASE_STYLES, TABBABLE } from './constants';

let lastId = 0;

const styledDocuments = new WeakSet<Document>();

function getAttribute(element: Element, attribute: string): string[] {
  return (element.getAttribute(attribute) ?? '').split(/\s+/);
}

export function nextId(): string {
  return `floaty-${++lastId}`;
}

/** Keyboard focus only; touch and mouse focus don't match `:focus-visible`. */
export function isFocusVisible(element: Element): boolean {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
}

export function firstTabbable(root: Element): Nullable<HTMLElement> {
  for (const element of Array.from(root.querySelectorAll<HTMLElement>(TABBABLE))) {
    if (element.tabIndex < 0 || element.closest('[inert]')) continue;
    if (typeof element.checkVisibility === 'function' && !element.checkVisibility()) continue;

    return element;
  }
  return null;
}

export function addToken(element: Element, attribute: string, token: string): void {
  const tokens = new Set(getAttribute(element, attribute).filter(Boolean));

  tokens.add(token);

  element.setAttribute(attribute, [...tokens].join(' '));
}

export function removeToken(element: Element, attribute: string, token: string): void {
  const tokens = getAttribute(element, attribute).filter(t => t && t !== token);

  if (tokens.length) {
    element.setAttribute(attribute, tokens.join(' '));
  } else {
    element.removeAttribute(attribute);
  }
}

export function supportsPopover(element: HTMLElement): boolean {
  return typeof element.showPopover === 'function';
}

export function showPopover(root: HTMLElement, source: Element): void {
  if (!supportsPopover(root)) {
    root.hidden = false;
    return;
  }
  // `source` puts the popover after the trigger in focus order (Chrome 133+, Firefox 141+, Safari 18.4+);
  // older browsers ignore the option.
  (root.showPopover as (options?: { source?: Element }) => void)({ source });
}

export function hidePopover(root: HTMLElement): void {
  if (!supportsPopover(root)) {
    root.hidden = true;
    return;
  }
  if (root.matches(':popover-open')) root.hidePopover();
}

export function ensureBaseStyles(document: Document, nonce: Nullable<string>): void {
  if (styledDocuments.has(document)) return;

  styledDocuments.add(document);

  const style = document.createElement('style');
  style.setAttribute('data-floaty-styles', '');

  if (nonce) style.nonce = nonce;

  style.textContent = BASE_STYLES;
  document.head.append(style);
}
