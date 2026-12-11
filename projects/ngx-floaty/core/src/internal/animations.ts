import { MAX_ANIMATION_WAIT_MS } from './constants';

/**
 * Resolves when the finite CSS animations and transitions of `element` and its subtree are done.
 * `getAnimations()` flushes styles, so call it right after changing `data-state`.
 */
export function waitForAnimations(element: Element): Promise<void> {
  if (typeof element.getAnimations !== 'function') return Promise.resolve();

  const finite = element
    .getAnimations({ subtree: true })
    .filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity);

  if (!finite.length) return Promise.resolve();

  return new Promise(resolve => {
    const timer = setTimeout(resolve, MAX_ANIMATION_WAIT_MS);

    Promise.allSettled(finite.map(animation => animation.finished)).then(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}
