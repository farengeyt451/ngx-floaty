import { waitForAnimations } from '../internal/animations';
import { MAX_ANIMATION_WAIT_MS } from '../internal/constants';

interface FakeAnimation {
  animation: Animation;
  finish(): void;
  cancel(): void;
}

function fakeAnimation(iterations = 1): FakeAnimation {
  let finish!: () => void;
  let cancel!: (reason: unknown) => void;
  const finished = new Promise<void>((resolve, reject) => {
    finish = resolve;
    cancel = reject;
  });
  const animation = { finished, effect: { getComputedTiming: () => ({ iterations }) } } as unknown as Animation;

  return { animation, finish, cancel: () => cancel(new DOMException('Animation canceled', 'AbortError')) };
}

function elementWith(...animations: FakeAnimation[]): Element {
  const element = document.createElement('div');
  element.getAnimations = vi.fn(() => animations.map(fake => fake.animation));
  return element;
}

function track(promise: Promise<void>): () => boolean {
  let settled = false;
  void promise.then(() => (settled = true));
  return () => settled;
}

/** Runs pending microtasks (and timers due now). */
const flush = () => vi.advanceTimersByTimeAsync(0);

describe('waitForAnimations', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('resolves when the Web Animations API is missing', async () => {
    const element = document.createElement('div');
    const settled = track(waitForAnimations(element));

    await flush();

    expect(element.getAnimations).toBeUndefined();
    expect(settled()).toBe(true);
  });

  it('resolves when nothing is animating', async () => {
    const settled = track(waitForAnimations(elementWith()));

    await flush();

    expect(settled()).toBe(true);
  });

  it('includes animations of descendants', () => {
    const element = elementWith();

    void waitForAnimations(element);

    expect(element.getAnimations).toHaveBeenCalledWith({ subtree: true });
  });

  it('waits until every finite animation finished', async () => {
    const fade = fakeAnimation();
    const scale = fakeAnimation();
    const settled = track(waitForAnimations(elementWith(fade, scale)));

    fade.finish();
    await flush();
    expect(settled()).toBe(false);

    scale.finish();
    await flush();
    expect(settled()).toBe(true);
  });

  it('ignores infinite animations', async () => {
    const spinner = fakeAnimation(Infinity);
    const fade = fakeAnimation();
    const settled = track(waitForAnimations(elementWith(spinner, fade)));

    fade.finish();
    await flush();

    expect(settled()).toBe(true);
  });

  it('resolves when an animation is canceled', async () => {
    const fade = fakeAnimation();
    const settled = track(waitForAnimations(elementWith(fade)));

    fade.cancel();
    await flush();

    expect(settled()).toBe(true);
  });

  it(`resolves after ${MAX_ANIMATION_WAIT_MS} ms when an animation never finishes`, async () => {
    const settled = track(waitForAnimations(elementWith(fakeAnimation())));

    await vi.advanceTimersByTimeAsync(MAX_ANIMATION_WAIT_MS - 1);
    expect(settled()).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    expect(settled()).toBe(true);
  });

  it('clears the cap timer when the animations finish first', async () => {
    const fade = fakeAnimation();
    void waitForAnimations(elementWith(fade));
    expect(vi.getTimerCount()).toBe(1);

    fade.finish();
    await flush();

    expect(vi.getTimerCount()).toBe(0);
  });
});
