import { describe, expect, it } from "vitest";

import {
  buildAssignments,
  createDerangement,
  isValidDerangement,
  type RandomIndex,
} from "@/lib/derangement";

/** Returns true when `arranged` is one single cycle covering every element. */
function isSingleCycle<T>(original: readonly T[], arranged: readonly T[]): boolean {
  const n = original.length;
  if (arranged.length !== n) {
    return false;
  }

  const next = new Map<T, T>();
  for (let i = 0; i < n; i += 1) {
    const from = original[i] as T;
    const to = arranged[i] as T;
    if (next.has(from)) {
      return false;
    }
    next.set(from, to);
  }

  const start = original[0] as T;
  const visited = new Set<T>();
  let current = start;
  for (let step = 0; step < n; step += 1) {
    if (visited.has(current)) {
      return false;
    }
    visited.add(current);
    const follower = next.get(current);
    if (follower === undefined) {
      return false;
    }
    current = follower;
  }

  return current === start && visited.size === n;
}

describe("createDerangement (Sattolo's algorithm)", () => {
  it("produces a single-cycle derangement for every size from 3 to 60", () => {
    for (let n = 3; n <= 60; n += 1) {
      const items = Array.from({ length: n }, (_, index) => index);

      for (let trial = 0; trial < 20; trial += 1) {
        const result = createDerangement(items);

        // Same elements, nothing mutated in place.
        expect([...result].sort((a, b) => a - b)).toEqual(items);
        expect(items).toEqual(Array.from({ length: n }, (_, index) => index));

        // No fixed points.
        result.forEach((value, index) => {
          expect(value).not.toBe(index);
        });

        // One single cycle visiting every participant.
        expect(isSingleCycle(items, result)).toBe(true);
      }
    }
  });

  it("follows the exact swap sequence of the injected random source", () => {
    // n = 3: i=2 picks j=0 -> [2,1,0]; i=1 picks j=0 -> [1,2,0].
    const sequence = [0, 0];
    const randomIndex: RandomIndex = (maxExclusive) => {
      const value = sequence.shift();
      if (value === undefined || value >= maxExclusive) {
        throw new Error("unexpected random call");
      }
      return value;
    };

    expect(createDerangement(["a", "b", "c"], randomIndex)).toEqual(["b", "c", "a"]);
  });

  it("rejects random indices outside [0, i)", () => {
    expect(() => createDerangement(["a", "b", "c"], (max) => max)).toThrow(RangeError);
    expect(() => createDerangement(["a", "b", "c"], () => -1)).toThrow(RangeError);
    expect(() => createDerangement(["a", "b", "c"], () => 0.5)).toThrow(RangeError);
  });

  it("requires at least two items", () => {
    expect(() => createDerangement([])).toThrow(RangeError);
    expect(() => createDerangement(["only"])).toThrow(RangeError);
  });

  it("reaches both possible 3-element cycles", () => {
    const items = [0, 1, 2];
    const seen = new Set<string>();
    for (let trial = 0; trial < 200; trial += 1) {
      seen.add(createDerangement(items).join(""));
    }
    expect(seen).toEqual(new Set(["120", "201"]));
  });
});

describe("buildAssignments", () => {
  it("creates a valid giver -> receiver derangement with balanced in/out degrees", () => {
    for (let n = 3; n <= 30; n += 1) {
      const participants = Array.from({ length: n }, (_, index) => ({ id: index }));

      for (let trial = 0; trial < 15; trial += 1) {
        const assignments = buildAssignments(participants);
        expect(assignments).toHaveLength(n);

        const givers = assignments.map((pair) => pair.giver.id);
        const receivers = assignments.map((pair) => pair.receiver.id);
        expect(new Set(givers).size).toBe(n);
        expect(new Set(receivers).size).toBe(n);

        for (const { giver, receiver } of assignments) {
          expect(receiver.id).not.toBe(giver.id);
        }

        const targetOf = new Map(assignments.map((pair) => [pair.giver.id, pair.receiver.id]));
        const valid = isValidDerangement(
          participants,
          (participant) => participant.id,
          (participant) => targetOf.get(participant.id),
        );
        expect(valid).toBe(true);
      }
    }
  });
});

describe("isValidDerangement", () => {
  const items = [
    { key: 1, target: 2 },
    { key: 2, target: 3 },
    { key: 3, target: 1 },
  ];

  const validate = (candidate: Array<{ key: number; target: number | null }>) =>
    isValidDerangement(
      candidate,
      (item) => item.key,
      (item) => item.target,
    );

  it("accepts a valid cycle", () => {
    expect(validate(items)).toBe(true);
  });

  it("rejects self-assignment", () => {
    expect(
      validate([
        { key: 1, target: 1 },
        { key: 2, target: 3 },
        { key: 3, target: 2 },
      ]),
    ).toBe(false);
  });

  it("rejects two givers targeting the same participant", () => {
    expect(
      validate([
        { key: 1, target: 2 },
        { key: 2, target: 2 },
        { key: 3, target: 1 },
      ]),
    ).toBe(false);
  });

  it("rejects missing, unknown or duplicate targets", () => {
    expect(validate([{ key: 1, target: 2 }, { key: 2, target: null }, { key: 3, target: 1 }])).toBe(false);
    expect(validate([{ key: 1, target: 2 }, { key: 2, target: 99 }, { key: 3, target: 1 }])).toBe(false);
    expect(validate([{ key: 1, target: 2 }, { key: 1, target: 3 }, { key: 3, target: 1 }])).toBe(false);
  });

  it("rejects fewer than two participants", () => {
    expect(validate([{ key: 1, target: 1 }])).toBe(false);
    expect(validate([])).toBe(false);
  });
});
