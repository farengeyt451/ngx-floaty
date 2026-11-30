import type { TemplateRef, Type } from '@angular/core';
import type { Placement } from '@floating-ui/dom';
import { Nullable } from '../utility-types';

export type FloatyKind = 'tooltip' | 'popover';

export type FloatyPlacement = Placement;

export type FloatyContent = string | TemplateRef<unknown> | Type<unknown>;

/** Context of template content: the user's context plus `close()`. */
export type FloatyTemplateContext<C extends object = object> = C & {
  close: () => void;
};

export type FloatyOpenChangeReason = 'hover' | 'focus' | 'press' | 'escape' | 'outside' | 'blur' | 'programmatic';

export interface FloatyOpenChangeEvent {
  readonly open: boolean;
  readonly reason: FloatyOpenChangeReason;
  readonly event: Nullable<Event>;
  readonly canceled: boolean;
  cancel(): void;
}

export interface FloatyOptions {
  content: Nullable<FloatyContent>;

  ariaLabel?: string;
  ariaLabelledby?: string;
  arrow?: boolean;
  autoFocus?: boolean;
  className?: string;
  closeDelay?: number;
  closeOnEscape?: boolean;
  closeOnOutsidePress?: boolean;
  context?: object;
  delayDuration?: number;
  disabled?: boolean;
  inputs?: Record<string, unknown>;
  kind: FloatyKind;
  name?: string;
  offset?: number;
  placement?: FloatyPlacement;
  restoreFocus?: boolean;

  onOpenChange?: (event: FloatyOpenChangeEvent) => void;
  onShown?: () => void;
  onHidden?: () => void;
}
