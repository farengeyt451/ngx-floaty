import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';
import type { FloatyKind, FloatyOptions, FloatyPlacement } from './types';

export interface FloatySharedConfig {
  placement?: FloatyPlacement;
  offset?: number;
  arrow?: boolean;
}

export interface FloatyTooltipConfig extends FloatySharedConfig {
  /** Delay before opening on hover, in ms. */
  delayDuration?: number;
  /** Time after a tooltip closes during which the next one opens without delay, in ms. */
  skipDelayDuration?: number;
  /** Delay before closing after the pointer leaves, in ms. */
  closeDelay?: number;
}

export interface FloatyPopoverConfig extends FloatySharedConfig {
  closeOnEscape?: boolean;
  closeOnOutsidePress?: boolean;
  autoFocus?: boolean;
  restoreFocus?: boolean;
}

/** Top-level values apply to both kinds; `tooltip` and `popover` override them. */
export interface FloatyConfig extends FloatySharedConfig {
  tooltip?: FloatyTooltipConfig;
  popover?: FloatyPopoverConfig;
}

export const FLOATY_CONFIG = new InjectionToken<FloatyConfig>('FLOATY_CONFIG', {
  factory: () => ({}),
});

export function provideFloaty(config: FloatyConfig = {}): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: FLOATY_CONFIG, useValue: config }]);
}

type DefaultedKeys =
  | 'placement'
  | 'offset'
  | 'arrow'
  | 'disabled'
  | 'className'
  | 'delayDuration'
  | 'closeDelay'
  | 'closeOnEscape'
  | 'closeOnOutsidePress'
  | 'autoFocus'
  | 'restoreFocus';

export type ResolvedFloatyOptions = FloatyOptions & Required<Pick<FloatyOptions, DefaultedKeys>>;

/**
 * Both kinds list every key because `ResolvedFloatyOptions` is shared by the engine. Keys a kind doesn't use
 * are never read for it: `skipDelayDuration`, `delayDuration` and `closeDelay` are tooltip-only;
 * `closeOnOutsidePress`, `autoFocus` and `restoreFocus` are popover-only.
 */
const DEFAULTS: Record<FloatyKind, Required<FloatyTooltipConfig & FloatyPopoverConfig>> = {
  tooltip: {
    placement: 'top',
    offset: 8,
    arrow: false,
    delayDuration: 400,
    skipDelayDuration: 300,
    closeDelay: 100,
    closeOnEscape: true,
    closeOnOutsidePress: false,
    autoFocus: false,
    restoreFocus: false,
  },
  popover: {
    placement: 'bottom',
    offset: 8,
    arrow: false,
    delayDuration: 0,
    skipDelayDuration: 0,
    closeDelay: 0,
    closeOnEscape: true,
    closeOnOutsidePress: true,
    autoFocus: true,
    restoreFocus: true,
  },
};

/**
 * Instance options > kind config > shared config > built-in defaults.
 * `null` and `undefined` both mean "not set". `content: null` is not resolved here: it disables the floaty.
 */
export function resolveOptions(config: FloatyConfig, options: FloatyOptions): ResolvedFloatyOptions {
  const kind = options.kind;
  const kindConfig: FloatyTooltipConfig & FloatyPopoverConfig = config[kind] ?? {};
  const defaults = DEFAULTS[kind];

  return {
    ...options,
    placement: options.placement ?? kindConfig.placement ?? config.placement ?? defaults.placement,
    offset: options.offset ?? kindConfig.offset ?? config.offset ?? defaults.offset,
    arrow: options.arrow ?? kindConfig.arrow ?? config.arrow ?? defaults.arrow,
    disabled: options.disabled ?? false,
    className: options.className ?? '',
    delayDuration: options.delayDuration ?? kindConfig.delayDuration ?? defaults.delayDuration,
    closeDelay: options.closeDelay ?? kindConfig.closeDelay ?? defaults.closeDelay,
    closeOnEscape: options.closeOnEscape ?? kindConfig.closeOnEscape ?? defaults.closeOnEscape,
    closeOnOutsidePress: options.closeOnOutsidePress ?? kindConfig.closeOnOutsidePress ?? defaults.closeOnOutsidePress,
    autoFocus: options.autoFocus ?? kindConfig.autoFocus ?? defaults.autoFocus,
    restoreFocus: options.restoreFocus ?? kindConfig.restoreFocus ?? defaults.restoreFocus,
  };
}

export function resolveSkipDelay(config: FloatyConfig): number {
  return config.tooltip?.skipDelayDuration ?? DEFAULTS.tooltip.skipDelayDuration;
}
