import { describe, expect, it } from 'vitest';

import {
  ARIT_DEMO_1,
  createAritDemo1Policy,
  createTaxDemoAPolicy,
  InputQuantity,
  Money,
  ProductUnitSpec,
  TAX_DEMO_A,
  TaxRate,
  toCommercialQuantity,
  type CommercialDocumentResult,
} from '../packages/commerce/src/index';
import { cents, INT64_MAX, reasonOf, seededRandom } from './support/commerce-fixtures';
import {
  demoPolicy,
  documentOf,
  f17Document,
  lineOf,
  money,
  percent,
  repeatedLines,
  TENANT_A,
  withLine,
} from './support/commerce-document-fixtures';

// SM-1a-M2: documento demonstrativo por etapas com ARIT-DEMO-1 / TAX-DEMO-A (SM-1-D §4.5, §8, §9.1).
// V-13 e V-14 pertencem à SM-3; V-01 e V-08 só provam aqui a parte aritmética (a fusão é da SM-1b).
const calculate = (...args: Parameters<typeof documentOf>): CommercialDocumentResult =>
  demoPolicy.calculateDocument(documentOf(...args));
const totalTax = (result: CommercialDocumentResult): string => cents(result.taxAmount.minorUnits);
const RATE_14 = 140_000n;
const variantA = (amount: bigint): { base: bigint; tax: bigint } => {
  const tax = (amount * RATE_14 + 1_000_000n + RATE_14 - 1n) / (1_000_000n + RATE_14);
  return { base: amount - tax, tax };
};

describe('commerce document — demonstration vectors', () => {
  it('[V-01] arithmetic only: one line of 3 × 0.3333 is 1.00; three lines of 1 are 0.99 (no merging here)', () => {
    expect(cents(calculate([lineOf({ position: 0, quantity: '3', price: '0.3333' })]).totalAmount.minorUnits)).toBe('1.00');
    expect(cents(calculate(repeatedLines(3, '0.3333')).totalAmount.minorUnits)).toBe('0.99');
  });

  it('[V-02] 0.755 KG × 1 299.9900/KG is 981.49 (exact 981.4924500, half-up)', () => {
    const result = calculate([lineOf({ position: 0, unit: 'KG', quantity: '0.755', price: '1299.99' })]);
    expect(result.lines[0]?.gross.toCanonicalString()).toBe('981.49');
  });

  it('[U-04] converts 755 G before pricing per KG; never 981 492.45', () => {
    const spec = ProductUnitSpec.create('KG', ['KG', 'G']);
    const quantity = toCommercialQuantity(InputQuantity.parse('755', 'G'), spec);
    const line = withLine(lineOf({ position: 0, unit: 'KG', quantity: '1', price: '1299.99' }), { quantity, unitSpec: spec });
    expect(calculate([line]).totalAmount.toCanonicalString()).toBe('981.49');
    const misuse = withLine(line, { quantity: InputQuantity.parse('755', 'G') });
    expect(reasonOf(() => calculate([misuse]))).toBe('invalid-instance');
  });

  it('[V-08] arithmetic only: three lines of 350.00 carry tax 128.97; one line of 3 carries 128.95', () => {
    expect(totalTax(calculate(repeatedLines(3, '350')))).toBe('128.97');
    expect(totalTax(calculate([lineOf({ position: 0, quantity: '3', price: '350' })]))).toBe('128.95');
  });

  it('[V-09] variant A on 350.00: base 307.01 + tax 42.99, never 350.01', () => {
    const line = calculate([lineOf({ position: 0, quantity: '1', price: '350' })]).lines[0];
    expect(line?.baseAmount.toCanonicalString()).toBe('307.01');
    expect(line?.taxAmount.toCanonicalString()).toBe('42.99');
    expect((line?.baseAmount.minorUnits ?? 0n) + (line?.taxAmount.minorUnits ?? 0n)).toBe(35000n);
  });

  it('[V-10] three lines of 0.99: tax by line is 0.39 (on the total it would be 0.37)', () => {
    const result = calculate(repeatedLines(3, '0.99'));
    expect(totalTax(result)).toBe('0.39');
    expect(result.taxSummary).toHaveLength(1);
    expect(cents(result.taxSummary[0]?.taxAmount.minorUnits ?? -1n)).toBe('0.39');
    expect(cents(variantA(result.totalAmount.minorUnits).tax)).toBe('0.37');
  });

  it('[V-15] sweep 0.01..1 000.00: variant A always closes; 12 281 recomputed-tax divergences; 49 124 forbidden mismatches', () => {
    const port = createTaxDemoAPolicy();
    const tax = { classification: 'DEMONSTRATION', rate: TaxRate.parse('14') } as const;
    let recomputedDiffers = 0;
    let forbiddenMismatch = 0;
    for (let amount = 1n; amount <= 100_000n; amount += 1n) {
      const split = port.splitIncludedTax(Money.fromMinorUnits(amount, 'AOA'), tax);
      const base = split.baseAmount.minorUnits;
      const extracted = split.taxAmount.minorUnits;
      if (base + extracted !== amount) throw new Error(`variant A does not close at ${amount}`);
      // ⌈base × t⌉ ao cêntimo, com t = 14 %.
      if ((base * RATE_14 + 999_999n) / 1_000_000n !== extracted) recomputedDiffers += 1;
      // Combinação proibida: base half-up e imposto por excesso, sem fecho.
      const halfUpBase = (2n * amount * 1_000_000n + 1_000_000n + RATE_14) / (2n * (1_000_000n + RATE_14));
      if (halfUpBase + extracted !== amount) forbiddenMismatch += 1;
    }
    expect(recomputedDiffers).toBe(12_281);
    expect(forbiddenMismatch).toBe(49_124);
  });

  it('[V-16] F-17 by calculateDocument: discount allocated before tax', () => {
    const result = demoPolicy.calculateDocument(f17Document());
    const lines = result.lines;
    expect(lines.map((line) => line.amountBeforeDocumentDiscount.toCanonicalString())).toEqual(['665.00', '801.36']);
    expect(lines.map((line) => line.documentDiscount.toCanonicalString())).toEqual(['22.68', '27.32']);
    expect(lines.map((line) => line.finalAmount.toCanonicalString())).toEqual(['642.32', '774.04']);
    expect(lines.map((line) => line.taxAmount.toCanonicalString())).toEqual(['78.89', '95.06']);
    expect(result.taxAmount.toCanonicalString()).toBe('173.95');
    expect(result.baseAmount.toCanonicalString()).toBe('1242.41');
    expect(result.totalAmount.toCanonicalString()).toBe('1416.36');
    expect(result.documentDiscount.toCanonicalString()).toBe('50.00');
    // A ordem proibida (imposto antes do rateio) daria 180,09.
    const wrongOrder = lines.reduce((sum, line) => sum + variantA(line.amountBeforeDocumentDiscount.minorUnits).tax, 0n);
    expect(cents(wrongOrder)).toBe('180.09');
  });

  it('[V-17] 1 000 × 0.10 is exactly 100.00; binary64 would not be', () => {
    expect(calculate([lineOf({ position: 0, quantity: '1000', price: '0.10' })]).totalAmount.toCanonicalString()).toBe(
      '100.00',
    );
    expect(calculate(repeatedLines(1000, '0.10')).totalAmount.toCanonicalString()).toBe('100.00');
    let binary = 0;
    for (let index = 0; index < 1000; index += 1) binary += 0.1;
    expect(binary).not.toBe(100);
    expect(reasonOf(() => Money.fromMinorUnits(binary as unknown as bigint, 'AOA'))).toBe('invalid-instance');
  });

  it('[V-18] ten lines of 1.99: tax by line 2.50 (on the total it would be 2.45)', () => {
    const result = calculate(repeatedLines(10, '1.99'));
    expect(totalTax(result)).toBe('2.50');
    expect(cents(variantA(result.totalAmount.minorUnits).tax)).toBe('2.45');
  });

  it('[V-19] 0.125 × 1.0000 is 0.13 by half-up', () => {
    const result = calculate([lineOf({ position: 0, unit: 'KG', quantity: '0.125', price: '1' })]);
    expect(result.totalAmount.toCanonicalString()).toBe('0.13');
  });

  it('[N-02] keeps the price × quantity product exact and refuses an unrepresentable result without wrap', () => {
    // Preço e quantidade no máximo: produto exacto ~8,5 × 10^37, muito acima de int64.
    const maximum = lineOf({ position: 0, quantity: '9223372036854775807', price: '922337203685477.5807' });
    expect(reasonOf(() => calculate([maximum]))).toBe('arithmetic-overflow');
    // 0,01 × INT64_MAX unidades é exactamente INT64_MAX cêntimos: aceite.
    const atLimit = lineOf({ position: 0, quantity: '9223372036854775807', price: '0.01' });
    expect(calculate([atLimit]).totalAmount.minorUnits).toBe(INT64_MAX);
    // Duas linhas representáveis cuja soma não cabe em Money.
    expect(reasonOf(() => calculate([atLimit, lineOf({ position: 1, quantity: '1', price: '0.01' })]))).toBe(
      'arithmetic-overflow',
    );
  });

  it('[PR-01] applies promotion before the line discount and never accumulates promotions', () => {
    const percentPromotion = calculate([
      lineOf({
        position: 0,
        quantity: '1',
        price: '100',
        promotion: { kind: 'PERCENT', promotionId: 'promo-10', percent: percent('10') },
        lineDiscount: { kind: 'PERCENT', percent: percent('5') },
      }),
    ]).lines[0];
    expect(percentPromotion?.promotionDiscount.toCanonicalString()).toBe('10.00');
    expect(percentPromotion?.lineDiscount.toCanonicalString()).toBe('4.50');
    expect(percentPromotion?.finalAmount.toCanonicalString()).toBe('85.50');
    const promotionalPrice = calculate([
      lineOf({
        position: 0,
        quantity: '2',
        price: '100',
        promotion: { kind: 'PROMOTIONAL_PRICE', promotionId: 'promo-price', unitPrice: lineOf({ position: 0, quantity: '1', price: '80' }).price.unitPrice },
        lineDiscount: { kind: 'AMOUNT', amount: money('10.00') },
      }),
    ]).lines[0];
    expect(promotionalPrice?.gross.toCanonicalString()).toBe('160.00');
    expect(promotionalPrice?.promotionDiscount.toCanonicalString()).toBe('0.00');
    expect(promotionalPrice?.finalAmount.toCanonicalString()).toBe('150.00');
  });

  it('[TS-01] builds the tax summary by summing lines, by ascending rate', () => {
    const result = calculate([
      lineOf({ position: 0, quantity: '1', price: '350', rate: '14' }),
      lineOf({ position: 1, quantity: '1', price: '100', rate: '5' }),
      lineOf({ position: 2, quantity: '1', price: '0.99', rate: '14' }),
    ]);
    expect(result.taxSummary.map((entry) => entry.rate.toCanonicalString())).toEqual(['5.0000', '14.0000']);
    const fourteen = result.taxSummary[1];
    expect(fourteen?.taxAmount.minorUnits).toBe((result.lines[0]?.taxAmount.minorUnits ?? 0n) + (result.lines[2]?.taxAmount.minorUnits ?? 0n));
    expect(fourteen?.classification).toBe('DEMONSTRATION');
    expect(fourteen?.taxBreakdownPolicy).toEqual(TAX_DEMO_A);
  });

  it('[DM-01] labels both policies as versioned, injectable and DEMONSTRATION only', () => {
    expect(demoPolicy.reference).toEqual({ id: 'ARIT-DEMO-1', version: 1 });
    expect(demoPolicy.classification).toBe('DEMONSTRATION');
    expect(demoPolicy.taxBreakdown.reference).toEqual({ id: 'TAX-DEMO-A', version: 1 });
    expect(Object.isFrozen(demoPolicy)).toBe(true);
    expect(Object.isFrozen(ARIT_DEMO_1)).toBe(true);
    expect(createTaxDemoAPolicy().classification).toBe('DEMONSTRATION');
    const result = calculate([lineOf({ position: 0, quantity: '1', price: '1' })]);
    expect(result.arithmeticPolicy).toEqual(ARIT_DEMO_1);
    expect(result.tenantId).toBe(TENANT_A);
    // A política usa a porta injectada.
    let calls = 0;
    const injected = createAritDemo1Policy({
      reference: { id: 'TAX-DEMO-A', version: 1 },
      splitIncludedTax: (finalAmount, tax) => {
        calls += 1;
        return createTaxDemoAPolicy().splitIncludedTax(finalAmount, tax);
      },
    });
    injected.calculateDocument(documentOf(repeatedLines(2, '1')));
    expect(calls).toBe(2);
  });
});

describe('commerce document — properties', () => {
  it('[PROP-D] base + tax = final per line; totals and summary are line sums; order does not change values', () => {
    const random = seededRandom(424242);
    const prices = ['0.01', '0.99', '1.99', '13.37', '350', '1299.99', '0.3333'];
    for (let iteration = 0; iteration < 120; iteration += 1) {
      const count = 1 + random(6);
      const lines = Array.from({ length: count }, (_, index) =>
        lineOf({
          position: index * 2 + random(2),
          quantity: String(1 + random(9)),
          price: prices[random(prices.length)] ?? '1',
          rate: random(2) === 0 ? '14' : '5',
          lineDiscount: random(3) === 0 ? { kind: 'PERCENT', percent: percent(String(random(101))) } : { kind: 'NONE' },
        }),
      );
      const first = demoPolicy.calculateDocument(documentOf(lines));
      const subtotal = first.totalAmount.minorUnits;
      const discount = subtotal === 0n ? 0n : BigInt(random(Number(subtotal % 100000n) + 1));
      const document = documentOf(lines, { kind: 'AMOUNT', amount: Money.fromMinorUnits(discount, 'AOA') });
      const result = demoPolicy.calculateDocument(document);
      let total = 0n;
      let base = 0n;
      let tax = 0n;
      for (const line of result.lines) {
        expect(line.baseAmount.minorUnits + line.taxAmount.minorUnits).toBe(line.finalAmount.minorUnits);
        total += line.finalAmount.minorUnits;
        base += line.baseAmount.minorUnits;
        tax += line.taxAmount.minorUnits;
      }
      expect(result.totalAmount.minorUnits).toBe(total);
      expect(result.baseAmount.minorUnits).toBe(base);
      expect(result.taxAmount.minorUnits).toBe(tax);
      expect(result.documentDiscount.minorUnits).toBe(discount);
      expect(result.totalAmount.minorUnits).toBe(subtotal - discount);
      expect(result.taxSummary.reduce((sum, entry) => sum + entry.taxAmount.minorUnits, 0n)).toBe(tax);
      const reversed = demoPolicy.calculateDocument(documentOf([...lines].reverse(), document.documentDiscount));
      for (const line of reversed.lines) {
        const same = result.lines.find((candidate) => candidate.input.originalPosition === line.input.originalPosition);
        expect(line.finalAmount.minorUnits).toBe(same?.finalAmount.minorUnits);
        expect(line.taxAmount.minorUnits).toBe(same?.taxAmount.minorUnits);
      }
    }
  });
});
