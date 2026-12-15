import {
  afterNextRender,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  Injector,
  signal,
  untracked,
  type ModelSignal,
  type OutputEmitterRef,
  type Signal,
} from '@angular/core';

import type { FloatyRef } from './floaty-ref';
import { FloatyService } from './floaty.service';
import type { FloatyContent, FloatyKind, FloatyOpenChangeEvent, FloatyOptions } from './types';
import type { Nillable, Nullable } from './utility-types';

export type ɵFloatyDirectiveOptions = Omit<FloatyOptions, 'kind' | 'onOpenChange' | 'onShown' | 'onHidden'>;

export interface ɵFloatyDirectiveBindings {
  options: () => ɵFloatyDirectiveOptions;
  open: ModelSignal<boolean>;
  beforeToggle: OutputEmitterRef<FloatyOpenChangeEvent>;
  shown: OutputEmitterRef<void>;
  hidden: OutputEmitterRef<void>;
}

/**
 * Shared logic of the floaty directives: creates the `FloatyRef` for the host element after the first render
 * (so nothing runs on the server), keeps its options in sync with the inputs, and syncs the `open` model.
 * Must be created in an injection context. Not part of the public API.
 */
export class ɵFloatyController {
  private readonly refSignal = signal<Nullable<FloatyRef>>(null);

  readonly ref: Signal<Nullable<FloatyRef>> = this.refSignal.asReadonly();
  readonly isOpen = computed(() => this.ref()?.isOpen() ?? false);

  constructor(kind: FloatyKind, bindings: ɵFloatyDirectiveBindings) {
    const element: Element = inject(ElementRef).nativeElement;
    const injector = inject(Injector);
    const service = inject(FloatyService);

    const options = computed<Omit<FloatyOptions, 'kind'>>(() => ({
      ...bindings.options(),
      onOpenChange: event => {
        bindings.beforeToggle.emit(event);
        bindings.open.set(event.canceled ? !event.open : event.open);
      },
      onShown: () => bindings.shown.emit(),
      onHidden: () => bindings.hidden.emit(),
    }));

    afterNextRender(() => {
      this.refSignal.set(service.create(element, { kind, ...untracked(options) }, injector));
    });

    effect(() => {
      const ref = this.ref();
      const current = options();
      if (ref) untracked(() => ref.setOptions(current));
    });

    effect(() => {
      const wanted = bindings.open();
      const ref = this.ref();
      if (!ref) return;
      untracked(() => {
        if (wanted === ref.isOpen()) return;
        if (wanted) {
          ref.open();
        } else {
          ref.close();
        }
        // Canceled, disabled or without content: report the actual state back to the model.
        if (ref.isOpen() !== wanted) bindings.open.set(ref.isOpen());
      });
    });

    inject(DestroyRef).onDestroy(() => this.refSignal()?.destroy());
  }

  open(): void {
    this.ref()?.open();
  }

  close(): void {
    this.ref()?.close();
  }

  toggle(): void {
    this.ref()?.toggle();
  }

  update(): void {
    this.ref()?.update();
  }
}

/** For optional boolean inputs: absent stays `undefined` so the global config applies. */
export function ɵoptionalBoolean(value: unknown): boolean | undefined {
  if (value == null) return undefined;
  return value !== false && value !== 'false';
}

/** For optional number inputs: absent or empty stays `undefined` so the global config applies. */
export function ɵoptionalNumber(value: unknown): number | undefined {
  if (value == null || value === '') return undefined;
  const number = Number(value);
  return Number.isNaN(number) ? undefined : number;
}

/** Empty string content (`<button floatyTooltip>`) disables the floaty. */
export function ɵnormalizeContent(value: Nillable<FloatyContent>): Nullable<FloatyContent> {
  return value === '' || value === undefined ? null : value;
}
