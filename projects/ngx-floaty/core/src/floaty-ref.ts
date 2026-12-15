import type { Signal } from '@angular/core';

import type { FloatyKind, FloatyOpenChangeReason, FloatyOptions } from './types';
import type { Nullable } from './utility-types';

/**
 * Handle to one tooltip or popover. Create it with `FloatyService.create()`.
 *
 * Also provided as a DI token inside the floaty's content, so components can `inject(FloatyRef)`
 * to close it, and nested floaties find their parent.
 */
export abstract class FloatyRef {
  abstract readonly kind: FloatyKind;
  abstract readonly name: string | undefined;
  /** The trigger element the floaty is attached to and positioned against. */
  abstract readonly reference: Element;
  /** `true` from the start of opening until the start of closing. */
  abstract readonly isOpen: Signal<boolean>;
  /** The floating element while mounted: carries `role`, `id`, `data-state`, `data-side`, `data-align`. */
  abstract readonly element: Nullable<HTMLElement>;
  /** The floaty whose content contains this floaty's trigger, if any. */
  abstract readonly parent: Nullable<FloatyRef>;
  abstract readonly destroyed: boolean;

  /** Opens immediately, without delay. */
  abstract open(reason?: FloatyOpenChangeReason, event?: Nullable<Event>): void;
  abstract close(reason?: FloatyOpenChangeReason, event?: Nullable<Event>): void;
  abstract toggle(reason?: FloatyOpenChangeReason, event?: Nullable<Event>): void;
  /** Merges `options` into the current options. Content, context and inputs update in place while open. */
  abstract setOptions(options: Partial<Omit<FloatyOptions, 'kind'>>): void;
  /** Recomputes the position. Positioning also updates automatically on scroll, resize and layout shifts. */
  abstract update(): void;
  /** Removes listeners, the floating element and ARIA attributes. Idempotent. */
  abstract destroy(): void;
}
