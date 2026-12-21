import { randomInt } from "node:crypto";

/**
 * A source of uniformly distributed integers in [0, maxExclusive).
 * Injectable so tests can use a deterministic sequence.
 */
export type RandomIndex = (maxExclusive: number) => number;

function secureRandomIndex(maxExclusive: number): number {
  return randomInt(maxExclusive);
}

/**
 * Returns a random cyclic derangement of `items` (Sattolo's algorithm).
 *
 * Sattolo's algorithm is the variation of Fisher-Yates where every element is
 * swapped with a uniformly chosen index STRICTLY below it. The result is a
 * uniformly random permutation consisting of a single cycle of length n.
 * Consequently, for n >= 2, no element stays in its original position.
 *
 * The returned array is a new array; the input is never mutated.
 */
export function createDerangement<T>(
  items: readonly T[],
  randomIndex: RandomIndex = secureRandomIndex,
): T[] {
  const n = items.length;
  if (n < 2) {
    throw new RangeError("A derangement requires at least two items.");
  }

  const result = [...items];

  for (let i = n - 1; i > 0; i -= 1) {
    const j = randomIndex(i);
    if (!Number.isInteger(j) || j < 0 || j >= i) {
      throw new RangeError(`Random index ${j} is out of range [0, ${i}).`);
    }
    const current = result[i] as T;
    result[i] = result[j] as T;
    result[j] = current;
  }

  return result;
}

/**
 * Converts a cyclic derangement into giver -> receiver assignments by linking
 * each element of the cycle to the next one (the last one wraps to the first).
 */
export function buildAssignments<T>(
  participants: readonly T[],
  randomIndex: RandomIndex = secureRandomIndex,
): Array<{ giver: T; receiver: T }> {
  const cycle = createDerangement(participants, randomIndex);
  const n = cycle.length;

  return cycle.map((giver, index) => ({
    giver,
    receiver: cycle[(index + 1) % n] as T,
  }));
}

/**
 * Validates that `targets` describes a proper derangement: every giver maps to
 * an existing participant, nobody maps to themselves, and every participant is
 * the target of exactly one giver.
 */
export function isValidDerangement<T>(
  items: readonly T[],
  getKey: (item: T) => string | number,
  getTargetKey: (item: T) => string | number | null | undefined,
): boolean {
  if (items.length < 2) {
    return false;
  }

  const knownKeys = new Set<string | number>();
  for (const item of items) {
    const key = getKey(item);
    if (knownKeys.has(key)) {
      return false;
    }
    knownKeys.add(key);
  }

  const usedTargets = new Set<string | number>();
  for (const item of items) {
    const targetKey = getTargetKey(item);
    if (targetKey === null || targetKey === undefined) {
      return false;
    }
    if (!knownKeys.has(targetKey)) {
      return false;
    }
    if (targetKey === getKey(item)) {
      return false;
    }
    if (usedTargets.has(targetKey)) {
      return false;
    }
    usedTargets.add(targetKey);
  }

  return usedTargets.size === knownKeys.size;
}
