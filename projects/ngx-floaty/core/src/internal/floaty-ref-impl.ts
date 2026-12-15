import { Injector, signal, type Signal } from '@angular/core';

import { resolveOptions, type FloatyConfig, type ResolvedFloatyOptions } from '../config';
import { FloatyRef } from '../floaty-ref';
import type { FloatyKind, FloatyOpenChangeEvent, FloatyOpenChangeReason, FloatyOptions } from '../types';
import type { Nullable } from '../utility-types';
import { waitForAnimations } from './animations';
import { KEEP_FOCUS_REASONS } from './constants';
import { ContentRenderer } from './content';
import {
  addToken,
  ensureBaseStyles,
  firstTabbable,
  hidePopover,
  isFocusVisible,
  nextId,
  removeToken,
  showPopover,
  supportsPopover,
} from './dom';
import type { FloatyLayers } from './layers';
import { Positioner, type PositionerOptions } from './positioner';

export interface FloatyRefDeps {
  document: Document;
  injector: Injector;
  config: FloatyConfig;
  layers: FloatyLayers;
  browser: boolean;
  nonce: Nullable<string>;
  onRename: (ref: FloatyRefImpl, previous: string | undefined) => void;
  onDestroy: (ref: FloatyRefImpl) => void;
}

type Phase = 'closed' | 'open' | 'closing';

export class FloatyRefImpl extends FloatyRef {
  readonly kind: FloatyKind;
  readonly parent: Nullable<FloatyRefImpl>;
  readonly isOpen: Signal<boolean>;

  private readonly openState = signal(false);
  private readonly id = nextId();
  private readonly contentInjector: Injector;
  private readonly children = new Set<FloatyRefImpl>();
  private readonly removeListeners: (() => void)[] = [];
  private raw: FloatyOptions;
  private options: ResolvedFloatyOptions;
  private phase: Phase = 'closed';
  private timer: Nullable<ReturnType<typeof setTimeout>> = null;
  // Incremented on every open, close and destroy; a finished animation wait acts only if it's unchanged.
  private transition = 0;
  private suppressHover = false;
  private isDestroyed = false;

  private root: Nullable<HTMLElement> = null;
  private box: Nullable<HTMLElement> = null;
  private arrowElement: Nullable<HTMLElement> = null;
  private content: Nullable<ContentRenderer> = null;
  private positioner: Nullable<Positioner> = null;

  constructor(
    readonly reference: Element,
    options: FloatyOptions,
    private readonly deps: FloatyRefDeps
  ) {
    super();
    this.kind = options.kind;
    this.raw = { ...options };
    this.options = resolveOptions(deps.config, this.raw);
    this.isOpen = this.openState.asReadonly();

    const parent = deps.injector.get(FloatyRef, null);
    this.parent = parent instanceof FloatyRefImpl ? parent : null;
    this.parent?.children.add(this);

    this.contentInjector = Injector.create({
      providers: [{ provide: FloatyRef, useValue: this }],
      parent: deps.injector,
    });

    if (deps.browser) this.attachTrigger();
  }

  get name(): string | undefined {
    return this.options.name;
  }

  get element(): Nullable<HTMLElement> {
    return this.box;
  }

  get destroyed(): boolean {
    return this.isDestroyed;
  }

  open(reason: FloatyOpenChangeReason = 'programmatic', event: Nullable<Event> = null): void {
    this.clearTimer();
    this.openNow(reason, event, false);
  }

  close(reason: FloatyOpenChangeReason = 'programmatic', event: Nullable<Event> = null): void {
    this.clearTimer();
    this.closeNow(reason, event);
  }

  toggle(reason: FloatyOpenChangeReason = 'programmatic', event: Nullable<Event> = null): void {
    if (this.phase === 'open') {
      this.close(reason, event);
    } else {
      this.open(reason, event);
    }
  }

  setOptions(options: Partial<Omit<FloatyOptions, 'kind'>>): void {
    if (this.isDestroyed) return;
    const previous = this.options;
    this.raw = { ...this.raw, ...options, kind: this.kind };
    this.options = resolveOptions(this.deps.config, this.raw);

    if (previous.name !== this.options.name) this.deps.onRename(this, previous.name);

    if (!this.canOpen()) {
      this.clearTimer();
      this.closeNow('programmatic', null);
      return;
    }
    if (!this.box || !this.content) return;

    if (
      previous.content !== this.options.content ||
      previous.context !== this.options.context ||
      previous.inputs !== this.options.inputs
    ) {
      this.renderContent();
    }
    if (previous.className !== this.options.className) this.applyClasses(this.box);
    if (previous.ariaLabel !== this.options.ariaLabel || previous.ariaLabelledby !== this.options.ariaLabelledby) {
      this.applyDialogLabel(this.box);
    }
    if (previous.arrow !== this.options.arrow) this.applyArrow(this.box);
    if (
      previous.placement !== this.options.placement ||
      previous.offset !== this.options.offset ||
      previous.arrow !== this.options.arrow
    ) {
      this.positioner?.setOptions(this.positionerOptions());
    }
  }

  update(): void {
    void this.positioner?.update();
  }

  destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.clearTimer();
    this.transition++;
    for (const remove of this.removeListeners) remove();
    this.removeListeners.length = 0;

    this.deps.layers.closed(this);
    this.parent?.children.delete(this);
    this.openState.set(false);
    this.unmount();
    this.cleanupReferenceAria();
    this.deps.onDestroy(this);
  }

  /** Called by `FloatyLayers` for the topmost layer. Returns whether the key was consumed. */
  handleEscape(event: KeyboardEvent): boolean {
    if (this.phase !== 'open' || !this.options.closeOnEscape) return false;
    this.close('escape', event);
    return true;
  }

  handleOutsidePress(target: Node, event: Event): void {
    if (this.kind !== 'popover' || this.phase !== 'open' || !this.options.closeOnOutsidePress) return;
    if (!this.contains(target)) this.close('outside', event);
  }

  /** Whether `node` is inside the trigger, the floating element, or any nested floaty. */
  contains(node: Node): boolean {
    if (this.reference.contains(node) || this.root?.contains(node)) return true;
    for (const child of this.children) {
      if (child.contains(node)) return true;
    }
    return false;
  }

  private canOpen(): boolean {
    return this.deps.browser && !this.isDestroyed && !this.options.disabled && this.options.content != null;
  }

  private scheduleOpen(reason: FloatyOpenChangeReason, event: Event, delay: number): void {
    this.clearTimer();
    if (this.phase === 'open' || !this.canOpen()) return;
    const instant = delay <= 0;
    if (instant) {
      this.openNow(reason, event, true);
    } else {
      this.timer = setTimeout(() => {
        this.timer = null;
        this.openNow(reason, event, false);
      }, delay);
    }
  }

  private scheduleClose(reason: FloatyOpenChangeReason, event: Event, delay: number): void {
    this.clearTimer();
    if (this.phase !== 'open') return;
    if (delay <= 0) {
      this.closeNow(reason, event);
    } else {
      this.timer = setTimeout(() => {
        this.timer = null;
        this.closeNow(reason, event);
      }, delay);
    }
  }

  private clearTimer(): void {
    if (this.timer === null) return;
    clearTimeout(this.timer);
    this.timer = null;
  }

  private openNow(reason: FloatyOpenChangeReason, event: Nullable<Event>, instant: boolean): void {
    if (this.phase === 'open' || !this.canOpen()) return;
    if (!this.emit(true, reason, event)) return;

    const wasClosing = this.phase === 'closing';
    if (!wasClosing) this.mount();
    const root = this.root!;
    const box = this.box!;

    this.phase = 'open';
    this.openState.set(true);
    box.dataset['state'] = 'open';
    box.toggleAttribute('data-instant', instant);
    root.dir = this.deps.document.defaultView?.getComputedStyle(this.reference).direction ?? '';

    if (!wasClosing) {
      showPopover(root, this.reference);
      this.positioner!.start(this.positionerOptions());
      this.warnFocusableTooltip(box);
    }
    this.setReferenceAria(true);
    this.deps.layers.opened(this);
    if (this.kind === 'popover' && this.options.autoFocus) {
      (firstTabbable(box) ?? box).focus({ preventScroll: true });
    }

    const transition = ++this.transition;
    void waitForAnimations(box).then(() => {
      if (transition === this.transition && this.phase === 'open') this.options.onShown?.();
    });
  }

  private closeNow(reason: FloatyOpenChangeReason, event: Nullable<Event>): void {
    if (this.phase !== 'open') return;
    if (!this.emit(false, reason, event)) return;

    const box = this.box!;
    const restoreFocus =
      this.kind === 'popover' && this.options.restoreFocus && !KEEP_FOCUS_REASONS.has(reason) && this.focusInside();

    this.phase = 'closing';
    this.openState.set(false);
    box.dataset['state'] = 'closed';
    box.removeAttribute('data-instant');
    this.setReferenceAria(false);
    this.deps.layers.closed(this);
    for (const child of this.children) child.close('programmatic');
    if (restoreFocus) (this.reference as HTMLElement).focus?.({ preventScroll: true });

    const transition = ++this.transition;
    void waitForAnimations(box).then(() => {
      if (transition !== this.transition || this.phase !== 'closing') return;
      this.unmount();
      this.options.onHidden?.();
    });
  }

  private emit(open: boolean, reason: FloatyOpenChangeReason, event: Nullable<Event>): boolean {
    let canceled = false;
    const change: FloatyOpenChangeEvent = {
      open,
      reason,
      event,
      get canceled() {
        return canceled;
      },
      cancel: () => {
        canceled = true;
      },
    };
    this.options.onOpenChange?.(change);
    return !canceled;
  }

  private focusInside(): boolean {
    const active = this.deps.document.activeElement;
    return !active || active === this.deps.document.body || !!this.root?.contains(active);
  }

  private mount(): void {
    const document = this.deps.document;
    ensureBaseStyles(document, this.deps.nonce);

    const root = document.createElement('div');
    root.setAttribute('data-floaty-root', '');
    if (supportsPopover(root)) {
      root.popover = 'manual';
    } else {
      root.hidden = true;
    }

    const box = document.createElement('div');
    box.id = this.id;
    box.setAttribute('data-floaty', this.kind);
    box.dataset['state'] = 'closed';
    if (this.kind === 'tooltip') {
      box.setAttribute('role', 'tooltip');
    } else {
      box.setAttribute('role', 'dialog');
      box.tabIndex = -1;
      this.applyDialogLabel(box);
    }
    this.applyClasses(box);
    this.applyArrow(box);

    root.append(box);
    document.body.append(root);
    this.root = root;
    this.box = box;

    if (this.kind === 'tooltip') {
      root.addEventListener('pointerenter', this.onFloatingPointerEnter);
      root.addEventListener('pointerleave', this.onPointerLeave);
    } else {
      root.addEventListener('focusout', this.onPopoverFocusOut);
    }

    this.content = new ContentRenderer(box, this.contentInjector, () => this.close());
    this.renderContent();
    this.positioner = new Positioner(this.reference, root, box);
  }

  private unmount(): void {
    this.positioner?.stop();
    this.content?.destroy();
    if (this.root) {
      hidePopover(this.root);
      this.root.remove();
    }
    this.positioner = null;
    this.content = null;
    this.root = null;
    this.box = null;
    this.arrowElement = null;
    this.phase = 'closed';
  }

  private renderContent(): void {
    const { content, context, inputs } = this.options;
    if (content == null) return;
    this.content?.render({ content, context, inputs });
  }

  private applyClasses(box: HTMLElement): void {
    box.className = ['floaty', `floaty-${this.kind}`, this.options.className].join(' ').trim();
  }

  private applyDialogLabel(box: HTMLElement): void {
    setOptionalAttribute(box, 'aria-label', this.options.ariaLabel);
    setOptionalAttribute(box, 'aria-labelledby', this.options.ariaLabelledby);
  }

  private applyArrow(box: HTMLElement): void {
    if (this.options.arrow && !this.arrowElement) {
      const arrow = this.deps.document.createElement('div');
      arrow.setAttribute('data-floaty-arrow', '');
      arrow.className = 'floaty-arrow';
      box.append(arrow);
      this.arrowElement = arrow;
    } else if (!this.options.arrow && this.arrowElement) {
      this.arrowElement.remove();
      this.arrowElement = null;
    }
  }

  private positionerOptions(): PositionerOptions {
    return { placement: this.options.placement, offset: this.options.offset, arrow: this.arrowElement };
  }

  private warnFocusableTooltip(box: HTMLElement): void {
    if (this.kind === 'tooltip' && (typeof ngDevMode === 'undefined' || ngDevMode) && firstTabbable(box)) {
      console.warn(
        'ngx-floaty: tooltip content contains focusable elements, which keyboard users cannot reach. Use a popover.'
      );
    }
  }

  private attachTrigger(): void {
    const reference = this.reference;
    if (this.kind === 'tooltip') {
      this.listen(reference, 'pointerenter', this.onTooltipPointerEnter);
      this.listen(reference, 'pointerleave', this.onPointerLeave);
      this.listen(reference, 'focusin', this.onTooltipFocusIn);
      this.listen(reference, 'focusout', this.onTooltipFocusOut);
      this.listen(reference, 'pointerdown', this.onTooltipPress);
      this.listen(reference, 'keydown', this.onTooltipPress);
    } else {
      reference.setAttribute('aria-haspopup', 'dialog');
      reference.setAttribute('aria-expanded', 'false');
      this.listen(reference, 'click', this.onPopoverClick);
      this.listen(reference, 'focusout', this.onPopoverFocusOut);
    }
  }

  private listen<E extends Event>(target: EventTarget, type: string, handler: (event: E) => void): void {
    const listener = handler as EventListener;
    target.addEventListener(type, listener);
    this.removeListeners.push(() => target.removeEventListener(type, listener));
  }

  private setReferenceAria(open: boolean): void {
    if (this.kind === 'tooltip') {
      if (open) {
        addToken(this.reference, 'aria-describedby', this.id);
      } else {
        removeToken(this.reference, 'aria-describedby', this.id);
      }
    } else {
      this.reference.setAttribute('aria-expanded', String(open));
      setOptionalAttribute(this.reference, 'aria-controls', open ? this.id : undefined);
    }
  }

  private cleanupReferenceAria(): void {
    if (!this.deps.browser) return;
    if (this.kind === 'tooltip') {
      removeToken(this.reference, 'aria-describedby', this.id);
    } else {
      for (const attribute of ['aria-haspopup', 'aria-expanded', 'aria-controls']) {
        this.reference.removeAttribute(attribute);
      }
    }
  }

  private readonly onTooltipPointerEnter = (event: PointerEvent): void => {
    if (event.pointerType === 'touch' || this.suppressHover) return;
    this.scheduleOpen('hover', event, this.deps.layers.tooltipDelay(this, this.options.delayDuration));
  };

  private readonly onPointerLeave = (event: PointerEvent): void => {
    if (event.pointerType === 'touch') return;
    const next = event.relatedTarget;
    if (next instanceof Node && this.contains(next)) return;
    this.suppressHover = false;
    if (this.phase === 'open') {
      this.scheduleClose('hover', event, this.options.closeDelay);
    } else {
      this.clearTimer();
    }
  };

  private readonly onFloatingPointerEnter = (): void => {
    if (this.phase === 'open') this.clearTimer();
  };

  private readonly onTooltipFocusIn = (event: FocusEvent): void => {
    if (event.target instanceof Element && isFocusVisible(event.target)) this.scheduleOpen('focus', event, 0);
  };

  private readonly onTooltipFocusOut = (event: FocusEvent): void => {
    this.scheduleClose('blur', event, 0);
  };

  private readonly onTooltipPress = (event: Event): void => {
    if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return;
    if (event.type === 'pointerdown') this.suppressHover = true;
    this.clearTimer();
    this.closeNow('press', event);
  };

  private readonly onPopoverClick = (event: MouseEvent): void => {
    if (this.phase === 'open') {
      this.close('press', event);
    } else {
      this.open('press', event);
    }
  };

  private readonly onPopoverFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget;
    if (this.phase === 'open' && next instanceof Node && !this.contains(next)) this.close('blur', event);
  };
}

function setOptionalAttribute(element: Element, name: string, value: string | undefined): void {
  if (value) {
    element.setAttribute(name, value);
  } else {
    element.removeAttribute(name);
  }
}
