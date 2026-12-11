import { BASE_STYLES } from '../internal/constants';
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
} from '../internal/dom';

function html(markup: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = markup;
  return root;
}

/** jsdom has no Popover API; adds stubs that track the open state. */
function withPopoverApi(element: HTMLElement): {
  showPopover: ReturnType<typeof vi.fn>;
  hidePopover: ReturnType<typeof vi.fn>;
} {
  let open = false;
  const show = vi.fn(() => (open = true));
  const hide = vi.fn(() => (open = false));
  const matches = element.matches.bind(element);

  element.showPopover = show;
  element.hidePopover = hide;
  vi.spyOn(element, 'matches').mockImplementation(selector =>
    selector === ':popover-open' ? open : matches(selector)
  );

  return { showPopover: show, hidePopover: hide };
}

describe('nextId', () => {
  it('returns unique floaty ids', () => {
    const first = nextId();
    const second = nextId();

    expect(first).toMatch(/^floaty-\d+$/);
    expect(second).not.toBe(first);
  });
});

describe('isFocusVisible', () => {
  it('reports whether the element matches :focus-visible', () => {
    const element = document.createElement('button');
    const matches = vi.spyOn(element, 'matches').mockReturnValue(false);

    expect(isFocusVisible(element)).toBe(false);
    expect(matches).toHaveBeenCalledWith(':focus-visible');
  });

  it('treats focus as keyboard focus when :focus-visible is unsupported', () => {
    const element = document.createElement('button');
    vi.spyOn(element, 'matches').mockImplementation(() => {
      throw new SyntaxError('unknown pseudo-class');
    });

    expect(isFocusVisible(element)).toBe(true);
  });
});

describe('firstTabbable', () => {
  it('returns the first tabbable element in document order', () => {
    const root = html('<p>Text</p><a href="#">Link</a><button>Button</button>');

    expect(firstTabbable(root)?.textContent).toBe('Link');
  });

  it('skips elements that cannot receive keyboard focus', () => {
    const root = html(`
      <a>no href</a>
      <button disabled>disabled</button>
      <input type="hidden" />
      <span tabindex="-1">negative tabindex</span>
      <div inert><button>inert</button></div>
      <div contenteditable="false">not editable</div>
      <button id="target">target</button>
    `);

    expect(firstTabbable(root)?.id).toBe('target');
  });

  it('skips invisible elements when checkVisibility is supported', () => {
    const root = html('<button id="hidden">hidden</button><button id="visible">visible</button>');
    for (const button of Array.from(root.querySelectorAll('button'))) {
      button.checkVisibility = () => button.id === 'visible';
    }

    expect(firstTabbable(root)?.id).toBe('visible');
  });

  it('returns null when nothing is tabbable', () => {
    expect(firstTabbable(html('<p>Only text</p>'))).toBeNull();
  });
});

describe('addToken', () => {
  it('creates the attribute', () => {
    const element = document.createElement('button');

    addToken(element, 'aria-describedby', 'floaty-1');

    expect(element.getAttribute('aria-describedby')).toBe('floaty-1');
  });

  it('keeps existing tokens and skips duplicates', () => {
    const element = document.createElement('button');
    element.setAttribute('aria-describedby', '  hint   floaty-1 ');

    addToken(element, 'aria-describedby', 'floaty-1');
    addToken(element, 'aria-describedby', 'floaty-2');

    expect(element.getAttribute('aria-describedby')).toBe('hint floaty-1 floaty-2');
  });
});

describe('removeToken', () => {
  it('removes only the given token', () => {
    const element = document.createElement('button');
    element.setAttribute('aria-describedby', 'hint floaty-1 error');

    removeToken(element, 'aria-describedby', 'floaty-1');

    expect(element.getAttribute('aria-describedby')).toBe('hint error');
  });

  it('removes the attribute when no tokens are left', () => {
    const element = document.createElement('button');
    element.setAttribute('aria-describedby', 'floaty-1');

    removeToken(element, 'aria-describedby', 'floaty-1');

    expect(element.hasAttribute('aria-describedby')).toBe(false);
  });

  it('does nothing when the attribute is missing', () => {
    const element = document.createElement('button');

    removeToken(element, 'aria-describedby', 'floaty-1');

    expect(element.hasAttribute('aria-describedby')).toBe(false);
  });
});

describe('Popover API helpers', () => {
  it('detects the Popover API', () => {
    const root = document.createElement('div');
    expect(supportsPopover(root)).toBe(false);

    withPopoverApi(root);
    expect(supportsPopover(root)).toBe(true);
  });

  it('falls back to the hidden attribute without the Popover API', () => {
    const root = document.createElement('div');
    root.hidden = true;

    showPopover(root, document.createElement('button'));
    expect(root.hidden).toBe(false);

    hidePopover(root);
    expect(root.hidden).toBe(true);
  });

  it('shows the popover with the trigger as source', () => {
    const root = document.createElement('div');
    const trigger = document.createElement('button');
    const api = withPopoverApi(root);

    showPopover(root, trigger);

    expect(api.showPopover).toHaveBeenCalledWith({ source: trigger });
  });

  it('hides the popover only while it is open', () => {
    const root = document.createElement('div');
    const api = withPopoverApi(root);

    hidePopover(root);
    expect(api.hidePopover).not.toHaveBeenCalled();

    showPopover(root, document.createElement('button'));
    hidePopover(root);
    expect(api.hidePopover).toHaveBeenCalledTimes(1);
  });
});

describe('ensureBaseStyles', () => {
  // Each test uses its own document: styled documents are remembered for the lifetime of the module.
  const newDocument = () => document.implementation.createHTMLDocument();
  const styles = (doc: Document) => doc.head.querySelectorAll('style[data-floaty-styles]');

  it('adds the base styles to the document head once', () => {
    const doc = newDocument();

    ensureBaseStyles(doc, null);
    ensureBaseStyles(doc, null);

    expect(styles(doc)).toHaveLength(1);
    expect(styles(doc)[0].textContent).toBe(BASE_STYLES);
  });

  it('adds the styles to each document separately', () => {
    const first = newDocument();
    const second = newDocument();

    ensureBaseStyles(first, null);
    ensureBaseStyles(second, null);

    expect(styles(first)).toHaveLength(1);
    expect(styles(second)).toHaveLength(1);
  });

  it('applies the CSP nonce', () => {
    const doc = newDocument();

    ensureBaseStyles(doc, 'abc123');

    expect((styles(doc)[0] as HTMLStyleElement).nonce).toBe('abc123');
  });

  it('sets no nonce without one', () => {
    const doc = newDocument();

    ensureBaseStyles(doc, null);

    expect((styles(doc)[0] as HTMLStyleElement).nonce).toBeFalsy();
  });
});
