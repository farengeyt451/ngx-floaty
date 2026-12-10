import type { Nullable } from './nullable';

/**
 * Constructs a type by including `null` and `undefined` to `T`.
 */
export type Nillable<T> = Nullable<T> | undefined;
