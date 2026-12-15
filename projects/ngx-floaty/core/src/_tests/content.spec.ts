import {
  ApplicationRef,
  Component,
  inject,
  InjectionToken,
  Injector,
  input,
  OnDestroy,
  TemplateRef,
  viewChild,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ContentRenderer, type ContentState } from '../internal/content';

const GREETING = new InjectionToken<string>('GREETING');

@Component({
  template: `
    <ng-template
      #greeting
      let-name="name"
      let-close="close"
    >
      <span>Hello {{ name }}</span>
      <button
        type="button"
        (click)="close()"
      >
        Close
      </button>
    </ng-template>
  `,
})
class TemplateHost {
  readonly greeting = viewChild.required<TemplateRef<unknown>>('greeting');
}

@Component({
  selector: 'floaty-test-card',
  template: `<p>{{ greeting }} {{ title() }}</p>`,
})
class Card implements OnDestroy {
  static destroyed = 0;
  readonly title = input('');
  readonly greeting = inject(GREETING, { optional: true }) ?? '';

  ngOnDestroy(): void {
    Card.destroyed++;
  }
}

describe('ContentRenderer', () => {
  let host: HTMLElement;
  let arrow: HTMLElement;
  let close: ReturnType<typeof vi.fn<() => void>>;
  let renderer: ContentRenderer;

  function state(content: ContentState['content'], extra: Partial<ContentState> = {}): ContentState {
    return { content, context: undefined, inputs: undefined, ...extra };
  }

  function template(): TemplateRef<unknown> {
    const fixture = TestBed.createComponent(TemplateHost);
    fixture.detectChanges();
    return fixture.componentInstance.greeting();
  }

  beforeEach(() => {
    host = document.createElement('div');
    arrow = document.createElement('div');
    arrow.setAttribute('data-floaty-arrow', '');
    host.append(arrow);
    document.body.append(host);
    close = vi.fn<() => void>();
    renderer = new ContentRenderer(host, TestBed.inject(Injector), close);
  });

  afterEach(() => {
    renderer.destroy();
    document.body.replaceChildren();
    Card.destroyed = 0;
  });

  describe('text', () => {
    it('renders text as text, never as HTML, before the arrow', () => {
      renderer.render(state('<b>bold</b>'));

      expect(host.textContent).toBe('<b>bold</b>');
      expect(host.querySelector('b')).toBeNull();
      expect(host.lastChild).toBe(arrow);
    });

    it('updates the text node in place', () => {
      renderer.render(state('First'));
      const node = host.firstChild;

      renderer.render(state('Second'));

      expect(host.firstChild).toBe(node);
      expect(host.textContent).toBe('Second');
    });
  });

  describe('template', () => {
    it('renders with the context and close()', () => {
      renderer.render(state(template(), { context: { name: 'Ada' } }));

      expect(host.querySelector('span')?.textContent).toBe('Hello Ada');
      expect(host.lastChild).toBe(arrow);

      host.querySelector('button')?.click();
      expect(close).toHaveBeenCalledOnce();
    });

    it('updates the context in place without mutating it', () => {
      const greeting = template();
      const context = { name: 'Ada' };
      renderer.render(state(greeting, { context }));
      const span = host.querySelector('span');

      renderer.render(state(greeting, { context: { name: 'Grace' } }));

      expect(host.querySelector('span')).toBe(span);
      expect(span?.textContent).toBe('Hello Grace');
      expect(context).toEqual({ name: 'Ada' });
    });

    it('removes the view when switching to text', () => {
      const appRef = TestBed.inject(ApplicationRef);
      const views = appRef.viewCount;
      renderer.render(state(template()));
      expect(appRef.viewCount).toBe(views + 1);

      renderer.render(state('Plain'));

      expect(host.textContent).toBe('Plain');
      expect(appRef.viewCount).toBe(views);
    });
  });

  describe('component', () => {
    it('renders with inputs and updates them in place', () => {
      renderer.render(state(Card, { inputs: { title: 'First' } }));
      const card = host.querySelector('floaty-test-card');
      expect(card?.textContent?.trim()).toBe('First');

      renderer.render(state(Card, { inputs: { title: 'Second' } }));

      expect(host.querySelector('floaty-test-card')).toBe(card);
      expect(card?.textContent?.trim()).toBe('Second');
    });

    it('creates the component with the given injector', () => {
      const injector = Injector.create({
        providers: [{ provide: GREETING, useValue: 'Hi' }],
        parent: TestBed.inject(Injector),
      });
      renderer = new ContentRenderer(host, injector, close);

      renderer.render(state(Card, { inputs: { title: 'Ada' } }));

      expect(host.querySelector('floaty-test-card')?.textContent?.trim()).toBe('Hi Ada');
    });
  });

  describe('destroy', () => {
    it('destroys the content, removes its nodes and is idempotent', () => {
      renderer.render(state(Card));

      renderer.destroy();
      renderer.destroy();

      expect(Card.destroyed).toBe(1);
      expect(host.querySelector('floaty-test-card')).toBeNull();
      expect(host.childNodes).toHaveLength(1);
    });

    it('renders again after destroy', () => {
      renderer.render(state('Hint'));
      renderer.destroy();

      renderer.render(state('Hint'));

      expect(host.textContent).toBe('Hint');
    });
  });
});
