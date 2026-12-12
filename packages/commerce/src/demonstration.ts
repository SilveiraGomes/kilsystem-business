import { accumulatedFinalReturn, allocateLargestRemainder } from './arithmetic.js';
import { calculateDemonstrationDocument, type DocumentPolicyContext } from './document.js';
import type {
  CommercialArithmeticPolicy,
  DemonstrationTax,
  PolicyReference,
  TaxBreakdown,
  TaxBreakdownPolicy,
} from './document-types.js';
import { CommerceDomainError } from './errors.js';
import { PERCENT_ONE } from './internal/limits.js';
import { copyFields, isPlainRecord } from './internal/records.js';
import { isMoney, Money } from './money.js';
import { isTaxRate } from './percentage.js';

/**
 * Políticas **exclusivamente demonstrativas** (DP-SM0-06 e DP-SM0-08 só na parte demonstrativa,
 * D-289). Não são regra fiscal, não declaram conformidade AGT e não podem ser usadas pela fase
 * fiscal (SM-F), que terá outra política, outro identificador e outra versão depois da PI-07.
 */
export type DemonstrationClassification = 'DEMONSTRATION';

export interface DemonstrationTaxBreakdownPolicy extends TaxBreakdownPolicy {
  readonly classification: DemonstrationClassification;
}

export interface DemonstrationArithmeticPolicy extends CommercialArithmeticPolicy {
  readonly classification: DemonstrationClassification;
}

export const ARIT_DEMO_1: PolicyReference = Object.freeze({ id: 'ARIT-DEMO-1', version: 1 });
export const TAX_DEMO_A: PolicyReference = Object.freeze({ id: 'TAX-DEMO-A', version: 1 });

const POLICY_ID = /^[A-Z0-9][A-Z0-9-]{0,63}$/;

const ceilDiv = (numerator: bigint, denominator: bigint): bigint => (numerator + denominator - 1n) / denominator;

/**
 * Variante A demonstrativa: imposto = ⌈L × t / (1 + t)⌉ ao cêntimo; base = L − imposto. Fecha sempre
 * (base + imposto = L). As variantes B e C e a PI-07 continuam abertas.
 */
function splitVariantA(finalAmount: Money, tax: DemonstrationTax): TaxBreakdown {
  if (!isMoney(finalAmount)) throw new CommerceDomainError('invalid-instance', 'finalAmount');
  if (!isPlainRecord(tax)) throw new CommerceDomainError('invalid-instance', 'tax');
  const { classification, rate } = copyFields(tax, ['classification', 'rate'] as const);
  if (classification !== 'DEMONSTRATION') throw new CommerceDomainError('policy-mismatch', 'tax.classification');
  if (!isTaxRate(rate)) throw new CommerceDomainError('invalid-instance', 'tax.rate');
  const amount = finalAmount.minorUnits;
  const taxAmount = ceilDiv(amount * rate.scaledPercent, PERCENT_ONE + rate.scaledPercent);
  return Object.freeze({
    baseAmount: Money.fromMinorUnits(amount - taxAmount, finalAmount.currency),
    taxAmount: Money.fromMinorUnits(taxAmount, finalAmount.currency),
  });
}

/** `TAX-DEMO-A` versão 1: porta de decomposição demonstrativa (variante A). */
export function createTaxDemoAPolicy(): DemonstrationTaxBreakdownPolicy {
  return Object.freeze({
    reference: TAX_DEMO_A,
    classification: 'DEMONSTRATION',
    splitIncludedTax: splitVariantA,
  });
}

/** Lê a porta injectada uma vez: referência válida e função de decomposição. */
function readTaxBreakdownPort(port: unknown): { readonly reference: PolicyReference; readonly split: DocumentPolicyContext['splitIncludedTax'] } {
  if (!isPlainRecord(port)) throw new CommerceDomainError('invalid-instance', 'taxBreakdown');
  const { reference, splitIncludedTax } = copyFields(port, ['reference', 'splitIncludedTax'] as const);
  if (typeof splitIncludedTax !== 'function') throw new CommerceDomainError('invalid-instance', 'taxBreakdown.splitIncludedTax');
  const { id, version } = copyFields(reference, ['id', 'version'] as const);
  if (!isPlainRecord(reference) || typeof id !== 'string' || !POLICY_ID.test(id)) {
    throw new CommerceDomainError('invalid-reference', 'taxBreakdown.reference');
  }
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1) {
    throw new CommerceDomainError('invalid-reference', 'taxBreakdown.reference');
  }
  const split = splitIncludedTax as (this: unknown, finalAmount: Money, tax: DemonstrationTax) => unknown;
  return {
    reference: Object.freeze({ id, version }),
    split: (finalAmount, tax) => split.call(port, finalAmount, tax),
  };
}

/**
 * `ARIT-DEMO-1` versão 1, com a porta de decomposição injectada (por omissão `TAX-DEMO-A`). A
 * referência da porta é copiada na criação; o documento tem de a declarar em todas as linhas.
 */
export function createAritDemo1Policy(taxBreakdown: TaxBreakdownPolicy = createTaxDemoAPolicy()): DemonstrationArithmeticPolicy {
  const port = readTaxBreakdownPort(taxBreakdown);
  const context: DocumentPolicyContext = Object.freeze({
    arithmeticPolicy: ARIT_DEMO_1,
    taxBreakdownPolicy: port.reference,
    splitIncludedTax: port.split,
  });
  const policy: DemonstrationArithmeticPolicy = {
    reference: ARIT_DEMO_1,
    classification: 'DEMONSTRATION',
    taxBreakdown,
    calculateDocument: (input) => calculateDemonstrationDocument(input, context),
    allocate: (amount, parts) => allocateLargestRemainder(amount, parts),
    calculateAccumulatedFinalReturn: (input) => accumulatedFinalReturn(input),
  };
  return Object.freeze(policy);
}
