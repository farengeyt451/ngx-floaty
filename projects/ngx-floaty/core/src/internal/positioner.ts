import {
  arrow,
  autoUpdate,
  computePosition,
  flip,
  hide,
  limitShift,
  offset,
  shift,
  size,
  type Middleware,
  type Placement,
  type Side,
} from '@floating-ui/dom';

import type { Nullable } from '../utility-types';
import { ARROW_PADDING, VIEWPORT_PADDING } from './constants';

export interface PositionerOptions {
  placement: Placement;
  offset: number;
  arrow: Nullable<HTMLElement>;
}

const OPPOSITE_SIDE: Record<Side, Side> = { top: 'bottom', right: 'left', bottom: 'top', left: 'right' };

/**
 * Positions `root` (the top-layer element) against `reference` with `strategy: 'fixed'`, and writes
 * placement data to `box` (the styled element inside `root`):
 * - `data-side`, `data-align`, `data-reference-hidden` on `box`;
 * - `--floaty-transform-origin`, `--floaty-available-width/height`, `--floaty-anchor-width/height` on `root`.
 */
export class Positioner {
  private cleanup: Nullable<() => void> = null;
  private options: Nullable<PositionerOptions> = null;

  constructor(
    private readonly reference: Element,
    private readonly root: HTMLElement,
    private readonly box: HTMLElement
  ) {}

  start(options: PositionerOptions): void {
    this.stop();
    this.options = options;
    this.cleanup = autoUpdate(this.reference, this.root, () => void this.update());
  }

  setOptions(options: PositionerOptions): void {
    this.options = options;
    if (this.cleanup) void this.update();
  }

  stop(): void {
    this.cleanup?.();
    this.cleanup = null;
  }

  async update(): Promise<void> {
    const options = this.options;
    if (!options) return;

    const { x, y, placement, middlewareData } = await computePosition(this.reference, this.root, {
      placement: options.placement,
      strategy: 'fixed',
      middleware: this.middleware(options),
    });
    // Stopped or reconfigured while computing: this result is stale.
    if (!this.cleanup || this.options !== options) return;

    const dpr = this.root.ownerDocument.defaultView?.devicePixelRatio ?? 1;
    const round = (value: number) => Math.round(value * dpr) / dpr;
    this.root.style.transform = `translate(${round(x)}px, ${round(y)}px)`;

    const [side, align = 'center'] = placement.split('-') as [Side, string?];
    this.box.dataset['side'] = side;
    this.box.dataset['align'] = align;
    this.box.toggleAttribute('data-reference-hidden', !!middlewareData.hide?.referenceHidden);

    const arrowData = middlewareData.arrow;
    if (options.arrow && arrowData) {
      const staticSide = OPPOSITE_SIDE[side];
      const vertical = side === 'top' || side === 'bottom';
      const depth = vertical ? options.arrow.offsetHeight : options.arrow.offsetWidth;
      Object.assign(options.arrow.style, {
        left: arrowData.x != null ? `${arrowData.x - this.box.clientLeft}px` : '',
        top: arrowData.y != null ? `${arrowData.y - this.box.clientTop}px` : '',
        right: '',
        bottom: '',
        [staticSide]: `${-depth / 2}px`,
      });
    }

    this.root.style.setProperty('--floaty-transform-origin', transformOrigin(side, align, arrowData, options.arrow));
  }

  private middleware(options: PositionerOptions): Middleware[] {
    const flipMiddleware = flip({
      crossAxis: 'alignment',
      fallbackAxisSideDirection: 'end',
      padding: VIEWPORT_PADDING,
    });
    const shiftMiddleware = shift({ padding: VIEWPORT_PADDING, limiter: limitShift() });
    const aligned = options.placement.includes('-');

    return [
      offset(options.offset),
      // Floating UI docs: flip first for `-start`/`-end` placements, shift first otherwise.
      ...(aligned ? [flipMiddleware, shiftMiddleware] : [shiftMiddleware, flipMiddleware]),
      size({
        padding: VIEWPORT_PADDING,
        apply: ({ availableWidth, availableHeight, rects }) => {
          const style = this.root.style;
          style.setProperty('--floaty-available-width', `${Math.max(0, availableWidth)}px`);
          style.setProperty('--floaty-available-height', `${Math.max(0, availableHeight)}px`);
          style.setProperty('--floaty-anchor-width', `${rects.reference.width}px`);
          style.setProperty('--floaty-anchor-height', `${rects.reference.height}px`);
        },
      }),
      ...(options.arrow ? [arrow({ element: options.arrow, padding: ARROW_PADDING })] : []),
      hide(),
    ];
  }
}

function transformOrigin(
  side: Side,
  align: string,
  arrowData: { x?: number; y?: number } | undefined,
  arrowElement: Nullable<HTMLElement>
): string {
  const vertical = side === 'top' || side === 'bottom';
  const edge = OPPOSITE_SIDE[side];
  let along = align === 'start' ? '0%' : align === 'end' ? '100%' : '50%';

  if (arrowElement && arrowData) {
    const center = vertical
      ? (arrowData.x ?? 0) + arrowElement.offsetWidth / 2
      : (arrowData.y ?? 0) + arrowElement.offsetHeight / 2;
    along = `${center}px`;
  }

  return vertical ? `${along} ${edge}` : `${edge} ${along}`;
}
