import { isPlatformBrowser } from '@angular/common';
import { CSP_NONCE, DOCUMENT, inject, Injectable, Injector, PLATFORM_ID, signal } from '@angular/core';

import { FLOATY_CONFIG } from './config';
import { FloatyRef } from './floaty-ref';
import { FloatyRefImpl } from './internal/floaty-ref-impl';
import { FloatyLayers } from './internal/layers';
import type { FloatyOptions } from './types';

export interface FloatyCloseAllOptions {
  /** Floaties to keep open, as refs or names. */
  exclude?: readonly (FloatyRef | string)[];
}

/** Creates floaties and gives access to them by optional name. */
@Injectable({ providedIn: 'root' })
export class FloatyService {
  private readonly injector = inject(Injector);
  private readonly document = inject(DOCUMENT);
  private readonly layers = inject(FloatyLayers);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly nonce = inject(CSP_NONCE, { optional: true });
  private readonly refs = signal<readonly FloatyRef[]>([]);
  private readonly names = new Map<string, FloatyRef>();

  /** All live floaties, in creation order. */
  readonly instances = this.refs.asReadonly();

  /**
   * Attaches a floaty to `reference`. `injector` provides the config (`provideFloaty`), is used for content
   * (templates, components) and to find a parent floaty; pass the injector of the component that owns the trigger.
   * On the server, returns an inert ref.
   */
  create(reference: Element, options: FloatyOptions, injector: Injector = this.injector): FloatyRef {
    if (options.name) this.assertNameFree(options.name);

    const ref = new FloatyRefImpl(reference, options, {
      document: this.document,
      injector,
      config: injector.get(FLOATY_CONFIG),
      layers: this.layers,
      browser: this.browser,
      nonce: this.nonce,
      onRename: (renamed, previous) => this.rename(renamed, previous),
      onDestroy: destroyed => this.remove(destroyed),
    });

    if (ref.name) this.names.set(ref.name, ref);
    this.refs.update(refs => [...refs, ref]);
    return ref;
  }

  get(name: string): FloatyRef | undefined {
    return this.names.get(name);
  }

  /** Returns `false` if no floaty has this name. */
  open(name: string): boolean {
    const ref = this.find(name);
    ref?.open();
    return !!ref;
  }

  /** Returns `false` if no floaty has this name. */
  close(name: string): boolean {
    const ref = this.find(name);
    ref?.close();
    return !!ref;
  }

  closeAll({ exclude = [] }: FloatyCloseAllOptions = {}): void {
    const keep = new Set(exclude.map(item => (typeof item === 'string' ? this.names.get(item) : item)));
    for (const ref of this.refs()) {
      if (!keep.has(ref)) ref.close();
    }
  }

  private find(name: string): FloatyRef | undefined {
    const ref = this.names.get(name);
    if (!ref && (typeof ngDevMode === 'undefined' || ngDevMode)) console.warn(`ngx-floaty: no floaty named "${name}".`);
    return ref;
  }

  private assertNameFree(name: string, owner?: FloatyRef): void {
    const existing = this.names.get(name);
    if (existing && existing !== owner && (typeof ngDevMode === 'undefined' || ngDevMode)) {
      throw new Error(`ngx-floaty: a floaty named "${name}" already exists. Names must be unique.`);
    }
  }

  private rename(ref: FloatyRef, previous: string | undefined): void {
    if (ref.name) this.assertNameFree(ref.name, ref);
    if (previous && this.names.get(previous) === ref) this.names.delete(previous);
    if (ref.name) this.names.set(ref.name, ref);
  }

  private remove(ref: FloatyRef): void {
    if (ref.name && this.names.get(ref.name) === ref) this.names.delete(ref.name);
    this.refs.update(refs => refs.filter(item => item !== ref));
  }
}
