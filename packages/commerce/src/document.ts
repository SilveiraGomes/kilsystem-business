import { DomainValidationError, parseRequiredText, parseTenantId, type TenantId } from '@kil-business/shared-types';

import { allocateLargestRemainder, halfUpExact } from './arithmetic.js';
import type {
  CommercialDocumentResult,
  CommercialLineInput,
  CommercialLineResult,
  DemonstrationTax,
  DocumentDiscount,
  LineDiscount,
  PolicyReference,
  PriceSnapshot,
  Promotion,
  TaxSummaryEntry,
} from './document-types.js';
import { CommerceDomainError } from './errors.js';
import { PERCENT_ONE } from './internal/limits.js';
import { copyFields, isPlainRecord } from './internal/records.js';
import { isMoney, Money, moneyFromComputed } from './money.js';
import { isDiscountPercentage, isTaxRate, type DiscountPercentage, type TaxRate } from './percentage.js';
import { isProductUnitSpec, type ProductUnitSpec } from './product-unit-spec.js';
import { isCommercialQuantity, type CommercialQuantity } from './quantity.js';
import { isUnitPrice, type UnitPrice } from './unit-price.js';
import { isCurrencyCode, type CurrencyCode } from './units.js';

/** Contexto da política que executa o documento: referências copiadas e porta de decomposição. */
export interface DocumentPolicyContext {
  readonly arithmeticPolicy: PolicyReference;
  readonly taxBreakdownPolicy: PolicyReference;
  readonly splitIncludedTax: (finalAmount: Money, tax: DemonstrationTax) => unknown;
}

/** Só as referências da política: a etapa 0 não recebe a porta de decomposição (SM-1b M1, D-291 (3)). */
export type ReadingPolicyContext = Pick<DocumentPolicyContext, 'arithmeticPolicy' | 'taxBreakdownPolicy'>;

const DEMONSTRATION = 'DEMONSTRATION';
const POLICY_ID = /^[A-Z0-9][A-Z0-9-]{0,63}$/;

const DOCUMENT_KEYS = ['tenantId', 'currency', 'lines', 'documentDiscount'] as const;
const LINE_KEYS = [
  'tenantId',
  'originalPosition',
  'productId',
  'unitSpec',
  'quantity',
  'price',
  'promotion',
  'lineDiscount',
  'tax',
  'arithmeticPolicy',
  'taxBreakdownPolicy',
] as const;
const PRICE_KEYS = ['tenantId', 'priceListId', 'priceVersion', 'unitPrice'] as const;
const TAX_KEYS = ['classification', 'rate'] as const;
const REFERENCE_KEYS = ['id', 'version'] as const;
const VARIANT_KEYS = {
  promotion: { NONE: [], PERCENT: ['promotionId', 'percent'], PROMOTIONAL_PRICE: ['promotionId', 'unitPrice'] },
  lineDiscount: { NONE: [], PERCENT: ['percent'], AMOUNT: ['amount'] },
  documentDiscount: { NONE: [], AMOUNT: ['amount'] },
} as const;

type FieldsOf<Keys extends readonly string[]> = Readonly<Record<Keys[number], unknown>>;

interface RawRecord<Keys extends readonly string[]> {
  readonly isRecord: boolean;
  readonly fields: FieldsOf<Keys>;
}

interface RawVariant {
  readonly isRecord: boolean;
  readonly kind: unknown;
  readonly known: boolean;
  readonly fields: Readonly<Record<string, unknown>>;
}

interface RawLine extends RawRecord<typeof LINE_KEYS> {
  readonly price: RawRecord<typeof PRICE_KEYS>;
  readonly promotion: RawVariant;
  readonly lineDiscount: RawVariant;
  readonly tax: RawRecord<typeof TAX_KEYS>;
  readonly arithmeticPolicy: RawRecord<typeof REFERENCE_KEYS>;
  readonly taxBreakdownPolicy: RawRecord<typeof REFERENCE_KEYS>;
}

interface RawDocument extends RawRecord<typeof DOCUMENT_KEYS> {
  readonly linesIsArray: boolean;
  readonly lines: readonly RawLine[];
  readonly documentDiscount: RawVariant;
}

const fail = (reason: CommerceDomainError['reason'], field: string): never => {
  throw new CommerceDomainError(reason, field);
};

// ---------------------------------------------------------------------------------------------
// Etapa 0 — cópia: cada campo previsto é lido uma única vez; nada mais é lido (SM-1-D §4.1, §4.5).
// ---------------------------------------------------------------------------------------------

const readRecord = <Keys extends readonly string[]>(value: unknown, keys: Keys): RawRecord<Keys> => ({
  isRecord: isPlainRecord(value),
  fields: copyFields(value, keys),
});

const readVariant = (value: unknown, keysByKind: Readonly<Record<string, readonly string[]>>): RawVariant => {
  const isRecord = isPlainRecord(value);
  const kind = copyFields(value, ['kind'] as const).kind;
  const known = typeof kind === 'string' && Object.hasOwn(keysByKind, kind);
  const keys = known ? (keysByKind[kind] ?? []) : [];
  return { isRecord, kind, known, fields: copyFields(value, keys) };
};

const readLine = (value: unknown): RawLine => {
  const line = readRecord(value, LINE_KEYS);
  return {
    ...line,
    price: readRecord(line.fields.price, PRICE_KEYS),
    promotion: readVariant(line.fields.promotion, VARIANT_KEYS.promotion),
    lineDiscount: readVariant(line.fields.lineDiscount, VARIANT_KEYS.lineDiscount),
    tax: readRecord(line.fields.tax, TAX_KEYS),
    arithmeticPolicy: readRecord(line.fields.arithmeticPolicy, REFERENCE_KEYS),
    taxBreakdownPolicy: readRecord(line.fields.taxBreakdownPolicy, REFERENCE_KEYS),
  };
};

const readDocument = (value: unknown): RawDocument => {
  const document = readRecord(value, DOCUMENT_KEYS);
  const linesValue = document.fields.lines;
  const linesIsArray = Array.isArray(linesValue);
  const lines: RawLine[] = [];
  if (Array.isArray(linesValue)) {
    const length = linesValue.length;
    for (let index = 0; index < length; index += 1) lines.push(readLine(linesValue[index] as unknown));
  }
  return {
    ...document,
    linesIsArray,
    lines,
    documentDiscount: readVariant(document.fields.documentDiscount, VARIANT_KEYS.documentDiscount),
  };
};

// ---------------------------------------------------------------------------------------------
// Etapa 0 — validação sobre a cópia, por passos; a primeira violação decide (SM-1-D §4.5).
// ---------------------------------------------------------------------------------------------

/** SM1DR2EM-01: propriedade ausente (ou `undefined`) é `invalid-instance`; `null` presente segue. */
const requirePresent = (value: unknown, field: string): void => {
  if (value === undefined) fail('invalid-instance', field);
};

const requireInstance = (value: unknown, isInstance: (candidate: unknown) => boolean, field: string): void => {
  if (!isInstance(value)) fail('invalid-instance', field);
};

const requireVariant = (variant: RawVariant, field: string): void => {
  if (!variant.isRecord) fail('invalid-instance', field);
  if (!variant.known) fail('invalid-instance', `${field}.kind`);
};

/** Passo 1: instâncias e forma (`invalid-instance`), depois `empty-document`. */
function checkShape(document: RawDocument): void {
  if (!document.isRecord) fail('invalid-instance', 'document');
  for (const key of DOCUMENT_KEYS) requirePresent(document.fields[key], key);
  if (!document.linesIsArray) fail('invalid-instance', 'lines');
  const discount = document.documentDiscount;
  requireVariant(discount, 'documentDiscount');
  if (discount.kind === 'AMOUNT') requireInstance(discount.fields.amount, isMoney, 'documentDiscount.amount');

  document.lines.forEach((line, index) => {
    const at = `lines[${index}]`;
    if (!line.isRecord) fail('invalid-instance', at);
    for (const key of LINE_KEYS) requirePresent(line.fields[key], `${at}.${key}`);
    requireInstance(line.fields.unitSpec, isProductUnitSpec, `${at}.unitSpec`);
    requireInstance(line.fields.quantity, isCommercialQuantity, `${at}.quantity`);

    if (!line.price.isRecord) fail('invalid-instance', `${at}.price`);
    // `priceVersion` ausente tem razão própria (passo 7).
    for (const key of ['tenantId', 'priceListId', 'unitPrice'] as const) {
      requirePresent(line.price.fields[key], `${at}.price.${key}`);
    }
    requireInstance(line.price.fields.unitPrice, isUnitPrice, `${at}.price.unitPrice`);

    const promotion = line.promotion;
    requireVariant(promotion, `${at}.promotion`);
    if (promotion.kind !== 'NONE') requirePresent(promotion.fields.promotionId, `${at}.promotion.promotionId`);
    if (promotion.kind === 'PERCENT') {
      requireInstance(promotion.fields.percent, isDiscountPercentage, `${at}.promotion.percent`);
    }
    if (promotion.kind === 'PROMOTIONAL_PRICE') {
      requireInstance(promotion.fields.unitPrice, isUnitPrice, `${at}.promotion.unitPrice`);
    }

    const lineDiscount = line.lineDiscount;
    requireVariant(lineDiscount, `${at}.lineDiscount`);
    if (lineDiscount.kind === 'PERCENT') {
      requireInstance(lineDiscount.fields.percent, isDiscountPercentage, `${at}.lineDiscount.percent`);
    }
    if (lineDiscount.kind === 'AMOUNT') requireInstance(lineDiscount.fields.amount, isMoney, `${at}.lineDiscount.amount`);

    if (!line.tax.isRecord) fail('invalid-instance', `${at}.tax`);
    requirePresent(line.tax.fields.classification, `${at}.tax.classification`);
    requireInstance(line.tax.fields.rate, isTaxRate, `${at}.tax.rate`);
  });

  if (document.lines.length === 0) fail('empty-document', 'lines');
}

/** Identificadores pelas funções de `shared-types`; a sua `DomainValidationError` → `invalid-reference`. */
const asReference = <Value>(parse: () => Value, field: string): Value => {
  try {
    return parse();
  } catch (error) {
    if (error instanceof DomainValidationError) throw new CommerceDomainError('invalid-reference', field);
    throw error;
  }
};

const tenantIdAt = (value: unknown, field: string): TenantId => asReference(() => parseTenantId(value, field), field);
const textIdAt = (value: unknown, field: string): string => asReference(() => parseRequiredText(value, field), field);

const policyReferenceAt = (reference: RawRecord<typeof REFERENCE_KEYS>, field: string): PolicyReference => {
  const { id, version } = reference.fields;
  if (!reference.isRecord) return fail('invalid-reference', field);
  if (typeof id !== 'string' || !POLICY_ID.test(id)) return fail('invalid-reference', `${field}.id`);
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1) {
    return fail('invalid-reference', `${field}.version`);
  }
  return Object.freeze({ id, version });
};

const sameReference = (left: PolicyReference, right: PolicyReference): boolean =>
  left.id === right.id && left.version === right.version;

interface LineIdentifiers {
  readonly tenantId: TenantId;
  readonly productId: string;
  readonly priceTenantId: TenantId;
  readonly priceListId: string;
  readonly promotionId: string | undefined;
  readonly arithmeticPolicy: PolicyReference;
  readonly taxBreakdownPolicy: PolicyReference;
}

/** Passo 2: identificadores e referências; versões misturadas; política e classificação. */
function checkReferences(
  document: RawDocument,
  context: ReadingPolicyContext,
): { readonly tenantId: TenantId; readonly lines: readonly LineIdentifiers[] } {
  const tenantId = tenantIdAt(document.fields.tenantId, 'tenantId');
  const identifiers = document.lines.map((line, index) => {
    const at = `lines[${index}]`;
    return {
      tenantId: tenantIdAt(line.fields.tenantId, `${at}.tenantId`),
      productId: textIdAt(line.fields.productId, `${at}.productId`),
      priceTenantId: tenantIdAt(line.price.fields.tenantId, `${at}.price.tenantId`),
      priceListId: textIdAt(line.price.fields.priceListId, `${at}.price.priceListId`),
      promotionId:
        line.promotion.kind === 'NONE'
          ? undefined
          : textIdAt(line.promotion.fields.promotionId, `${at}.promotion.promotionId`),
    };
  });
  const lines = document.lines.map((line, index) => {
    const at = `lines[${index}]`;
    const base = identifiers[index];
    if (base === undefined) return fail('invalid-instance', at);
    return {
      ...base,
      arithmeticPolicy: policyReferenceAt(line.arithmeticPolicy, `${at}.arithmeticPolicy`),
      taxBreakdownPolicy: policyReferenceAt(line.taxBreakdownPolicy, `${at}.taxBreakdownPolicy`),
    };
  });
  const first = lines[0];
  if (first === undefined) return fail('empty-document', 'lines');
  lines.forEach((line, index) => {
    if (!sameReference(line.arithmeticPolicy, first.arithmeticPolicy)) {
      fail('mixed-policy-version', `lines[${index}].arithmeticPolicy`);
    }
    if (!sameReference(line.taxBreakdownPolicy, first.taxBreakdownPolicy)) {
      fail('mixed-policy-version', `lines[${index}].taxBreakdownPolicy`);
    }
  });
  if (!sameReference(first.arithmeticPolicy, context.arithmeticPolicy)) fail('policy-mismatch', 'arithmeticPolicy');
  if (!sameReference(first.taxBreakdownPolicy, context.taxBreakdownPolicy)) fail('policy-mismatch', 'taxBreakdownPolicy');
  document.lines.forEach((line, index) => {
    if (line.tax.fields.classification !== DEMONSTRATION) fail('policy-mismatch', `lines[${index}].tax.classification`);
  });
  return { tenantId, lines };
}

/** Passo 3: nenhuma linha nem preço de outro tenant (comparação de valores normalizados). */
function checkTenants(tenantId: TenantId, lines: readonly LineIdentifiers[]): void {
  lines.forEach((line, index) => {
    if (line.tenantId !== tenantId) fail('tenant-mismatch', `lines[${index}].tenantId`);
    if (line.priceTenantId !== tenantId) fail('tenant-mismatch', `lines[${index}].price.tenantId`);
  });
}

/**
 * Passo 4: moeda. Com `AOA` como única moeda, nenhum valor exacto noutra moeda pode ser criado; a
 * verificação dos valores fica como defesa (exclusão justificada da SM-1-D §9.4).
 */
function checkCurrency(document: RawDocument): CurrencyCode {
  const currency = document.fields.currency;
  if (!isCurrencyCode(currency)) return fail('currency-mismatch', 'currency');
  const sameCurrency = (value: unknown, field: string): void => {
    if ((value as { readonly currency: CurrencyCode }).currency !== currency) fail('currency-mismatch', field);
  };
  document.lines.forEach((line, index) => {
    const at = `lines[${index}]`;
    sameCurrency(line.price.fields.unitPrice, `${at}.price.unitPrice`);
    if (line.promotion.kind === 'PROMOTIONAL_PRICE') sameCurrency(line.promotion.fields.unitPrice, `${at}.promotion.unitPrice`);
    if (line.lineDiscount.kind === 'AMOUNT') sameCurrency(line.lineDiscount.fields.amount, `${at}.lineDiscount.amount`);
  });
  if (document.documentDiscount.kind === 'AMOUNT') sameCurrency(document.documentDiscount.fields.amount, 'documentDiscount.amount');
  return currency;
}

/** Passo 5: posições inteiras seguras não negativas (todas), depois distintas. */
function checkPositions(document: RawDocument): readonly number[] {
  const positions = document.lines.map((line, index) => {
    const position = line.fields.originalPosition;
    if (typeof position !== 'number' || !Number.isSafeInteger(position) || position < 0) {
      return fail('invalid-position', `lines[${index}].originalPosition`);
    }
    return position;
  });
  const seen = new Set<number>();
  positions.forEach((position, index) => {
    if (seen.has(position)) fail('duplicate-position', `lines[${index}].originalPosition`);
    seen.add(position);
  });
  return positions;
}

/** Passo 6: quantidade, produto, preço e preço promocional na mesma unidade comercial. */
function checkUnits(document: RawDocument): void {
  document.lines.forEach((line, index) => {
    const at = `lines[${index}]`;
    const unit = (line.fields.quantity as CommercialQuantity).unit;
    if ((line.fields.unitSpec as ProductUnitSpec).commercialUnit !== unit) fail('unit-mismatch', `${at}.unitSpec`);
    if ((line.price.fields.unitPrice as UnitPrice).perUnit !== unit) fail('unit-mismatch', `${at}.price.unitPrice`);
    if (line.promotion.kind === 'PROMOTIONAL_PRICE' && (line.promotion.fields.unitPrice as UnitPrice).perUnit !== unit) {
      fail('unit-mismatch', `${at}.promotion.unitPrice`);
    }
  });
}

/** Passo 7: versão do preço presente e não vazia. */
function checkPriceVersions(document: RawDocument): readonly string[] {
  return document.lines.map((line, index) => {
    const version = line.price.fields.priceVersion;
    if (typeof version !== 'string' || version.trim().length === 0) {
      return fail('price-version-missing', `lines[${index}].price.priceVersion`);
    }
    return version;
  });
}

// ---------------------------------------------------------------------------------------------
// Cópias próprias tipadas e congeladas (só depois de toda a validação).
// ---------------------------------------------------------------------------------------------

const copyPromotion = (variant: RawVariant, promotionId: string | undefined): Promotion => {
  if (variant.kind === 'PERCENT') {
    return Object.freeze({
      kind: 'PERCENT',
      promotionId: promotionId ?? '',
      percent: variant.fields.percent as DiscountPercentage,
    });
  }
  if (variant.kind === 'PROMOTIONAL_PRICE') {
    return Object.freeze({
      kind: 'PROMOTIONAL_PRICE',
      promotionId: promotionId ?? '',
      unitPrice: variant.fields.unitPrice as UnitPrice,
    });
  }
  return Object.freeze({ kind: 'NONE' });
};

const copyLineDiscount = (variant: RawVariant): LineDiscount => {
  if (variant.kind === 'PERCENT') return Object.freeze({ kind: 'PERCENT', percent: variant.fields.percent as DiscountPercentage });
  if (variant.kind === 'AMOUNT') return Object.freeze({ kind: 'AMOUNT', amount: variant.fields.amount as Money });
  return Object.freeze({ kind: 'NONE' });
};

const copyDocumentDiscount = (variant: RawVariant): DocumentDiscount =>
  variant.kind === 'AMOUNT'
    ? Object.freeze({ kind: 'AMOUNT', amount: variant.fields.amount as Money })
    : Object.freeze({ kind: 'NONE' });

interface ValidatedDocument {
  readonly tenantId: TenantId;
  readonly currency: CurrencyCode;
  readonly lines: readonly CommercialLineInput[];
  readonly documentDiscount: DocumentDiscount;
  readonly arithmeticPolicy: PolicyReference;
  readonly taxBreakdownPolicy: PolicyReference;
}

function validateDocument(input: unknown, context: ReadingPolicyContext): ValidatedDocument {
  const document = readDocument(input);
  checkShape(document);
  const references = checkReferences(document, context);
  checkTenants(references.tenantId, references.lines);
  const currency = checkCurrency(document);
  const positions = checkPositions(document);
  checkUnits(document);
  const priceVersions = checkPriceVersions(document);

  const lines = document.lines.map((line, index): CommercialLineInput => {
    const ids = references.lines[index];
    const originalPosition = positions[index];
    const priceVersion = priceVersions[index];
    if (ids === undefined || originalPosition === undefined || priceVersion === undefined) {
      return fail('invalid-instance', `lines[${index}]`);
    }
    const price: PriceSnapshot = Object.freeze({
      tenantId: ids.priceTenantId,
      priceListId: ids.priceListId,
      priceVersion,
      unitPrice: line.price.fields.unitPrice as UnitPrice,
    });
    const tax: DemonstrationTax = Object.freeze({ classification: DEMONSTRATION, rate: line.tax.fields.rate as TaxRate });
    return Object.freeze({
      tenantId: ids.tenantId,
      originalPosition,
      productId: ids.productId,
      unitSpec: line.fields.unitSpec as ProductUnitSpec,
      quantity: line.fields.quantity as CommercialQuantity,
      price,
      promotion: copyPromotion(line.promotion, ids.promotionId),
      lineDiscount: copyLineDiscount(line.lineDiscount),
      tax,
      arithmeticPolicy: ids.arithmeticPolicy,
      taxBreakdownPolicy: ids.taxBreakdownPolicy,
    });
  });
  const first = lines[0];
  if (first === undefined) return fail('empty-document', 'lines');
  return {
    tenantId: references.tenantId,
    currency,
    lines: Object.freeze(lines),
    documentDiscount: copyDocumentDiscount(document.documentDiscount),
    arithmeticPolicy: first.arithmeticPolicy,
    taxBreakdownPolicy: first.taxBreakdownPolicy,
  };
}

// ---------------------------------------------------------------------------------------------
// Validação de leituras (SM-1b M1, D-291 (3)): só a etapa 0, sem etapas 1 a 4.
// ---------------------------------------------------------------------------------------------

const READING_KEYS = ['tenantId', 'currency', 'lines'] as const;
const NO_DOCUMENT_DISCOUNT: DocumentDiscount = Object.freeze({ kind: 'NONE' });

/**
 * Executa a etapa 0 de `calculateDemonstrationDocument` sobre as leituras, com desconto de documento
 * `NONE`, e devolve as cópias próprias validadas, normalizadas e congeladas. Lê `tenantId`, `currency`
 * e `lines` uma única vez; não lê nenhum outro campo da entrada. Não executa aritmética monetária,
 * descontos, rateio, imposto nem a porta injectada (o contexto nem a contém). Recusa exactamente as
 * entradas que a etapa 0 de `calculateDocument` recusaria, com a mesma razão e o mesmo campo.
 */
export function validateDemonstrationReadings(input: unknown, context: ReadingPolicyContext): readonly CommercialLineInput[] {
  const readings = readRecord(input, READING_KEYS);
  if (!readings.isRecord) return fail('invalid-instance', 'document');
  return validateDocument({ ...readings.fields, documentDiscount: NO_DOCUMENT_DISCOUNT }, context).lines;
}

// ---------------------------------------------------------------------------------------------
// Etapas 1 a 4 (SM-1-D §4.5 e §7.1, passos 1 a 6).
// ---------------------------------------------------------------------------------------------

interface LineAmounts {
  readonly gross: bigint;
  readonly promotionDiscount: bigint;
  readonly lineDiscount: bigint;
  readonly beforeDocumentDiscount: bigint;
}

/** Etapa 1 — passos 1 a 3 de uma linha, com intermédios exactos em `bigint`. */
function lineAmounts(line: CommercialLineInput, field: string): LineAmounts {
  const price = line.promotion.kind === 'PROMOTIONAL_PRICE' ? line.promotion.unitPrice : line.price.unitPrice;
  // Produto exacto de escala 4 + s; para cêntimos (escala 2) divide-se por 10^(2 + s).
  const gross = halfUpExact(price.scaledAmount * line.quantity.scaledAmount, 10n ** BigInt(2 + line.quantity.scale));
  moneyFromComputed(gross, 'AOA', `${field}.gross`);
  const promotionDiscount =
    line.promotion.kind === 'PERCENT' ? halfUpExact(gross * line.promotion.percent.scaledPercent, PERCENT_ONE) : 0n;
  const afterPromotion = gross - promotionDiscount;
  let lineDiscount = 0n;
  if (line.lineDiscount.kind === 'PERCENT') {
    lineDiscount = halfUpExact(afterPromotion * line.lineDiscount.percent.scaledPercent, PERCENT_ONE);
  } else if (line.lineDiscount.kind === 'AMOUNT') {
    lineDiscount = line.lineDiscount.amount.minorUnits;
    if (lineDiscount > afterPromotion) fail('discount-exceeds-total', `${field}.lineDiscount`);
  }
  return { gross, promotionDiscount, lineDiscount, beforeDocumentDiscount: afterPromotion - lineDiscount };
}

/** Etapa 2 — passo 4: rateio do desconto de documento **antes** de qualquer imposto. */
function documentDiscountShares(document: ValidatedDocument, amounts: readonly LineAmounts[]): readonly bigint[] {
  const discount = document.documentDiscount.kind === 'AMOUNT' ? document.documentDiscount.amount.minorUnits : 0n;
  const subtotal = amounts.reduce((sum, line) => sum + line.beforeDocumentDiscount, 0n);
  if (discount > subtotal) fail('discount-exceeds-total', 'documentDiscount');
  if (discount === 0n) return amounts.map(() => 0n);
  const allocation = allocateLargestRemainder(
    Money.fromMinorUnits(discount, document.currency),
    document.lines.map((line, index) => ({
      originalPosition: line.originalPosition,
      weight: amounts[index]?.beforeDocumentDiscount ?? 0n,
    })),
  );
  return allocation.map((share) => share.amount.minorUnits);
}

/** Etapa 3 — passo 5: a porta decompõe; o resultado tem de ser dois `Money` com soma igual ao final. */
function splitLine(context: DocumentPolicyContext, finalAmount: Money, tax: DemonstrationTax, field: string) {
  const breakdown = context.splitIncludedTax(finalAmount, tax);
  const { baseAmount, taxAmount } = copyFields(breakdown, ['baseAmount', 'taxAmount'] as const);
  if (!isMoney(baseAmount) || !isMoney(taxAmount)) return fail('tax-breakdown-inconsistent', field);
  if (baseAmount.currency !== finalAmount.currency || taxAmount.currency !== finalAmount.currency) {
    return fail('tax-breakdown-inconsistent', field);
  }
  if (baseAmount.minorUnits + taxAmount.minorUnits !== finalAmount.minorUnits) {
    return fail('tax-breakdown-inconsistent', field);
  }
  return { baseAmount, taxAmount };
}

/**
 * Executa os passos 1 a 6 sobre uma cópia validada. Um erro em qualquer etapa termina sem resultado
 * parcial; o resultado é congelado em profundidade e só contém cópias próprias e valores opacos.
 */
export function calculateDemonstrationDocument(input: unknown, context: DocumentPolicyContext): CommercialDocumentResult {
  const document = validateDocument(input, context);
  const currency = document.currency;
  const amounts = document.lines.map((line, index) => lineAmounts(line, `lines[${index}]`));
  const shares = documentDiscountShares(document, amounts);

  const lines = document.lines.map((line, index): CommercialLineResult => {
    const field = `lines[${index}]`;
    const amount = amounts[index];
    const share = shares[index];
    if (amount === undefined || share === undefined) return fail('invalid-instance', field);
    const finalAmount = Money.fromMinorUnits(amount.beforeDocumentDiscount - share, currency);
    const { baseAmount, taxAmount } = splitLine(context, finalAmount, line.tax, field);
    return Object.freeze({
      input: line,
      gross: Money.fromMinorUnits(amount.gross, currency),
      promotionDiscount: Money.fromMinorUnits(amount.promotionDiscount, currency),
      lineDiscount: Money.fromMinorUnits(amount.lineDiscount, currency),
      amountBeforeDocumentDiscount: Money.fromMinorUnits(amount.beforeDocumentDiscount, currency),
      documentDiscount: Money.fromMinorUnits(share, currency),
      finalAmount,
      baseAmount,
      taxAmount,
      arithmeticPolicy: line.arithmeticPolicy,
      taxBreakdownPolicy: line.taxBreakdownPolicy,
    });
  });

  // Etapa 4 — passo 6: totais e resumo por taxa são somas das linhas (SM-1-D §8).
  const sum = (pick: (line: CommercialLineResult) => Money, field: string): Money =>
    moneyFromComputed(
      lines.reduce((total, line) => total + pick(line).minorUnits, 0n),
      currency,
      field,
    );
  const rates = new Map<bigint, { readonly rate: TaxRate; readonly lines: CommercialLineResult[] }>();
  for (const line of lines) {
    const rate = line.input.tax.rate;
    const group = rates.get(rate.scaledPercent);
    if (group === undefined) rates.set(rate.scaledPercent, { rate, lines: [line] });
    else group.lines.push(line);
  }
  const taxSummary = [...rates.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([, group]): TaxSummaryEntry => {
      const total = (pick: (line: CommercialLineResult) => Money, field: string): Money =>
        moneyFromComputed(
          group.lines.reduce((value, line) => value + pick(line).minorUnits, 0n),
          currency,
          field,
        );
      return Object.freeze({
        classification: DEMONSTRATION,
        rate: group.rate,
        taxBreakdownPolicy: document.taxBreakdownPolicy,
        baseAmount: total((line) => line.baseAmount, 'taxSummary.baseAmount'),
        taxAmount: total((line) => line.taxAmount, 'taxSummary.taxAmount'),
        finalAmount: total((line) => line.finalAmount, 'taxSummary.finalAmount'),
      });
    });

  return Object.freeze({
    tenantId: document.tenantId,
    currency,
    arithmeticPolicy: document.arithmeticPolicy,
    taxBreakdownPolicy: document.taxBreakdownPolicy,
    lines: Object.freeze(lines),
    documentDiscount: sum((line) => line.documentDiscount, 'documentDiscount'),
    totalAmount: sum((line) => line.finalAmount, 'totalAmount'),
    baseAmount: sum((line) => line.baseAmount, 'baseAmount'),
    taxAmount: sum((line) => line.taxAmount, 'taxAmount'),
    taxSummary: Object.freeze(taxSummary),
  });
}
