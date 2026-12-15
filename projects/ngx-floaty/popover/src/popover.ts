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
 * Non-modal dialog with interactive content, opened by activating the host element or programmatically.
 * Esc and presses outside close it; focus moves in on open and back to the host on close.
 *
 * ```html
 * <button [floatyPopover]="menu" [(floatyPopoverOpen)]="menuOpen">Account</button>
 * <ng-template #menu let-close="close">
 *   <button (click)="close()">Sign out</button>
 * </ng-template>
 * ```
 */
@Directive({
  selector: '[floatyPopover]',
  exportAs: 'floatyPopover',
})
export class FloatyPopover {
  /** Template, component or text. Empty or `null` disables the popover. */
  readonly content = input(null, { alias: 'floatyPopover', transform: ɵnormalizeContent });
  /** Template context; `close` is added. */
  readonly context = input<object | undefined>(undefined, { alias: 'floatyPopoverContext' });
  readonly inputs = input<Record<string, unknown> | undefined>(undefined, { alias: 'floatyPopoverInputs' });
  /** Name for `FloatyService` access. Must be unique. */
  readonly name = input<string | undefined>(undefined, { alias: 'floatyPopoverName' });
  readonly placement = input<FloatyPlacement | undefined>(undefined, { alias: 'floatyPopoverPlacement' });
  readonly offset = input(undefined, { alias: 'floatyPopoverOffset', transform: ɵoptionalNumber });
  readonly arrow = input(undefined, { alias: 'floatyPopoverArrow', transform: ɵoptionalBoolean });
  readonly disabled = input(false, { alias: 'floatyPopoverDisabled', transform: booleanAttribute });
  /** Classes added to the floating element. */
  readonly class = input<string | undefined>(undefined, { alias: 'floatyPopoverClass' });
  /** Accessible name of the dialog. */
  readonly ariaLabel = input<string | undefined>(undefined, { alias: 'floatyPopoverAriaLabel' });
  /** Id of the element inside the content that names the dialog. */
  readonly ariaLabelledby = input<string | undefined>(undefined, { alias: 'floatyPopoverAriaLabelledby' });
  readonly closeOnEscape = input(undefined, { alias: 'floatyPopoverCloseOnEscape', transform: ɵoptionalBoolean });
  readonly closeOnOutsidePress = input(undefined, {
    alias: 'floatyPopoverCloseOnOutsidePress',
    transform: ɵoptionalBoolean,
  });
  /** Move focus into the popover on open. */
  readonly autoFocus = input(undefined, { alias: 'floatyPopoverAutoFocus', transform: ɵoptionalBoolean });
  /** Return focus to the host on close. */
  readonly restoreFocus = input(undefined, { alias: 'floatyPopoverRestoreFocus', transform: ɵoptionalBoolean });

  readonly open = model(false, { alias: 'floatyPopoverOpen' });
  /** Before the popover opens or closes, with the reason. Call `event.cancel()` to keep the current state. */
  readonly beforeToggle = output<FloatyOpenChangeEvent>({ alias: 'floatyPopoverBeforeToggle' });
  /** After the open animations finished. */
  readonly shown = output<void>({ alias: 'floatyPopoverShown' });
  /** After the close animations finished and the element was removed. */
  readonly hidden = output<void>({ alias: 'floatyPopoverHidden' });

  private readonly controller = new ɵFloatyController('popover', {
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
      ariaLabel: this.ariaLabel(),
      ariaLabelledby: this.ariaLabelledby(),
      closeOnEscape: this.closeOnEscape(),
      closeOnOutsidePress: this.closeOnOutsidePress(),
      autoFocus: this.autoFocus(),
      restoreFocus: this.restoreFocus(),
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
