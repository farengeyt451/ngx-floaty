import { Nullable } from './Nullable';

/**
 * Constructs a type by including `null` and `undefined` to `T`.
 */
export declare type Nillable<T> = Nullable<T> | undefined;
