import {
  CommerceDomainError,
  CommercialQuantity,
  type CommercialArithmeticPolicy,
  type CommercialLineInput,
  type CurrencyCode,
  type LineDiscount,
  type PolicyReference,
  type ProductUnitSpec,
  type Promotion,
  type UnitPrice,
} from '@kil-business/commerce';
import type { TenantId } from '@kil-business/shared-types';

/** Contexto da composição: tenant autenticado, moeda e a política que calculará o documento. */
export interface UnitReadingMergeContext {
  /** Do `TenantContext` autenticado da composição; nunca inferido de uma leitura. */
  readonly tenantId: TenantId;
  readonly currency: CurrencyCode;
  /** A mesma política que calculará depois o documento fundido. */
  readonly policy: CommercialArithmeticPolicy;
}

export interface MergedSupermarketLine {
  /** Linha nova, congelada; posição = a menor do grupo. */
  readonly line: CommercialLineInput;
  /** Posições de todas as leituras absorvidas, por ordem crescente (proveniência). */
  readonly sourcePositions: readonly number[];
}

/** Maior inteiro com sinal de 64 bits, limite dos valores exactos (D-289 (2), SM-1-D §6.1). */
const INT64_MAX = 2n ** 63n - 1n;

const sameReference = (left: PolicyReference, right: PolicyReference): boolean =>
  left.id === right.id && left.version === right.version;

const sameUnitPrice = (left: UnitPrice, right: UnitPrice): boolean =>
  left.scaledAmount === right.scaledAmount && left.currency === right.currency && left.perUnit === right.perUnit;

/** Mesma unidade comercial e o mesmo conjunto de unidades de entrada. */
const sameUnitSpec = (left: ProductUnitSpec, right: ProductUnitSpec): boolean => {
  const leftUnits = new Set(left.inputUnits);
  const rightUnits = new Set(right.inputUnits);
  return (
    left.commercialUnit === right.commercialUnit &&
    leftUnits.size === rightUnits.size &&
    [...leftUnits].every((unit) => rightUnits.has(unit))
  );
};

const samePromotion = (left: Promotion, right: Promotion): boolean => {
  if (left.kind === 'NONE') return right.kind === 'NONE';
  if (left.kind === 'PERCENT') {
    return (
      right.kind === 'PERCENT' &&
      left.promotionId === right.promotionId &&
      left.percent.scaledPercent === right.percent.scaledPercent
    );
  }
  return right.kind === 'PROMOTIONAL_PRICE' && left.promotionId === right.promotionId && sameUnitPrice(left.unitPrice, right.unitPrice);
};

/** `NONE`, ou `PERCENT` com a mesma percentagem; `AMOUNT` nunca é fundido (opção A, D-291 (1)). */
const sameMergeableDiscount = (left: LineDiscount, right: LineDiscount): boolean => {
  if (left.kind === 'NONE') return right.kind === 'NONE';
  if (left.kind === 'PERCENT') return right.kind === 'PERCENT' && left.percent.scaledPercent === right.percent.scaledPercent;
  return false;
};

/** Só `UN` sem desconto de linha em valor; `KG` e `L` nunca se fundem no primeiro recorte (D-291 (4)). */
const isMergeable = (line: CommercialLineInput): boolean =>
  line.quantity.unit === 'UN' && line.unitSpec.commercialUnit === 'UN' && line.lineDiscount.kind !== 'AMOUNT';

/**
 * Chave de fusão da SM-1b-D-M §5.1 sobre cópias validadas e normalizadas: igualdade de valores
 * exactos campo a campo, nunca identidade de objectos. A quantidade e a posição ficam fora da chave.
 */
const equivalent = (left: CommercialLineInput, right: CommercialLineInput): boolean =>
  left.tenantId === right.tenantId &&
  left.price.tenantId === right.price.tenantId &&
  left.productId === right.productId &&
  sameUnitSpec(left.unitSpec, right.unitSpec) &&
  left.price.priceListId === right.price.priceListId &&
  left.price.priceVersion === right.price.priceVersion &&
  sameUnitPrice(left.price.unitPrice, right.price.unitPrice) &&
  samePromotion(left.promotion, right.promotion) &&
  sameMergeableDiscount(left.lineDiscount, right.lineDiscount) &&
  left.tax.classification === right.tax.classification &&
  left.tax.rate.scaledPercent === right.tax.rate.scaledPercent &&
  sameReference(left.arithmeticPolicy, right.arithmeticPolicy) &&
  sameReference(left.taxBreakdownPolicy, right.taxBreakdownPolicy);

interface Group {
  readonly first: CommercialLineInput;
  readonly mergeable: boolean;
  readonly positions: number[];
  total: bigint;
}

function toMergedLine(group: Group): MergedSupermarketLine {
  const sourcePositions = Object.freeze([...group.positions].sort((left, right) => left - right));
  const originalPosition = sourcePositions[0] ?? group.first.originalPosition;
  // Quantidade genuína criada pela fábrica de `commerce`; uma leitura isolada mantém a sua.
  const quantity = group.positions.length === 1 ? group.first.quantity : CommercialQuantity.fromScaled(group.total, 'UN');
  const line: CommercialLineInput = Object.freeze({ ...group.first, originalPosition, quantity });
  return Object.freeze({ line, sourcePositions });
}

/**
 * Funde leituras `UN` comercialmente equivalentes antes do cálculo do documento (SM-1b, D-291).
 *
 * 1. Valida **todas** as leituras com `context.policy.validateReadings` (etapa 0 de `commerce`): as
 *    recusas têm exactamente a razão e o campo do núcleo, e nada é agregado antes disso.
 * 2. Agrupa pela chave da SM-1b-D-M §5.1, pela ordem da primeira ocorrência; `KG`, `L` e
 *    `LineDiscount.AMOUNT` ficam sempre como linhas próprias.
 * 3. Soma as quantidades em `bigint`; a primeira leitura, pela ordem de entrada, cuja adição exceda
 *    `INT64_MAX` dá `arithmetic-overflow` em `lines[k].quantity`, sem resultado parcial.
 * 4. Cada grupo produz uma linha nova congelada, com a menor posição e as posições de origem.
 *
 * Não calcula dinheiro, descontos nem imposto: o documento fundido é calculado depois por
 * `context.policy.calculateDocument`. A entrada é a lista integral das leituras originais.
 */
export function mergeUnitReadings(
  readings: readonly CommercialLineInput[],
  context: UnitReadingMergeContext,
): readonly MergedSupermarketLine[] {
  const { tenantId, currency, policy } = context;
  const lines = policy.validateReadings({ tenantId, currency, lines: readings });

  const groups: Group[] = [];
  lines.forEach((line, index) => {
    const mergeable = isMergeable(line);
    const group = mergeable ? groups.find((candidate) => candidate.mergeable && equivalent(candidate.first, line)) : undefined;
    if (group === undefined) {
      groups.push({ first: line, mergeable, positions: [line.originalPosition], total: line.quantity.scaledAmount });
      return;
    }
    const total = group.total + line.quantity.scaledAmount;
    if (total > INT64_MAX) throw new CommerceDomainError('arithmetic-overflow', `lines[${index}].quantity`);
    group.total = total;
    group.positions.push(line.originalPosition);
  });

  return Object.freeze(groups.map(toMergedLine));
}
