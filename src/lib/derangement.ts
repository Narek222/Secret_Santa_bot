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
 * Thrown when the exclusion constraints make a valid assignment impossible.
 */
export class NoValidAssignmentsError extends Error {
  constructor(message = "No valid derangement satisfies the given constraints.") {
    super(message);
    this.name = "NoValidAssignmentsError";
  }
}

export interface ConstrainedAssignmentOptions<T> {
  /** Extracts a unique key (e.g. Telegram ID) for each participant. */
  getKey: (item: T) => string | number;
  /**
   * Returns true when `giverKey` is not allowed to gift `receiverKey`.
   * Callers should treat room exclusions as mutual (both directions).
   */
  isExcluded?: (giverKey: string | number, receiverKey: string | number) => boolean;
  randomIndex?: RandomIndex;
}

function shuffleInPlace<T>(items: T[], randomIndex: RandomIndex): void {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    if (!Number.isInteger(j) || j < 0 || j >= i + 1) {
      throw new RangeError(`Random index ${j} is out of range [0, ${i + 1}).`);
    }
    const current = items[i] as T;
    items[i] = items[j] as T;
    items[j] = current;
  }
}

/**
 * Finds a perfect bipartite matching with Kuhn's augmenting-path algorithm.
 * Returns an array mapping each giver index to its receiver index, or null.
 */
function findPerfectMatching(
  candidates: readonly number[][],
  giverOrder: readonly number[],
): number[] | null {
  const n = candidates.length;
  const receiverToGiver = new Array<number>(n).fill(-1);

  const tryAssign = (giver: number, seen: boolean[]): boolean => {
    for (const receiver of candidates[giver] as number[]) {
      if (seen[receiver]) {
        continue;
      }
      seen[receiver] = true;
      const previous = receiverToGiver[receiver] as number;
      if (previous === -1 || tryAssign(previous, seen)) {
        receiverToGiver[receiver] = giver;
        return true;
      }
    }
    return false;
  };

  for (const giver of giverOrder) {
    const seen = new Array<boolean>(n).fill(false);
    if (!tryAssign(giver, seen)) {
      return null;
    }
  }

  const assignment = new Array<number>(n).fill(-1);
  for (let receiver = 0; receiver < n; receiver += 1) {
    const giver = receiverToGiver[receiver] as number;
    if (giver >= 0) {
      assignment[giver] = receiver;
    }
  }
  return assignment;
}

/**
 * Builds a random giver -> receiver assignment that avoids self-gifting and
 * respects exclusion constraints.
 *
 * A randomized backtracking search picks receivers from shuffled candidate
 * lists, choosing the most constrained giver first. A maximum-matching
 * feasibility check guarantees impossible constraints fail fast, and the
 * backtracking search has a step budget with the matching as a safe fallback.
 *
 * Throws {@link NoValidAssignmentsError} when no valid assignment exists.
 */
export function buildConstrainedAssignments<T>(
  items: readonly T[],
  options: ConstrainedAssignmentOptions<T>,
): Array<{ giver: T; receiver: T }> {
  const n = items.length;
  if (n < 2) {
    throw new RangeError("A derangement requires at least two items.");
  }

  const randomIndex = options.randomIndex ?? secureRandomIndex;
  const isExcluded = options.isExcluded ?? (() => false);
  const keys = items.map((item) => options.getKey(item));
  if (new Set(keys).size !== n) {
    throw new RangeError("Participant keys must be unique.");
  }

  const candidates: number[][] = [];
  for (let giver = 0; giver < n; giver += 1) {
    const giverKey = keys[giver] as string | number;
    const allowed: number[] = [];
    for (let receiver = 0; receiver < n; receiver += 1) {
      if (receiver === giver) {
        continue;
      }
      const receiverKey = keys[receiver] as string | number;
      if (!isExcluded(giverKey, receiverKey)) {
        allowed.push(receiver);
      }
    }
    if (allowed.length === 0) {
      throw new NoValidAssignmentsError();
    }
    shuffleInPlace(allowed, randomIndex);
    candidates.push(allowed);
  }

  const giverOrder = Array.from({ length: n }, (_, index) => index);
  shuffleInPlace(giverOrder, randomIndex);

  // Fast feasibility check: if even one perfect matching does not exist, fail.
  const feasible = findPerfectMatching(candidates, giverOrder);
  if (!feasible) {
    throw new NoValidAssignmentsError();
  }

  // Randomized backtracking with MRV ordering and a bounded step budget.
  const MAX_BACKTRACK_STEPS = 100_000;
  let steps = 0;
  const assignment = new Array<number>(n).fill(-1);
  const usedReceivers = new Array<boolean>(n).fill(false);

  const search = (): boolean => {
    if (steps >= MAX_BACKTRACK_STEPS) {
      return false;
    }
    steps += 1;

    let giver = -1;
    let fewestOptions = Number.POSITIVE_INFINITY;
    for (const candidateGiver of giverOrder) {
      if (assignment[candidateGiver] !== -1) {
        continue;
      }
      let available = 0;
      for (const receiver of candidates[candidateGiver] as number[]) {
        if (!usedReceivers[receiver]) {
          available += 1;
        }
      }
      if (available === 0) {
        return false;
      }
      if (available < fewestOptions) {
        fewestOptions = available;
        giver = candidateGiver;
        if (available === 1) {
          break;
        }
      }
    }

    if (giver === -1) {
      return true;
    }

    for (const receiver of candidates[giver] as number[]) {
      if (usedReceivers[receiver]) {
        continue;
      }
      usedReceivers[receiver] = true;
      assignment[giver] = receiver;
      if (search()) {
        return true;
      }
      assignment[giver] = -1;
      usedReceivers[receiver] = false;
      if (steps >= MAX_BACKTRACK_STEPS) {
        return false;
      }
    }
    return false;
  };

  const solution = search() ? assignment : feasible;

  return items.map((giver, giverIndex) => ({
    giver,
    receiver: items[solution[giverIndex] as number] as T,
  }));
}

/**
 * Validates that `targets` describes a proper derangement: every giver maps to
 * an existing participant, nobody maps to themselves, and every participant is
 * the target of exactly one giver. An optional `isPairAllowed` predicate can
 * reject additional forbidden giver -> receiver pairs (e.g. exclusions).
 */
export function isValidDerangement<T>(
  items: readonly T[],
  getKey: (item: T) => string | number,
  getTargetKey: (item: T) => string | number | null | undefined,
  isPairAllowed?: (giverKey: string | number, receiverKey: string | number) => boolean,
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
    if (isPairAllowed && !isPairAllowed(getKey(item), targetKey)) {
      return false;
    }
    if (usedTargets.has(targetKey)) {
      return false;
    }
    usedTargets.add(targetKey);
  }

  return usedTargets.size === knownKeys.size;
}
