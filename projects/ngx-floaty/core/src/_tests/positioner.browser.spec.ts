import { Positioner, type PositionerOptions } from '../internal/positioner';

describe('Positioner (browser)', () => {
  let reference: HTMLElement;
  let root: HTMLElement;
  let box: HTMLElement;
  let positioner: Positioner;

  function place(styles: Partial<CSSStyleDeclaration>): void {
    Object.assign(reference.style, styles);
  }

  function start(options: Partial<PositionerOptions> = {}): void {
    positioner.start({ placement: 'bottom', offset: 10, arrow: null, ...options });
  }

  function translate(): { x: number; y: number } {
    const [, x, y] = /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(root.style.transform) ?? [];
    return { x: Number(x), y: Number(y) };
  }

  beforeEach(() => {
    reference = document.createElement('div');
    root = document.createElement('div');
    box = document.createElement('div');
    Object.assign(root.style, { position: 'fixed', top: '0', left: '0' });
    Object.assign(box.style, { position: 'relative', width: '80px', height: '30px' });
    root.append(box);
    document.body.append(reference, root);
    place({ position: 'fixed', top: '200px', left: '200px', width: '100px', height: '40px' });
    positioner = new Positioner(reference, root, box);
  });

  afterEach(() => {
    positioner.stop();
    document.body.replaceChildren();
  });

  it('centers below the reference with the offset', async () => {
    start();

    await vi.waitFor(() => expect(box.dataset['side']).toBe('bottom'));
    expect(box.dataset['align']).toBe('center');
    expect(translate()).toEqual({ x: 210, y: 250 });
  });

  it('aligns to the start edge', async () => {
    start({ placement: 'bottom-start' });

    await vi.waitFor(() => expect(box.dataset['align']).toBe('start'));
    expect(translate().x).toBe(200);
  });

  it('flips when there is no room on the preferred side', async () => {
    place({ top: `${window.innerHeight - 50}px` });

    start();

    await vi.waitFor(() => expect(box.dataset['side']).toBe('top'));
  });

  it('shifts to stay inside the viewport padding', async () => {
    place({ left: '0', width: '20px' });

    start();

    await vi.waitFor(() => expect(box.dataset['side']).toBe('bottom'));
    expect(translate().x).toBe(8);
  });

  it('writes the size and origin custom properties to the root', async () => {
    start();

    await vi.waitFor(() => expect(root.style.getPropertyValue('--floaty-anchor-width')).toBe('100px'));
    expect(root.style.getPropertyValue('--floaty-anchor-height')).toBe('40px');
    expect(root.style.getPropertyValue('--floaty-available-height')).toBe(`${window.innerHeight - 250 - 8}px`);
    expect(root.style.getPropertyValue('--floaty-transform-origin')).toBe('50% top');
  });

  it('places the arrow on the edge facing the reference', async () => {
    const arrow = document.createElement('div');
    Object.assign(arrow.style, { position: 'absolute', width: '12px', height: '6px' });
    box.append(arrow);

    start({ arrow });

    await vi.waitFor(() => expect(arrow.style.top).toBe('-3px'));
    expect(arrow.style.left).toBe('34px');
    expect(root.style.getPropertyValue('--floaty-transform-origin')).toBe('40px top');
  });

  it('marks a reference that is out of view', async () => {
    place({ top: '-200px' });

    start();

    await vi.waitFor(() => expect(box.hasAttribute('data-reference-hidden')).toBe(true));
  });

  it('repositions when the options change', async () => {
    start();
    await vi.waitFor(() => expect(box.dataset['side']).toBe('bottom'));

    positioner.setOptions({ placement: 'top', offset: 10, arrow: null });

    await vi.waitFor(() => expect(box.dataset['side']).toBe('top'));
    expect(translate().y).toBe(200 - 10 - 30);
  });

  it('stops writing after stop()', async () => {
    start();
    await vi.waitFor(() => expect(box.dataset['side']).toBe('bottom'));
    const transform = root.style.transform;

    positioner.stop();
    place({ top: '400px' });
    await positioner.update();

    expect(root.style.transform).toBe(transform);
  });
});
