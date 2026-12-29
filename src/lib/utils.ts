/** Joins class names, skipping empty ones. */
export function cn(...inputs: (string | false | null | undefined)[]) {
  return inputs.filter(Boolean).join(" ");
}

/** Search params for list pages: known keys only, always text, empty values dropped. */
export function pickSearch<K extends string>(...keys: K[]) {
  return (search: Record<string, unknown>): Partial<Record<K, string>> => {
    const out: Partial<Record<K, string>> = {};
    for (const key of keys) {
      const value = search[key];
      if (value !== undefined && value !== null && value !== "") out[key] = String(value);
    }
    return out;
  };
}

/** Applies a change to search params; an empty string removes the key. */
export function mergeSearch<T extends Record<string, string | undefined>>(prev: T, patch: T): T {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries({ ...prev, ...patch })) {
    if (value) next[key] = value;
  }
  return next as T;
}
