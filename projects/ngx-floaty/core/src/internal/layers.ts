import { DOCUMENT, inject, Injectable } from '@angular/core';

import { FLOATY_CONFIG, resolveSkipDelay } from '../config';
import type { Nullable } from '../utility-types';
import type { FloatyRefImpl } from './floaty-ref-impl';

/**
 * Stack of open floaties: Esc closes the topmost one, outside presses close every popover that doesn't
 * contain the target, only one tooltip is open at a time, and tooltips opened shortly after another
 * one skip the delay. Document listeners exist only while something is open.
 */
@Injectable({ providedIn: 'root' })
export class FloatyLayers {
  private readonly document = inject(DOCUMENT);
  private readonly skipDelay = resolveSkipDelay(inject(FLOATY_CONFIG));
  private readonly stack: FloatyRefImpl[] = [];
  private lastTooltipClosedAt = -Infinity;
  private listening = false;

  opened(ref: FloatyRefImpl): void {
    this.remove(ref);
    this.stack.push(ref);

    if (ref.kind === 'tooltip') {
      for (const other of [...this.stack]) {
        if (other !== ref && other.kind === 'tooltip') other.close('programmatic');
      }
    }
    this.listen();
  }

  closed(ref: FloatyRefImpl): void {
    if (!this.remove(ref)) return;
    if (ref.kind === 'tooltip') this.lastTooltipClosedAt = performance.now();
    if (!this.stack.length) this.unlisten();
  }

  /** `0` while another tooltip is open or one closed within `skipDelayDuration`. */
  tooltipDelay(ref: FloatyRefImpl, delay: number): number {
    const otherOpen = this.stack.some(other => other !== ref && other.kind === 'tooltip');
    const recentlyClosed = performance.now() - this.lastTooltipClosedAt < this.skipDelay;
    return otherOpen || recentlyClosed ? 0 : delay;
  }

  private remove(ref: FloatyRefImpl): boolean {
    const index = this.stack.indexOf(ref);
    if (index >= 0) this.stack.splice(index, 1);
    return index >= 0;
  }

  // Capture phase, so a floaty above a CDK dialog closes before the dialog's own Esc handler on <body> runs.
  private readonly onKeydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const top = this.stack.at(-1);
    if (top?.handleEscape(event)) event.stopPropagation();
  };

  private readonly onPointerdown = (event: PointerEvent): void => {
    const target = (event.composedPath()[0] ?? event.target) as Nullable<Node>;
    if (!target) return;
    for (const ref of [...this.stack].reverse()) ref.handleOutsidePress(target, event);
  };

  private listen(): void {
    if (this.listening) return;
    this.listening = true;
    this.document.addEventListener('keydown', this.onKeydown, true);
    this.document.addEventListener('pointerdown', this.onPointerdown, true);
  }

  private unlisten(): void {
    if (!this.listening) return;
    this.listening = false;
    this.document.removeEventListener('keydown', this.onKeydown, true);
    this.document.removeEventListener('pointerdown', this.onPointerdown, true);
  }
}
