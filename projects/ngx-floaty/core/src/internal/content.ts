import {
  ApplicationRef,
  ComponentRef,
  createComponent,
  EmbeddedViewRef,
  EnvironmentInjector,
  Injector,
  TemplateRef,
  Type,
} from '@angular/core';

import type { FloatyContent } from '../types';
import type { Nullable } from '../utility-types';

export interface ContentState {
  content: FloatyContent;
  context: object | undefined;
  inputs: Record<string, unknown> | undefined;
}

/**
 * Renders floaty content into `host`, before the arrow if there is one. Views are attached to
 * `ApplicationRef` so they take part in change detection, and created with the floaty's own injector.
 */
export class ContentRenderer {
  private current: Nullable<FloatyContent> = null;
  private text: Nullable<Text> = null;
  private view: Nullable<EmbeddedViewRef<object>> = null;
  private component: Nullable<ComponentRef<unknown>> = null;

  constructor(
    private readonly host: HTMLElement,
    private readonly injector: Injector,
    private readonly close: () => void
  ) {}

  render(state: ContentState): void {
    const { content } = state;

    if (content === this.current || (typeof content === 'string' && this.text)) {
      this.current = content;
      this.updateInPlace(state);
      return;
    }

    this.destroy();
    this.current = content;

    if (typeof content === 'string') {
      this.text = this.host.ownerDocument.createTextNode(content);
      this.insert([this.text]);
    } else if (content instanceof TemplateRef) {
      const view = (content as TemplateRef<object>).createEmbeddedView(
        this.templateContext(state.context),
        this.injector
      );
      this.view = view;
      this.appRef.attachView(view);
      this.insert(view.rootNodes);
      view.detectChanges();
    } else {
      this.component = createComponent(content as Type<unknown>, {
        environmentInjector: this.injector.get(EnvironmentInjector),
        elementInjector: this.injector,
      });
      this.setInputs(state.inputs);
      this.appRef.attachView(this.component.hostView);
      this.insert([this.component.location.nativeElement]);
      this.component.changeDetectorRef.detectChanges();
    }
  }

  /** Idempotent. */
  destroy(): void {
    const nodes: Node[] = this.view
      ? this.view.rootNodes
      : this.component
        ? [this.component.location.nativeElement]
        : [];
    if (this.text) nodes.push(this.text);
    this.view?.destroy();
    this.component?.destroy();
    for (const node of nodes) node.parentNode?.removeChild(node);
    this.current = null;
    this.text = null;
    this.view = null;
    this.component = null;
  }

  private updateInPlace(state: ContentState): void {
    if (this.text) {
      this.text.data = state.content as string;
    } else if (this.view) {
      this.view.context = this.templateContext(state.context);
      this.view.detectChanges();
    } else if (this.component) {
      this.setInputs(state.inputs);
      this.component.changeDetectorRef.detectChanges();
    }
  }

  private templateContext(context: object | undefined): object {
    return { ...context, close: this.close };
  }

  private setInputs(inputs: Record<string, unknown> | undefined): void {
    for (const [name, value] of Object.entries(inputs ?? {})) {
      this.component?.setInput(name, value);
    }
  }

  private insert(nodes: Node[]): void {
    const arrow = this.host.querySelector(':scope > [data-floaty-arrow]');
    for (const node of nodes) this.host.insertBefore(node, arrow);
  }

  private get appRef(): ApplicationRef {
    return this.injector.get(ApplicationRef);
  }
}
