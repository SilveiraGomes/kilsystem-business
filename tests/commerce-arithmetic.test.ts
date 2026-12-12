import { describe, expect, it } from 'vitest';

import {
  accumulatedFinalReturn,
  allocateLargestRemainder,
  CommercialQuantity,
  Money,
  roundHalfUp,
  type AccumulatedFinalReturnInput,
  type AllocationPart,
} from '../packages/commerce/src/index';
import { cents, INT64_MAX, outcomeOf, reasonOf, seededRandom } from './support/commerce-fixtures';

// SM-1a-M1: primitivas puras *half-up*, maior resto e devolução acumulada do montante final
// (SM-1-D §4.4, §7.2 a §7.4, §9; D-289/D-290).
const money = (minorUnits: bigint): Money => Money.fromMinorUnits(minorUnits, 'AOA');
const parts = (...weights: readonly bigint[]): AllocationPart[] =>
  weights.map((weight, originalPosition) => ({ originalPosition, weight }));
const shares = (amount: bigint, allocation: readonly AllocationPart[]): bigint[] =>
  allocateLargestRemainder(money(amount), allocation).map((part) => part.amount.minorUnits);
const loose = (value: unknown): AllocationPart[] => value as AllocationPart[];

describe('commerce arithmetic — roundHalfUp', () => {
  it('[V-19] rounds exact ties up and distinguishes half-up from half-even', () => {
    expect(roundHalfUp(125n, 10n)).toBe(13n); // 12,5 → 13 (metade para par daria 12)
    expect(roundHalfUp(25n, 10n)).toBe(3n); // 2,5 → 3 (metade para par daria 2)
    expect(roundHalfUp(35n, 10n)).toBe(4n);
    expect(roundHalfUp(124n, 10n)).toBe(12n);
    expect(roundHalfUp(0n, 7n)).toBe(0n);
    expect(roundHalfUp(INT64_MAX * INT64_MAX, INT64_MAX)).toBe(INT64_MAX);
  });

  it('[AR-01] rejects number operands and non-positive denominators', () => {
    expect(reasonOf(() => roundHalfUp(1 as unknown as bigint, 2n))).toBe('invalid-instance');
    expect(reasonOf(() => roundHalfUp(1n, 2 as unknown as bigint))).toBe('invalid-instance');
    expect(reasonOf(() => roundHalfUp(-1n, 2n))).toBe('out-of-range');
    expect(reasonOf(() => roundHalfUp(1n, 0n))).toBe('out-of-range');
  });
});

describe('commerce arithmetic — largest remainder by fractional part', () => {
  it('[V-03] [V-05] [V-06] [V-07] [V-11] [MR-01] conserve the amount and break ties by position', () => {
    expect(shares(1000n, parts(1000n, 1000n, 1000n))).toEqual([334n, 333n, 333n]);
    expect(shares(1n, parts(1n, 1n, 1n))).toEqual([1n, 0n, 0n]);
    expect(shares(10000n, parts(1n, 1n, 1n))).toEqual([3334n, 3333n, 3333n]);
    expect(shares(10000n, parts(1n, 1n, 1n, 1n, 1n, 1n, 1n))).toEqual([1429n, 1429n, 1429n, 1429n, 1428n, 1428n, 1428n]);
    expect(shares(159040n, parts(1n, 1n, 1n))).toEqual([53014n, 53013n, 53013n]);
    expect(shares(2n, parts(1n, 1n, 1n))).toEqual([1n, 1n, 0n]);
  });

  it('[V-04] orders by fractional part, not by truncated quota (1.67 + 3.34 + 5.00)', () => {
    // Quotas exactas 1,668…, 3,336…, 5,005: as fracções 0,833…, 0,666…, 0,5 ordenam a 1.ª, a 2.ª, a 3.ª.
    expect(shares(1001n, parts(10000n, 20000n, 30000n)).map(cents)).toEqual(['1.67', '3.34', '5.00']);
  });

  it('[V-16a] allocates the F-17 document discount 50.00 as 22.68 + 27.32', () => {
    expect(shares(5000n, parts(66500n, 80136n)).map(cents)).toEqual(['22.68', '27.32']);
  });

  it('[POS-03] keeps values per position when the presentation order changes', () => {
    const ordered = allocateLargestRemainder(money(1001n), parts(10000n, 20000n, 30000n));
    const permuted = allocateLargestRemainder(money(1001n), [
      { originalPosition: 2, weight: 30000n },
      { originalPosition: 0, weight: 10000n },
      { originalPosition: 1, weight: 20000n },
    ]);
    expect(permuted.map((part) => part.originalPosition)).toEqual([2, 0, 1]);
    for (const part of permuted) {
      expect(part.amount.minorUnits).toBe(ordered[part.originalPosition]?.amount.minorUnits);
    }
    // Empate puro decidido pela posição, não pelo índice de apresentação.
    const tie = allocateLargestRemainder(money(1n), [
      { originalPosition: 9, weight: 1n },
      { originalPosition: 3, weight: 1n },
    ]);
    expect(tie.map((part) => part.amount.minorUnits)).toEqual([0n, 1n]);
  });

  it('[A-01] zero amount gives zeros even with zero weights; positive amount with zero weights is refused', () => {
    expect(shares(0n, parts(0n, 0n))).toEqual([0n, 0n]);
    expect(reasonOf(() => shares(1n, parts(0n, 0n)))).toBe('zero-total-weight');
    expect(reasonOf(() => shares(1n, []))).toBe('empty-allocation');
    expect(reasonOf(() => shares(0n, []))).toBe('empty-allocation');
  });

  it('[A-02] refuses negative weights', () => {
    expect(reasonOf(() => shares(10n, parts(1n, -1n)))).toBe('negative-weight');
  });

  it('[A-03] accepts only bigint weights up to INT64_MAX', () => {
    for (const weight of [1, '1', null, 1.5]) {
      expect(reasonOf(() => shares(10n, loose([{ originalPosition: 0, weight }])))).toBe('invalid-instance');
    }
    expect(reasonOf(() => shares(10n, parts(INT64_MAX + 1n)))).toBe('out-of-range');
    const extreme = shares(INT64_MAX, parts(INT64_MAX, 1n));
    expect(extreme.reduce((sum, share) => sum + share, 0n)).toBe(INT64_MAX);
    expect(extreme).toEqual([INT64_MAX - 1n, 1n]);
  });

  it('[POS-01] [POS-02] refuses invalid and duplicate positions', () => {
    for (const originalPosition of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1, '0', null]) {
      expect(reasonOf(() => shares(10n, loose([{ originalPosition, weight: 1n }])))).toBe('invalid-position');
    }
    expect(reasonOf(() => shares(10n, loose([{ originalPosition: 4, weight: 1n }, { originalPosition: 4, weight: 2n }])))).toBe(
      'duplicate-position',
    );
  });

  it('[A-04] refuses non-Money amounts, non-list parts and malformed parts', () => {
    expect(reasonOf(() => allocateLargestRemainder(10n as unknown as Money, parts(1n)))).toBe('invalid-instance');
    expect(reasonOf(() => allocateLargestRemainder(money(1n), 'parts' as unknown as AllocationPart[]))).toBe(
      'invalid-instance',
    );
    expect(reasonOf(() => shares(1n, loose([null])))).toBe('invalid-instance');
    expect(outcomeOf(() => shares(1n, loose([{ weight: 1n }])))).toEqual({
      reason: 'invalid-instance',
      field: 'parts[0].originalPosition',
    });
  });

  it('[SM1DR2EM-02] validates rule by rule over all parts, then by input order within a rule', () => {
    // parts[0] falha a regra 3 (tipo do peso); parts[1] falha a regra 2 (posição): decide a regra 2.
    expect(outcomeOf(() => shares(10n, loose([{ originalPosition: 0, weight: 1 }, { originalPosition: -1, weight: 1n }])))).toEqual({
      reason: 'invalid-position',
      field: 'parts[1].originalPosition',
    });
    // Tipo do peso (regra 3) antes do peso negativo (regra 4) de uma parte anterior.
    expect(outcomeOf(() => shares(10n, loose([{ originalPosition: 0, weight: -1n }, { originalPosition: 1, weight: 'x' }])))).toEqual({
      reason: 'invalid-instance',
      field: 'parts[1].weight',
    });
    // Peso negativo (regra 4) antes da posição repetida (regra 6).
    expect(outcomeOf(() => shares(10n, loose([{ originalPosition: 0, weight: 1n }, { originalPosition: 0, weight: -1n }])))).toEqual({
      reason: 'negative-weight',
      field: 'parts[1].weight',
    });
    // Peso acima de INT64_MAX (regra 5) antes da posição repetida (regra 6).
    expect(
      outcomeOf(() => shares(10n, loose([{ originalPosition: 0, weight: 1n }, { originalPosition: 0, weight: INT64_MAX + 1n }]))),
    ).toEqual({ reason: 'out-of-range', field: 'parts[1].weight' });
    // Dentro da mesma regra, a primeira parte pela ordem de entrada.
    expect(outcomeOf(() => shares(10n, loose([{ originalPosition: 1.5, weight: 1n }, { originalPosition: -1, weight: 1n }])))).toEqual({
      reason: 'invalid-position',
      field: 'parts[0].originalPosition',
    });
  });

  it('[A-05] reads each part field once and returns frozen results that do not retain the caller objects', () => {
    let reads = 0;
    const part = {
      originalPosition: 0,
      get weight(): bigint {
        reads += 1;
        return reads === 1 ? 1n : -1n;
      },
    };
    const caller = [part, { originalPosition: 1, weight: 1n }];
    const result = allocateLargestRemainder(money(3n), caller);
    expect(reads).toBe(1);
    expect(result.map((share) => share.amount.minorUnits)).toEqual([2n, 1n]);
    expect(Object.isFrozen(result)).toBe(true);
    expect(Object.isFrozen(result[0])).toBe(true);
    expect(result[1]).not.toBe(caller[1]);
    caller.push({ originalPosition: 2, weight: 5n });
    expect(result).toHaveLength(2);
  });

  it('[PROP-A] conserves amounts, keeps shares within one cent of the quota and ignores presentation order', () => {
    const random = seededRandom(20261212);
    for (let iteration = 0; iteration < 400; iteration += 1) {
      const count = 1 + random(8);
      const amount = BigInt(random(1_000_000));
      const allocation = Array.from({ length: count }, (_, index) => ({
        originalPosition: index * 3 + random(3),
        weight: random(4) === 0 ? 0n : BigInt(random(100_000)),
      }));
      const totalWeight = allocation.reduce((sum, part) => sum + part.weight, 0n);
      if (amount > 0n && totalWeight === 0n) continue;
      const result = allocateLargestRemainder(money(amount), allocation);
      expect(result.reduce((sum, part) => sum + part.amount.minorUnits, 0n)).toBe(amount);
      result.forEach((part, index) => {
        const weight = allocation[index]?.weight ?? 0n;
        if (weight === 0n) expect(part.amount.minorUnits).toBe(0n);
        if (totalWeight > 0n) {
          const floor = (amount * weight) / totalWeight;
          expect(part.amount.minorUnits - floor >= 0n && part.amount.minorUnits - floor <= 1n).toBe(true);
        }
      });
      const reversed = allocateLargestRemainder(money(amount), [...allocation].reverse());
      for (const part of reversed) {
        const same = result.find((candidate) => candidate.originalPosition === part.originalPosition);
        expect(part.amount.minorUnits).toBe(same?.amount.minorUnits);
      }
    }
  });
});

describe('commerce arithmetic — accumulated final-amount return', () => {
  const units = (scaled: bigint): CommercialQuantity => CommercialQuantity.fromScaled(scaled, 'UN');
  const returnOf = (L: bigint, n: bigint, K: unknown, R: bigint, k: bigint): Money =>
    accumulatedFinalReturn({
      originalFinalAmount: money(L),
      originalQuantity: units(n),
      alreadyReturnedScaled: K as bigint,
      alreadyReturnedFinalAmount: money(R),
      requestedQuantity: units(k),
    });
  const oneByOne = (L: bigint, n: bigint): bigint[] => {
    const result: bigint[] = [];
    let returned = 0n;
    for (let K = 0n; K < n; K += 1n) {
      const share = returnOf(L, n, K, returned, 1n).minorUnits;
      result.push(share);
      returned += share;
    }
    return result;
  };

  it('[V-12] returns only the final amount by accumulated rounding', () => {
    expect(oneByOne(100n, 3n).map(cents)).toEqual(['0.33', '0.34', '0.33']);
    expect(returnOf(100n, 3n, 0n, 0n, 2n).minorUnits).toBe(67n);
    expect(returnOf(100n, 3n, 2n, 67n, 1n).minorUnits).toBe(33n);
    expect(oneByOne(3n, 5n).map(cents)).toEqual(['0.01', '0.00', '0.01', '0.00', '0.01']);
    expect(returnOf(100n, 3n, 0n, 0n, 1n)).toBeInstanceOf(Money);
  });

  it('[R-01] refuses returning more than the original quantity', () => {
    expect(reasonOf(() => returnOf(100n, 3n, 2n, 67n, 2n))).toBe('return-quantity-exceeded');
  });

  it('[R-02] refuses an already returned amount that does not match the accumulated formula', () => {
    expect(reasonOf(() => returnOf(100n, 3n, 1n, 34n, 1n))).toBe('return-amount-inconsistent');
  });

  it('[R-03] refuses K outside 0..INT64_MAX', () => {
    expect(reasonOf(() => returnOf(100n, 3n, -1n, 0n, 1n))).toBe('out-of-range');
    expect(reasonOf(() => returnOf(100n, 3n, INT64_MAX + 1n, 0n, 1n))).toBe('out-of-range');
  });

  it('[R-04] refuses K that is not a bigint, or missing', () => {
    expect(reasonOf(() => returnOf(100n, 3n, 1, 33n, 1n))).toBe('invalid-instance');
    expect(reasonOf(() => returnOf(100n, 3n, '1', 33n, 1n))).toBe('invalid-instance');
    expect(
      reasonOf(() =>
        accumulatedFinalReturn({
          originalFinalAmount: money(100n),
          originalQuantity: units(3n),
          alreadyReturnedFinalAmount: money(0n),
          requestedQuantity: units(1n),
        } as unknown as AccumulatedFinalReturnInput),
      ),
    ).toBe('invalid-instance');
  });

  it('[R-05] refuses other units and non-exact inputs before arithmetic', () => {
    expect(
      reasonOf(() =>
        accumulatedFinalReturn({
          originalFinalAmount: money(100n),
          originalQuantity: units(3n),
          alreadyReturnedScaled: 0n,
          alreadyReturnedFinalAmount: money(0n),
          requestedQuantity: CommercialQuantity.fromScaled(1n, 'KG'),
        }),
      ),
    ).toBe('unit-mismatch');
    expect(reasonOf(() => accumulatedFinalReturn(null as unknown as AccumulatedFinalReturnInput))).toBe('invalid-instance');
    expect(
      reasonOf(() =>
        accumulatedFinalReturn({
          originalFinalAmount: { currency: 'AOA', minorUnits: 100n } as unknown as Money,
          originalQuantity: units(3n),
          alreadyReturnedScaled: 0n,
          alreadyReturnedFinalAmount: money(0n),
          requestedQuantity: units(1n),
        }),
      ),
    ).toBe('invalid-instance');
  });

  it('[PROP-R] never exceeds the line and returns it exactly when exhausted', () => {
    const random = seededRandom(31415);
    for (let iteration = 0; iteration < 300; iteration += 1) {
      const L = BigInt(random(500_000));
      const n = BigInt(1 + random(12));
      let K = 0n;
      let R = 0n;
      while (K < n) {
        const k = BigInt(1 + random(Number(n - K)));
        const share = returnOf(L, n, K, R, k).minorUnits;
        expect(share >= 0n).toBe(true);
        K += k;
        R += share;
        expect(R <= L).toBe(true);
      }
      expect(R).toBe(L);
    }
  });
});
