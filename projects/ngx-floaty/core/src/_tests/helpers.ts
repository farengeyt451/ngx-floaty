export function createTrigger(text = 'Trigger'): HTMLButtonElement {
  const button = document.createElement('button');
  button.textContent = text;
  document.body.append(button);
  return button;
}

export function pointer(target: Element, type: string, pointerType = 'mouse', init: PointerEventInit = {}): void {
  const bubbles = type !== 'pointerenter' && type !== 'pointerleave';
  target.dispatchEvent(new PointerEvent(type, { pointerType, bubbles, composed: true, ...init }));
}

export function key(target: Element, key: string): void {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

/**
 * Focuses `target` as keyboard (`visible`) or pointer focus. jsdom's `:focus-visible` heuristic doesn't follow
 * synthetic events reliably, so the result is fixed here; real behavior is covered by browser tests.
 */
export function focusAs(target: HTMLElement, visible: boolean): void {
  const matches = target.matches.bind(target);
  vi.spyOn(target, 'matches').mockImplementation(selector =>
    selector === ':focus-visible' ? visible : matches(selector)
  );
  target.focus();
}

/** Lets pending promise callbacks (animation waits, positioning) run. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

export function floatyRoots(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-floaty-root]'));
}
