import { booleanAttribute, Directive, input, model, output } from '@angular/core';
import {
  ɵFloatyController,
  ɵnormalizeContent,
  ɵoptionalBoolean,
  ɵoptionalNumber,
  type FloatyOpenChangeEvent,
  type FloatyPlacement,
} from 'ngx-floaty/core';

/**
 * Short, non-interactive description of the host element. Opens on hover (after a delay) and keyboard focus;
 * closes on pointer leave, blur, Esc, and when the host is activated. Never shown on touch.
 *
 * ```html
 * <button floatyTooltip="Save changes">Save</button>
 * ```
 */
@Directive({
  selector: '[floatyTooltip]',
  exportAs: 'floatyTooltip',
})
export class FloatyTooltip {
  /** Text, template or component. Empty or `null` disables the tooltip. */
  readonly content = input(null, { alias: 'floatyTooltip', transform: ɵnormalizeContent });
  readonly context = input<object | undefined>(undefined, { alias: 'floatyTooltipContext' });
  readonly inputs = input<Record<string, unknown> | undefined>(undefined, { alias: 'floatyTooltipInputs' });
  /** Name for `FloatyService` access. Must be unique. */
  readonly name = input<string | undefined>(undefined, { alias: 'floatyTooltipName' });
  readonly placement = input<FloatyPlacement | undefined>(undefined, { alias: 'floatyTooltipPlacement' });
  readonly offset = input(undefined, { alias: 'floatyTooltipOffset', transform: ɵoptionalNumber });
  readonly arrow = input(undefined, { alias: 'floatyTooltipArrow', transform: ɵoptionalBoolean });
  readonly disabled = input(false, { alias: 'floatyTooltipDisabled', transform: booleanAttribute });
  /** Classes added to the floating element. */
  readonly class = input<string | undefined>(undefined, { alias: 'floatyTooltipClass' });
  /** Hover delay before opening, in ms. Defaults to `provideFloaty({ tooltip: { delayDuration } })`. */
  readonly delay = input(undefined, { alias: 'floatyTooltipDelay', transform: ɵoptionalNumber });
  /** Delay before closing after the pointer leaves, in ms. */
  readonly closeDelay = input(undefined, { alias: 'floatyTooltipCloseDelay', transform: ɵoptionalNumber });

  readonly open = model(false, { alias: 'floatyTooltipOpen' });
  /** Before the tooltip opens or closes, with the reason. Call `event.cancel()` to keep the current state. */
  readonly beforeToggle = output<FloatyOpenChangeEvent>({ alias: 'floatyTooltipBeforeToggle' });
  /** After the open animations finished. */
  readonly shown = output<void>({ alias: 'floatyTooltipShown' });
  /** After the close animations finished and the element was removed. */
  readonly hidden = output<void>({ alias: 'floatyTooltipHidden' });

  private readonly controller = new ɵFloatyController('tooltip', {
    options: () => ({
      content: this.content(),
      context: this.context(),
      inputs: this.inputs(),
      name: this.name(),
      placement: this.placement(),
      offset: this.offset(),
      arrow: this.arrow(),
      disabled: this.disabled(),
      className: this.class(),
      delayDuration: this.delay(),
      closeDelay: this.closeDelay(),
    }),
    open: this.open,
    beforeToggle: this.beforeToggle,
    shown: this.shown,
    hidden: this.hidden,
  });

  /** The underlying ref, available after the first render in the browser. */
  readonly ref = this.controller.ref;
  readonly isOpen = this.controller.isOpen;

  show(): void {
    this.controller.open();
  }

  hide(): void {
    this.controller.close();
  }

  toggle(): void {
    this.controller.toggle();
  }

  /** Recomputes the position. */
  update(): void {
    this.controller.update();
  }
}
