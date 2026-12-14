import { describe, expect, it } from 'vitest';

import {
  CommercialQuantity,
  createAritDemo1Policy,
  InputQuantity,
  ProductUnitSpec,
  toCommercialQuantity,
  UnitPrice,
  type CommercialArithmeticPolicy,
  type CommercialLineInput,
  type CommercialUnit,
  type DocumentDiscount,
  type LineDiscount,
  type Promotion,
} from '../packages/commerce/src/index';
import {
  mergeUnitReadings,
  type MergedSupermarketLine,
  type UnitReadingMergeContext,
} from '../packages/retail-supermarket/src/index';
import type { TenantId } from '../packages/shared-types/src/index';
import { INT64_MAX, outcomeOf, reasonOf, seededRandom } from './support/commerce-fixtures';
import {
  demoPolicy,
  documentOf,
  lineOf,
  money,
  percent,
  TENANT_A,
  TENANT_B,
  withLine,
  without,
} from './support/commerce-document-fixtures';

// SM-1b M2 (D-291, mandato SM-1b §2): fusão sectorial de leituras UN antes de commerce.calculateDocument.
// Vectores SM1B-01..22 da SM-1b-D-M §8 com as correcções normativas da D-291. Resultados demonstrativos,
// sem validade fiscal (ARIT-DEMO-1 / TAX-DEMO-A).

interface ReadingSpec {
  readonly unit?: CommercialUnit;
  readonly quantity?: string;
  readonly price?: string;
  readonly rate?: string;
  readonly productId?: string;
  readonly promotion?: Promotion;
  readonly lineDiscount?: LineDiscount;
  readonly tenantId?: TenantId;
}

/** Leitura demonstrativa; por omissão, água de 1,5 L a 350,00 Kz, 1 UN. */
const reading = (position: number, spec: ReadingSpec = {}): CommercialLineInput =>
  withLine(
    lineOf({
      position,
      unit: spec.unit ?? 'UN',
      quantity: spec.quantity ?? '1',
      price: spec.price ?? '350',
      rate: spec.rate ?? '14',
      ...(spec.promotion === undefined ? {} : { promotion: spec.promotion }),
      ...(spec.lineDiscount === undefined ? {} : { lineDiscount: spec.lineDiscount }),
      ...(spec.tenantId === undefined ? {} : { tenantId: spec.tenantId }),
    }),
    { productId: spec.productId ?? 'DEMO-AGUA-15' },
  );
const priceWith = (line: CommercialLineInput, patch: Readonly<Record<string, unknown>>): CommercialLineInput =>
  withLine(line, { price: { ...line.price, ...patch } });

const contextOf = (
  tenantId: TenantId = TENANT_A,
  policy: CommercialArithmeticPolicy = demoPolicy,
): UnitReadingMergeContext => ({ tenantId, currency: 'AOA', policy });
const merge = (readings: readonly unknown[], context: UnitReadingMergeContext = contextOf()) =>
  mergeUnitReadings(readings as CommercialLineInput[], context);
const mergeAction = (readings: readonly unknown[], context?: UnitReadingMergeContext) => () => merge(readings, context);
const linesOf = (merged: readonly MergedSupermarketLine[]): CommercialLineInput[] => merged.map((entry) => entry.line);
const calculate = (lines: readonly CommercialLineInput[], discount?: DocumentDiscount) =>
  demoPolicy.calculateDocument(documentOf(lines, discount));
/** Leituras fundidas e depois calculadas por commerce, como fará a composição futura. */
const calculateMerged = (readings: readonly CommercialLineInput[], discount?: DocumentDiscount) =>
  calculate(linesOf(merge(readings)), discount);
const summary = (merged: readonly MergedSupermarketLine[]) =>
  merged.map((entry) => ({
    position: entry.line.originalPosition,
    productId: entry.line.productId,
    quantity: entry.line.quantity.scaledAmount,
    sources: [...entry.sourcePositions],
  }));
const times = (count: number, spec: ReadingSpec = {}): CommercialLineInput[] =>
  Array.from({ length: count }, (_, position) => reading(position, spec));

/** Valores observáveis: os tipos opacos são comparados pelo `toDto` (campos privados). */
const plain = (value: unknown): unknown => {
  if (typeof value !== 'object' || value === null) return value;
  if (value instanceof ProductUnitSpec) return { commercialUnit: value.commercialUnit, inputUnits: [...value.inputUnits] };
  const dto = (value as { readonly toDto?: unknown }).toDto;
  if (typeof dto === 'function') return (dto as () => unknown).call(value);
  if (Array.isArray(value)) return value.map(plain);
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, plain(entry)]));
};

const expectDeepFrozen = (value: unknown): void => {
  if (typeof value !== 'object' || value === null) return;
  expect(Object.isFrozen(value)).toBe(true);
  for (const key of Object.keys(value)) expectDeepFrozen((value as Record<string, unknown>)[key]);
};

const permutations = <Value>(values: readonly Value[]): Value[][] =>
  values.length <= 1
    ? [[...values]]
    : values.flatMap((value, index) =>
        permutations([...values.slice(0, index), ...values.slice(index + 1)]).map((rest) => [value, ...rest]),
      );

describe('retail-supermarket mergeUnitReadings — demonstration vectors (SM-1b M2)', () => {
  it('[SM1B-01] [V-01] three readings of 1 UN at 0.3333 merge into 3 UN = 1.00; separate lines give 0.99', () => {
    const readings = times(3, { price: '0.3333' });
    const merged = merge(readings);
    expect(summary(merged)).toEqual([{ position: 0, productId: 'DEMO-AGUA-15', quantity: 3n, sources: [0, 1, 2] }]);
    expect(calculateMerged(readings).totalAmount.minorUnits).toBe(100n);
    expect(calculate(readings).totalAmount.minorUnits).toBe(99n);
  });

  it('[SM1B-02] [V-08] three waters of 350.00 merge: tax 128.95 (separate 128.97), total 1 050.00 in both', () => {
    const readings = times(3);
    const merged = calculateMerged(readings);
    const separate = calculate(readings);
    expect(merged.lines).toHaveLength(1);
    expect(merged.taxAmount.minorUnits).toBe(12_895n);
    expect(separate.taxAmount.minorUnits).toBe(12_897n);
    expect(merged.totalAmount.minorUnits).toBe(105_000n);
    expect(separate.totalAmount.minorUnits).toBe(105_000n);
  });

  it('[SM1B-03] [CA-06.7] two readings of the same UN item: one line of 2, total 700.00, tax 85.97 (separate 85.98)', () => {
    const readings = times(2);
    const merged = merge(readings);
    expect(summary(merged)).toEqual([{ position: 0, productId: 'DEMO-AGUA-15', quantity: 2n, sources: [0, 1] }]);
    const result = calculate(linesOf(merged));
    expect(result.lines).toHaveLength(1);
    expect(result.totalAmount.minorUnits).toBe(70_000n);
    expect(result.taxAmount.minorUnits).toBe(8_597n);
    expect(result.baseAmount.minorUnits).toBe(61_403n);
    expect(calculate(readings).taxAmount.minorUnits).toBe(8_598n);
    expect(calculate(readings).totalAmount.minorUnits).toBe(70_000n);
  });

  it('[SM1B-04] never merges KG, including a G entry converted to KG before the line', () => {
    const banana = (position: number, quantity: CommercialQuantity | string): CommercialLineInput => {
      const line = reading(position, { unit: 'KG', quantity: '0.755', price: '1299.99', productId: 'DEMO-BANANA' });
      return typeof quantity === 'string' ? line : withLine(line, { quantity });
    };
    const fromGrams = toCommercialQuantity(InputQuantity.parse('755', 'G'), ProductUnitSpec.create('KG', ['KG', 'G']));
    expect(fromGrams.unit).toBe('KG');
    const merged = merge([banana(0, '0.755'), banana(1, fromGrams), banana(2, '0.755')]);
    expect(summary(merged)).toEqual([
      { position: 0, productId: 'DEMO-BANANA', quantity: 755n, sources: [0] },
      { position: 1, productId: 'DEMO-BANANA', quantity: 755n, sources: [1] },
      { position: 2, productId: 'DEMO-BANANA', quantity: 755n, sources: [2] },
    ]);
    expect(merged.every((entry) => entry.line.quantity.unit === 'KG')).toBe(true);
  });

  it('[SM1B-05] keeps lines separate for another price, list, version, promotional price or product; snapshots preserved', () => {
    const variants: readonly (readonly [string, CommercialLineInput])[] = [
      ['price', reading(1, { price: '351' })],
      ['list', priceWith(reading(1), { priceListId: 'other-list' })],
      ['version', priceWith(reading(1), { priceVersion: 'v2' })],
      ['product', reading(1, { productId: 'DEMO-AGUA-05' })],
      [
        'promotional price',
        reading(1, { promotion: { kind: 'PROMOTIONAL_PRICE', promotionId: 'P', unitPrice: UnitPrice.parse('300', 'AOA', 'UN') } }),
      ],
    ];
    const promotional = reading(0, {
      promotion: { kind: 'PROMOTIONAL_PRICE', promotionId: 'P', unitPrice: UnitPrice.parse('299', 'AOA', 'UN') },
    });
    for (const [label, other] of variants) {
      const base = label === 'promotional price' ? promotional : reading(0);
      const merged = merge([base, other, base === promotional ? reading(2, { promotion: promotional.promotion }) : reading(2)]);
      expect(merged.map((entry) => [...entry.sourcePositions]), label).toEqual([[0, 2], [1]]);
      // O instantâneo da linha separada é o validado, sem ser reescrito pela fusão.
      expect(plain(merged[1]?.line.price), label).toEqual(plain(demoPolicy.validateReadings({ tenantId: TENANT_A, currency: 'AOA', lines: [other] })[0]?.price));
    }
  });

  it('[SM1B-06] merges identical percentage promotion and discount; any difference keeps lines separate', () => {
    const promo = (id: string, value: string): Promotion => ({ kind: 'PERCENT', promotionId: id, percent: percent(value) });
    const off = (value: string): LineDiscount => ({ kind: 'PERCENT', percent: percent(value) });
    const same = merge([
      reading(0, { promotion: promo('P5', '5'), lineDiscount: off('10') }),
      reading(1, { promotion: promo('P5', '5.0000'), lineDiscount: off('10.00') }),
    ]);
    expect(summary(same)).toEqual([{ position: 0, productId: 'DEMO-AGUA-15', quantity: 2n, sources: [0, 1] }]);
    const different: readonly (readonly [ReadingSpec, ReadingSpec])[] = [
      [{ promotion: promo('P5', '5') }, { promotion: promo('P5', '6') }],
      [{ promotion: promo('P5', '5') }, { promotion: promo('P6', '5') }],
      [{ promotion: promo('P5', '5') }, {}],
      [{ lineDiscount: off('5') }, { lineDiscount: off('10') }],
      [{ lineDiscount: off('5') }, {}],
      [{ promotion: promo('P5', '5') }, { lineDiscount: off('5') }],
    ];
    different.forEach(([left, right], index) => {
      expect(merge([reading(0, left), reading(1, right)]), `case ${index}`).toHaveLength(2);
    });
  });

  it('[SM1B-07] keeps different tax rates as separate lines and refuses different policy references', () => {
    const merged = merge([reading(0, { rate: '14' }), reading(1, { rate: '5' }), reading(2, { rate: '14' })]);
    expect(merged.map((entry) => [...entry.sourcePositions])).toEqual([[0, 2], [1]]);
    expect(calculate(linesOf(merged)).taxSummary).toHaveLength(2);
    expect(outcomeOf(mergeAction([reading(0), withLine(reading(1), { arithmeticPolicy: { id: 'ARIT-DEMO-1', version: 2 } })]))).toEqual({
      reason: 'mixed-policy-version',
      field: 'lines[1].arithmeticPolicy',
    });
    expect(outcomeOf(mergeAction([reading(0), withLine(reading(1), { taxBreakdownPolicy: { id: 'TAX-DEMO-B', version: 1 } })]))).toEqual({
      reason: 'mixed-policy-version',
      field: 'lines[1].taxBreakdownPolicy',
    });
    const otherPolicy = [0, 1].map((position) => withLine(reading(position), { taxBreakdownPolicy: { id: 'TAX-DEMO-B', version: 1 } }));
    expect(outcomeOf(mergeAction(otherPolicy))).toEqual({ reason: 'policy-mismatch', field: 'taxBreakdownPolicy' });
  });

  it('[SM1B-08] never merges a line discount by amount (option A): each reading keeps its discount', () => {
    const fifty: LineDiscount = { kind: 'AMOUNT', amount: money('50.00') };
    const readings = times(3, { lineDiscount: fifty });
    const merged = merge(readings);
    expect(merged.map((entry) => [...entry.sourcePositions])).toEqual([[0], [1], [2]]);
    const result = calculate(linesOf(merged));
    expect(result.totalAmount.minorUnits).toBe(90_000n);
    expect(result.lines.reduce((sum, line) => sum + line.lineDiscount.minorUnits, 0n)).toBe(15_000n);
    // Uma leitura com desconto em valor não absorve nem é absorvida pelas outras.
    const mixed = merge([reading(0), reading(1, { lineDiscount: fifty }), reading(2), reading(3, { lineDiscount: fifty })]);
    expect(mixed.map((entry) => [...entry.sourcePositions])).toEqual([[0, 2], [1], [3]]);
  });

  it('[SM1B-09] never merges across tenants: the composition tenant decides; positive isolation for B', () => {
    expect(outcomeOf(mergeAction([reading(0), reading(1, { tenantId: TENANT_B })]))).toEqual({
      reason: 'tenant-mismatch',
      field: 'lines[1].tenantId',
    });
    expect(outcomeOf(mergeAction([reading(0), priceWith(reading(1), { tenantId: TENANT_B })]))).toEqual({
      reason: 'tenant-mismatch',
      field: 'lines[1].price.tenantId',
    });
    const ofB = times(2, { tenantId: TENANT_B });
    expect(outcomeOf(mergeAction(ofB, contextOf(TENANT_A)))).toEqual({ reason: 'tenant-mismatch', field: 'lines[0].tenantId' });
    const merged = merge(ofB, contextOf(TENANT_B));
    expect(merged).toHaveLength(1);
    expect(merged[0]?.line.tenantId).toBe(TENANT_B);
    expect(merged[0]?.line.price.tenantId).toBe(TENANT_B);
  });

  it('[SM1B-10] refuses a quantity sum above INT64_MAX with arithmetic-overflow on the first exceeding reading', () => {
    const big = (position: number, quantity: bigint, productId = 'DEMO-AGUA-15') =>
      reading(position, { quantity: quantity.toString(), price: '0.01', productId });
    expect(outcomeOf(mergeAction([big(0, INT64_MAX), big(1, 1n)]))).toEqual({
      reason: 'arithmetic-overflow',
      field: 'lines[1].quantity',
    });
    const half = 2n ** 62n;
    // A primeira leitura que excede, pela ordem de entrada, noutro grupo depois de leituras de outros produtos.
    expect(outcomeOf(mergeAction([big(0, half), big(1, 1n, 'OTHER'), big(2, half - 1n), big(3, 5n, 'OTHER'), big(4, 1n)]))).toEqual({
      reason: 'arithmetic-overflow',
      field: 'lines[4].quantity',
    });
    // Exactamente no limite: aceite e exacto (nunca `number`, que arredondaria para 2^63).
    const atLimit = merge([big(0, INT64_MAX - 1n), big(1, 1n)]);
    expect(atLimit[0]?.line.quantity.scaledAmount).toBe(INT64_MAX);
    expect(merge([big(0, 2n ** 53n + 1n), big(1, 2n)])[0]?.line.quantity.scaledAmount).toBe(2n ** 53n + 3n);
    // KG nunca é somado: quantidades máximas em linhas próprias não excedem.
    const kg = [0, 1].map((position) => reading(position, { unit: 'KG', quantity: '9223372036854775.807', price: '0.01' }));
    expect(merge(kg)).toHaveLength(2);
  });

  it('[SM1B-11] uses the smallest position, first-occurrence order, and values per position invariant to permutations', () => {
    const a = (position: number) => reading(position, { price: '1', productId: 'A' });
    const b = (position: number) => reading(position, { price: '2', productId: 'B' });
    expect(summary(merge([a(2), b(1), a(0)]))).toEqual([
      { position: 0, productId: 'A', quantity: 2n, sources: [0, 2] },
      { position: 1, productId: 'B', quantity: 1n, sources: [1] },
    ]);
    expect(summary(merge([b(1), a(2), a(0)])).map((entry) => entry.productId)).toEqual(['B', 'A']);
    // A(2) = 2,00 e B = 2,00: o desempate do maior resto depende da posição atribuída (L-02).
    const discount: DocumentDiscount = { kind: 'AMOUNT', amount: money('0.01') };
    const byPosition = (readings: readonly CommercialLineInput[]) =>
      Object.fromEntries(
        calculateMerged(readings, discount).lines.map((line) => [
          line.input.originalPosition,
          [line.input.quantity.scaledAmount, line.documentDiscount.minorUnits, line.finalAmount.minorUnits, line.taxAmount.minorUnits],
        ]),
      );
    const expected = byPosition([a(0), b(1), a(2)]);
    expect(Object.keys(expected)).toEqual(['0', '1']);
    for (const order of permutations([a(0), b(1), a(2)])) expect(byPosition(order)).toEqual(expected);
  });

  it('[SM1B-12] is unaffected by later caller changes, reads each field once and returns deeply frozen own lines', () => {
    let quantityReads = 0;
    const genuine = reading(1, { quantity: '2' });
    const unstable = {
      ...genuine,
      get quantity(): unknown {
        quantityReads += 1;
        return quantityReads === 1 ? genuine.quantity : CommercialQuantity.parse('1000', 'UN');
      },
    };
    const first = reading(0) as CommercialLineInput & { productId: string };
    const readings: unknown[] = [first, unstable];
    const merged = merge(readings);
    expect(quantityReads).toBe(1);
    expect(merged[0]?.line.quantity.scaledAmount).toBe(3n);
    first.productId = 'changed';
    readings.push(reading(2));
    expect(summary(merged)).toEqual([{ position: 0, productId: 'DEMO-AGUA-15', quantity: 3n, sources: [0, 1] }]);
    expectDeepFrozen(merged);
    expect(merged[0]?.line).not.toBe(first);
    expect(Object.isFrozen(first)).toBe(false);
    expect(Object.isFrozen(readings)).toBe(false);
    expect(() => {
      (merged as MergedSupermarketLine[]).push({ line: reading(9), sourcePositions: [9] });
    }).toThrow(TypeError);
    // O contexto é lido uma única vez.
    const reads = { tenantId: 0, currency: 0, policy: 0 };
    const context = {
      get tenantId(): TenantId {
        reads.tenantId += 1;
        return TENANT_A;
      },
      get currency(): 'AOA' {
        reads.currency += 1;
        return 'AOA';
      },
      get policy(): CommercialArithmeticPolicy {
        reads.policy += 1;
        return demoPolicy;
      },
    };
    expect(merge(times(2), context)).toHaveLength(1);
    expect(reads).toEqual({ tenantId: 1, currency: 1, policy: 1 });
  });
});

describe('retail-supermarket mergeUnitReadings — positions, security and properties (SM-1b M2)', () => {
  it('[SM1B-14] merges non-adjacent readings: A, B, A gives A(2) at the position of A, then B', () => {
    const b = reading(1, { productId: 'DEMO-PAO', price: '150' });
    expect(summary(merge([reading(0), b, reading(2)]))).toEqual([
      { position: 0, productId: 'DEMO-AGUA-15', quantity: 2n, sources: [0, 2] },
      { position: 1, productId: 'DEMO-PAO', quantity: 1n, sources: [1] },
    ]);
  });

  it('[SM1B-15] refuses a forged, negative or proxied quantity in an absorbable reading; never sums it', () => {
    const genuine = reading(2);
    const forged: readonly unknown[] = [
      { unit: 'UN', scale: 0, scaledAmount: 1n },
      { unit: 'UN', scale: 0, scaledAmount: -1n },
      structuredClone(genuine.quantity),
      Object.create(CommercialQuantity.prototype) as unknown,
      Object.create(genuine.quantity, { scaledAmount: { value: -1n } }) as unknown,
      new Proxy(genuine.quantity, {}),
    ];
    for (const quantity of forged) {
      expect(outcomeOf(mergeAction([reading(0), reading(1), withLine(genuine, { quantity })]))).toEqual({
        reason: 'invalid-instance',
        field: 'lines[2].quantity',
      });
    }
    // Preço forjado de igual valor também é recusado, nunca comparado por valor.
    expect(
      outcomeOf(mergeAction([reading(0), priceWith(reading(1), { unitPrice: { scaledAmount: 3_500_000n, currency: 'AOA', perUnit: 'UN' } })])),
    ).toEqual({ reason: 'invalid-instance', field: 'lines[1].price.unitPrice' });
  });

  it('[SM1B-16] refuses duplicated positions, a resubmitted reading and merged output mixed with readings', () => {
    expect(outcomeOf(mergeAction([reading(0), reading(1), reading(1)]))).toEqual({
      reason: 'duplicate-position',
      field: 'lines[2].originalPosition',
    });
    expect(outcomeOf(mergeAction([reading(5), reading(5, { productId: 'OTHER' })]))).toEqual({
      reason: 'duplicate-position',
      field: 'lines[1].originalPosition',
    });
    const merged = linesOf(merge([reading(0), reading(1)]));
    expect(outcomeOf(mergeAction([reading(0), ...merged]))).toEqual({ reason: 'duplicate-position', field: 'lines[1].originalPosition' });
  });

  it('[SM1B-17] is deterministic on the same readings, conserves quantities and keeps complete provenance', () => {
    const random = seededRandom(0x5b17);
    const catalogue = ['A', 'B', 'C'] as const;
    for (let sample = 0; sample < 60; sample += 1) {
      const count = 1 + random(10);
      const readings = Array.from({ length: count }, (_, index) => {
        const product = catalogue[random(catalogue.length)] ?? 'A';
        const kg = random(5) === 0;
        return reading(index * 3 + random(3), {
          productId: product,
          unit: kg ? 'KG' : 'UN',
          quantity: kg ? '0.5' : String(1 + random(4)),
          price: product === 'C' ? '0.3333' : '2',
          ...(random(4) === 0 ? { lineDiscount: { kind: 'AMOUNT', amount: money('0.10') } as const } : {}),
        });
      });
      const first = merge(readings);
      expect(plain(merge(readings))).toEqual(plain(first));
      // Proveniência: cada posição aparece uma vez; a linha tem a menor; a ordem segue a primeira ocorrência.
      const sources = first.flatMap((entry) => [...entry.sourcePositions]);
      expect([...sources].sort((x, y) => x - y)).toEqual(readings.map((line) => line.originalPosition).sort((x, y) => x - y));
      for (const entry of first) {
        expect(entry.line.originalPosition).toBe(entry.sourcePositions[0]);
        expect([...entry.sourcePositions]).toEqual([...entry.sourcePositions].sort((x, y) => x - y));
        // Conservação por grupo.
        const absorbed = readings.filter((line) => entry.sourcePositions.includes(line.originalPosition));
        expect(absorbed.reduce((sum, line) => sum + line.quantity.scaledAmount, 0n)).toBe(entry.line.quantity.scaledAmount);
      }
      const firstIndexes = first.map((entry) => readings.findIndex((line) => entry.sourcePositions.includes(line.originalPosition)));
      expect(firstIndexes).toEqual([...firstIndexes].sort((x, y) => x - y));
      // Invariância por grupo a permutações com posições fixas.
      const shuffled = [...readings].reverse();
      const byPosition = (merged: readonly MergedSupermarketLine[]) =>
        new Map(merged.map((entry) => [entry.line.originalPosition, plain(entry)]));
      expect(byPosition(merge(shuffled))).toEqual(byPosition(first));
      const discount: DocumentDiscount = { kind: 'AMOUNT', amount: money('0.07') };
      const amounts = (lines: readonly CommercialLineInput[]) =>
        new Map(calculate(lines, discount).lines.map((line) => [line.input.originalPosition, plain(line)]));
      expect(amounts(linesOf(merge(shuffled)))).toEqual(amounts(linesOf(first)));
    }
  });

  it('[SM1B-18] compares normalized identifiers: spaces in productId and tenant case still merge (transitively)', () => {
    const upper = TENANT_A.toUpperCase() as TenantId;
    const merged = merge(
      [
        reading(0, { productId: 'DEMO-AGUA-15' }),
        reading(1, { productId: '  DEMO-AGUA-15 ', tenantId: upper }),
        priceWith(reading(2, { productId: 'DEMO-AGUA-15  ' }), { priceListId: ' demo-list', tenantId: upper }),
      ],
      contextOf(upper),
    );
    expect(summary(merged)).toEqual([{ position: 0, productId: 'DEMO-AGUA-15', quantity: 3n, sources: [0, 1, 2] }]);
    expect(merged[0]?.line.tenantId).toBe(TENANT_A);
    expect(merged[0]?.line.price.priceListId).toBe('demo-list');
  });

  it('[SM1B-19] merges equal percentage discount or promotion on 3 × 0.3333 at 5 %: 0.95 (separate 0.93), declared effect', () => {
    for (const spec of [
      { lineDiscount: { kind: 'PERCENT', percent: percent('5') } },
      { promotion: { kind: 'PERCENT', promotionId: 'P5', percent: percent('5') } },
    ] as const) {
      const readings = times(3, { price: '0.3333', ...spec });
      expect(merge(readings)).toHaveLength(1);
      expect(calculateMerged(readings).totalAmount.minorUnits).toBe(95n);
      expect(calculate(readings).totalAmount.minorUnits).toBe(93n);
    }
  });

  it('[SM1B-20] refuses an empty list with empty-document, as commerce does', () => {
    expect(outcomeOf(mergeAction([]))).toEqual({ reason: 'empty-document', field: 'lines' });
  });

  it('[SM1B-21] never merges L: two equal readings stay two lines', () => {
    const milk = (position: number) => reading(position, { unit: 'L', quantity: '1.000', price: '450', productId: 'DEMO-LEITE' });
    expect(summary(merge([milk(0), milk(1)]))).toEqual([
      { position: 0, productId: 'DEMO-LEITE', quantity: 1000n, sources: [0] },
      { position: 1, productId: 'DEMO-LEITE', quantity: 1000n, sources: [1] },
    ]);
  });

  it('[SM1B-22] refuses exactly what stage 0 refuses, with the same reason and field, on seeded readings', () => {
    const random = seededRandom(0x5b22);
    const mutations: readonly ((line: CommercialLineInput) => unknown)[] = [
      (line) => line,
      (line) => line,
      (line) => line,
      (line) => withLine(line, { quantity: { unit: 'UN', scale: 0, scaledAmount: -1n } }),
      (line) => withLine(line, { tenantId: TENANT_B }),
      (line) => priceWith(line, { tenantId: TENANT_B }),
      (line) => withLine(line, { productId: '   ' }),
      (line) => withLine(line, { productId: ' DEMO-AGUA-15 ' }),
      (line) => withLine(line, { originalPosition: 0 }),
      (line) => withLine(line, { arithmeticPolicy: { id: 'ARIT-DEMO-1', version: 2 } }),
      (line) => withLine(line, { tax: { classification: 'OTHER', rate: line.tax.rate } }),
      (line) => priceWith(line, { priceVersion: '' }),
      (line) => priceWith(line, { unitPrice: UnitPrice.parse('1', 'AOA', 'KG') }),
      (line) => withLine(line, { lineDiscount: { kind: 'AMOUNT', amount: money('999.99') } }),
      (line) => without(line, 'unitSpec'),
      () => null,
    ];
    let refused = 0;
    let accepted = 0;
    for (let sample = 0; sample < 400; sample += 1) {
      const lines = Array.from({ length: 1 + random(4) }, (_, position) => {
        const mutation = mutations[random(mutations.length)];
        const base = reading(position, { quantity: String(1 + random(3)) });
        return mutation === undefined ? base : mutation(base);
      });
      const validated = outcomeOf(() => demoPolicy.validateReadings({ tenantId: TENANT_A, currency: 'AOA', lines: lines as CommercialLineInput[] }));
      const merged = outcomeOf(mergeAction(lines));
      expect(merged, `sample ${sample}`).toEqual(validated);
      if (validated.reason === 'ok') {
        accepted += 1;
        // A saída fundida passa a etapa 0 de commerce; só restam erros das etapas 1 a 4.
        expect(['ok', 'discount-exceeds-total']).toContain(reasonOf(() => calculateMerged(lines as CommercialLineInput[])));
      } else {
        refused += 1;
      }
    }
    expect(refused).toBeGreaterThan(100);
    expect(accepted).toBeGreaterThan(20);
  });

  it('[SM1B-P1] only calls validateReadings on the policy: no calculation and no tax port during the merge', () => {
    const calls: string[] = [];
    let portCalls = 0;
    const base = createAritDemo1Policy({
      reference: { id: 'TAX-DEMO-A', version: 1 },
      splitIncludedTax: () => {
        portCalls += 1;
        throw new Error('port must not be called');
      },
    });
    const policy: CommercialArithmeticPolicy = {
      reference: base.reference,
      taxBreakdown: base.taxBreakdown,
      calculateDocument: (input) => {
        calls.push('calculateDocument');
        return base.calculateDocument(input);
      },
      validateReadings: (input) => {
        calls.push('validateReadings');
        return base.validateReadings(input);
      },
      allocate: (amount, parts) => {
        calls.push('allocate');
        return base.allocate(amount, parts);
      },
      calculateAccumulatedFinalReturn: (input) => {
        calls.push('calculateAccumulatedFinalReturn');
        return base.calculateAccumulatedFinalReturn(input);
      },
    };
    // Um bruto não representável só seria recusado pelo cálculo, nunca pela fusão.
    const huge = [0, 1].map((position) => reading(position, { quantity: '4611686018427387903', price: '922337203685477.5807' }));
    expect(merge(huge, contextOf(TENANT_A, policy))[0]?.line.quantity.scaledAmount).toBe(2n ** 63n - 2n);
    expect(calls).toEqual(['validateReadings']);
    expect(portCalls).toBe(0);
    expect(reasonOf(() => policy.calculateDocument(documentOf(linesOf(merge(huge, contextOf(TENANT_A, policy))))))).toBe(
      'arithmetic-overflow',
    );
  });
});
