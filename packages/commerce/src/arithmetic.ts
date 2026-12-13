import { CommerceDomainError } from './errors.js';
import { INT64_MAX } from './internal/limits.js';
import { copyFields, isPlainRecord } from './internal/records.js';
import { isMoney, Money, moneyFromComputed } from './money.js';
import { isCommercialQuantity, type CommercialQuantity } from './quantity.js';

export interface AllocationPart {
  /** Inteiro seguro `>= 0`, único no rateio; desempata os restos iguais. */
  readonly originalPosition: number;
  /** Só `bigint`; `0..INT64_MAX`. */
  readonly weight: bigint;
}

export interface AllocatedPart extends AllocationPart {
  readonly amount: Money;
}

export interface AccumulatedFinalReturnInput {
  /** `L`: montante final da linha original. */
  readonly originalFinalAmount: Money;
  /** `n`: quantidade original (valor bruto). */
  readonly originalQuantity: CommercialQuantity;
  /** `K`: quantidade já devolvida, valor bruto na mesma unidade, `0..INT64_MAX`. */
  readonly alreadyReturnedScaled: bigint;
  /** `R`: montante final já devolvido. */
  readonly alreadyReturnedFinalAmount: Money;
  /** `k`: quantidade pedida, na mesma unidade. */
  readonly requestedQuantity: CommercialQuantity;
}

/** *Half-up* exacto para operandos já validados: `numerator >= 0`, `denominator > 0`. */
export function halfUpExact(numerator: bigint, denominator: bigint): bigint {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  return remainder * 2n >= denominator ? quotient + 1n : quotient;
}

/**
 * Arredondamento *half-up* de `numerator / denominator` ao inteiro (SM-1-D §7.2), sem `number`.
 * Operandos que não sejam `bigint` → `invalid-instance`; numerador negativo ou denominador não
 * positivo → `out-of-range`.
 */
export function roundHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (typeof numerator !== 'bigint') throw new CommerceDomainError('invalid-instance', 'numerator');
  if (typeof denominator !== 'bigint') throw new CommerceDomainError('invalid-instance', 'denominator');
  if (numerator < 0n) throw new CommerceDomainError('out-of-range', 'numerator');
  if (denominator <= 0n) throw new CommerceDomainError('out-of-range', 'denominator');
  return halfUpExact(numerator, denominator);
}

const isPosition = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

interface CheckedPart {
  readonly originalPosition: number;
  readonly weight: bigint;
}

/**
 * Validação das partes por **regra sobre todas as partes** antes de passar à regra seguinte; dentro
 * de cada regra, pela ordem de entrada, a primeira falha decide (SM1DR2EM-02, D-289/D-290).
 */
function checkAllocationParts(parts: unknown): readonly CheckedPart[] {
  if (!Array.isArray(parts)) throw new CommerceDomainError('invalid-instance', 'parts');
  const length = parts.length;
  const items: unknown[] = [];
  for (let index = 0; index < length; index += 1) items.push(parts[index] as unknown);
  if (items.length === 0) throw new CommerceDomainError('empty-allocation', 'parts');

  // Regra 1: forma. Cada parte é objecto com os dois campos; lidos uma única vez.
  const copies = items.map((item, index) => {
    if (!isPlainRecord(item)) throw new CommerceDomainError('invalid-instance', `parts[${index}]`);
    const copy = copyFields(item, ['originalPosition', 'weight'] as const);
    if (copy.originalPosition === undefined) {
      throw new CommerceDomainError('invalid-instance', `parts[${index}].originalPosition`);
    }
    if (copy.weight === undefined) throw new CommerceDomainError('invalid-instance', `parts[${index}].weight`);
    return copy;
  });
  // Regra 2: posições inteiras seguras não negativas.
  copies.forEach((copy, index) => {
    if (!isPosition(copy.originalPosition)) {
      throw new CommerceDomainError('invalid-position', `parts[${index}].originalPosition`);
    }
  });
  // Regra 3: peso só `bigint`, sem conversão.
  copies.forEach((copy, index) => {
    if (typeof copy.weight !== 'bigint') throw new CommerceDomainError('invalid-instance', `parts[${index}].weight`);
  });
  const checked = copies.map((copy) => ({
    originalPosition: copy.originalPosition as number,
    weight: copy.weight as bigint,
  }));
  // Regra 4: peso não negativo.
  checked.forEach((part, index) => {
    if (part.weight < 0n) throw new CommerceDomainError('negative-weight', `parts[${index}].weight`);
  });
  // Regra 5: peso até `INT64_MAX`.
  checked.forEach((part, index) => {
    if (part.weight > INT64_MAX) throw new CommerceDomainError('out-of-range', `parts[${index}].weight`);
  });
  // Regra 6: posições distintas (a segunda ocorrência é a falha).
  const seen = new Set<number>();
  checked.forEach((part, index) => {
    if (seen.has(part.originalPosition)) {
      throw new CommerceDomainError('duplicate-position', `parts[${index}].originalPosition`);
    }
    seen.add(part.originalPosition);
  });
  return checked;
}

/**
 * Maior resto pelas maiores **partes fraccionárias** das quotas exactas `M × pᵢ / Σp`; em restos
 * iguais, ganha a menor `originalPosition` (SM-1-D §7.3). A soma é exactamente `M`; peso zero recebe
 * zero; o resultado segue a ordem de entrada e não depende dela.
 */
export function allocateLargestRemainder(amount: Money, parts: readonly AllocationPart[]): readonly AllocatedPart[] {
  if (!isMoney(amount)) throw new CommerceDomainError('invalid-instance', 'amount');
  const checked = checkAllocationParts(parts);
  const total = amount.minorUnits;
  const currency = amount.currency;
  const totalWeight = checked.reduce((sum, part) => sum + part.weight, 0n);

  let shares: bigint[];
  if (total === 0n) {
    shares = checked.map(() => 0n);
  } else {
    if (totalWeight === 0n) throw new CommerceDomainError('zero-total-weight', 'parts');
    const floors = checked.map((part) => (total * part.weight) / totalWeight);
    const remainders = checked.map((part) => (total * part.weight) % totalWeight);
    let missing = total - floors.reduce((sum, share) => sum + share, 0n);
    const order = checked
      .map((_, index) => index)
      .sort((left, right) => {
        const byRemainder = (remainders[right] ?? 0n) - (remainders[left] ?? 0n);
        if (byRemainder !== 0n) return byRemainder > 0n ? 1 : -1;
        return (checked[left]?.originalPosition ?? 0) - (checked[right]?.originalPosition ?? 0);
      });
    shares = [...floors];
    for (const index of order) {
      if (missing === 0n) break;
      shares[index] = (shares[index] ?? 0n) + 1n;
      missing -= 1n;
    }
  }

  return Object.freeze(
    checked.map((part, index) =>
      Object.freeze({
        originalPosition: part.originalPosition,
        weight: part.weight,
        amount: Money.fromMinorUnits(shares[index] ?? 0n, currency),
      }),
    ),
  );
}

const RETURN_INPUT_KEYS = [
  'originalFinalAmount',
  'originalQuantity',
  'alreadyReturnedScaled',
  'alreadyReturnedFinalAmount',
  'requestedQuantity',
] as const;

/**
 * Devolução acumulada **só do montante final** (SM-1-D §7.4, D-289): `halfUp(L × (K + k) / n) − R`.
 * Não produz base nem imposto. Precedência: instâncias e tipos (`invalid-instance`), unidade
 * (`unit-mismatch`), `K` fora de `0..INT64_MAX` (`out-of-range`), `K + k > n`
 * (`return-quantity-exceeded`), `R ≠ halfUp(L × K / n)` (`return-amount-inconsistent`).
 */
export function accumulatedFinalReturn(input: AccumulatedFinalReturnInput): Money {
  if (!isPlainRecord(input)) throw new CommerceDomainError('invalid-instance', 'input');
  const copy = copyFields(input, RETURN_INPUT_KEYS);
  const original = copy.originalFinalAmount;
  const originalQuantity = copy.originalQuantity;
  const returnedScaled = copy.alreadyReturnedScaled;
  const returnedAmount = copy.alreadyReturnedFinalAmount;
  const requested = copy.requestedQuantity;
  if (!isMoney(original)) throw new CommerceDomainError('invalid-instance', 'originalFinalAmount');
  if (!isCommercialQuantity(originalQuantity)) throw new CommerceDomainError('invalid-instance', 'originalQuantity');
  if (typeof returnedScaled !== 'bigint') throw new CommerceDomainError('invalid-instance', 'alreadyReturnedScaled');
  if (!isMoney(returnedAmount)) throw new CommerceDomainError('invalid-instance', 'alreadyReturnedFinalAmount');
  if (!isCommercialQuantity(requested)) throw new CommerceDomainError('invalid-instance', 'requestedQuantity');
  if (requested.unit !== originalQuantity.unit) throw new CommerceDomainError('unit-mismatch', 'requestedQuantity');
  if (returnedScaled < 0n || returnedScaled > INT64_MAX) {
    throw new CommerceDomainError('out-of-range', 'alreadyReturnedScaled');
  }
  const n = originalQuantity.scaledAmount;
  const k = requested.scaledAmount;
  if (returnedScaled + k > n) throw new CommerceDomainError('return-quantity-exceeded', 'requestedQuantity');
  const finalAmount = original.minorUnits;
  if (returnedAmount.minorUnits !== halfUpExact(finalAmount * returnedScaled, n)) {
    throw new CommerceDomainError('return-amount-inconsistent', 'alreadyReturnedFinalAmount');
  }
  const accumulated = halfUpExact(finalAmount * (returnedScaled + k), n);
  return moneyFromComputed(accumulated - returnedAmount.minorUnits, original.currency, 'returnAmount');
}
