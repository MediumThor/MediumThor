export function makeId(prefix: string): string {
  // Deterministic enough for local-only MVP; replace with backend IDs later.
  return `${prefix}_${crypto.randomUUID()}`;
}

