import { describe, expect, it } from 'vitest';

import {
  accumulatedFinalReturn,
  allocateLargestRemainder,
  COMMERCE_ERROR_REASONS,
  CommercialQuantity,
  createAritDemo1Policy,
  createTaxDemoAPolicy,
  DiscountPercentage,
  Money,
  ProductUnitSpec,
  TaxRate,
  UnitPrice,
  type CommerceErrorReason,
  type CommercialDocumentInput,
  type CommercialLineInput,
  type CurrencyCode,
  type PolicyReference,
  type TaxBreakdownPolicy,
} from '../packages/commerce/src/index';
import { assertTenantContext, TenantContextError, type TenantId } from '../packages/shared-types/src/index';
import { INT64_MAX, outcomeOf, reasonOf } from './support/commerce-fixtures';
import {
  demoPolicy,
  documentOf,
  f17Document,
  lineOf,
  money,
  percent,
  TENANT_A,
  TENANT_B,
  withLine,
  without,
} from './support/commerce-document-fixtures';

// SM-1a-M2: etapa 0 de calculateDocument (cópia, validação ordenada), isolamento entre tenants,
// identificadores pelos contratos de shared-types, P-01 e matriz razão → vector (SM-1-D §4.5, §9.4).
const base = (): CommercialLineInput => lineOf({ position: 0, quantity: '1', price: '10' });
const run = (document: unknown) => () => demoPolicy.calculateDocument(document as CommercialDocumentInput);
const runLines = (...lines: readonly unknown[]) => run(documentOf(lines as CommercialLineInput[]));
const priceWith = (line: CommercialLineInput, patch: Readonly<Record<string, unknown>>): CommercialLineInput =>
  withLine(line, { price: { ...line.price, ...patch } });

describe('commerce document — stage 0 shape and references', () => {
  it('[E-01] refuses invalid policy references', () => {
    for (const reference of [
      { id: 'ARIT-DEMO-1', version: 0 },
      { id: 'ARIT-DEMO-1', version: 1.5 },
      { id: 'ARIT-DEMO-1', version: Number.NaN },
      { id: '', version: 1 },
      { id: 'arit-demo-1', version: 1 },
      { id: 'ARIT-DEMO-1' },
      'ARIT-DEMO-1',
    ]) {
      expect(reasonOf(runLines(withLine(base(), { arithmeticPolicy: reference })))).toBe('invalid-reference');
    }
  });

  it('[E-02] refuses a document without lines', () => {
    expect(reasonOf(run(documentOf([])))).toBe('empty-document');
  });

  it('[E-03] refuses an absent, empty or blank price version', () => {
    for (const priceVersion of ['', '   ', undefined, null, 7]) {
      expect(reasonOf(runLines(priceWith(base(), { priceVersion })))).toBe('price-version-missing');
    }
    expect(reasonOf(runLines(withLine(base(), { price: without(base().price, 'priceVersion') })))).toBe(
      'price-version-missing',
    );
  });

  it('[E-04] refuses unknown kinds, missing fields and values not created by the factories', () => {
    expect(outcomeOf(runLines(withLine(base(), { promotion: { kind: 'FOO' } })))).toEqual({
      reason: 'invalid-instance',
      field: 'lines[0].promotion.kind',
    });
    expect(reasonOf(runLines(withLine(base(), { lineDiscount: { kind: 'BOGUS' } })))).toBe('invalid-instance');
    expect(reasonOf(run({ ...documentOf([base()]), documentDiscount: { kind: 'PERCENT' } }))).toBe('invalid-instance');
    expect(reasonOf(runLines(without(base(), 'quantity')))).toBe('invalid-instance');
    expect(reasonOf(runLines(withLine(base(), { quantity: 1 })))).toBe('invalid-instance');
    expect(reasonOf(runLines(withLine(base(), { quantity: structuredClone(base().quantity) })))).toBe('invalid-instance');
    expect(reasonOf(runLines(withLine(base(), { lineDiscount: { kind: 'AMOUNT', amount: 100n } })))).toBe('invalid-instance');
    expect(reasonOf(runLines(withLine(base(), { tax: { classification: 'DEMONSTRATION', rate: '14' } })))).toBe(
      'invalid-instance',
    );
    expect(reasonOf(runLines(null))).toBe('invalid-instance');
    expect(reasonOf(run(null))).toBe('invalid-instance');
    expect(reasonOf(run({ ...documentOf([base()]), lines: 'not a list' }))).toBe('invalid-instance');
  });

  it('[E-08] refuses empty, blank, oversized or non-text catalogue identifiers', () => {
    const cases: readonly (readonly [string, (line: CommercialLineInput, value: unknown) => CommercialLineInput])[] = [
      ['lines[0].productId', (line, value) => withLine(line, { productId: value })],
      ['lines[0].price.priceListId', (line, value) => priceWith(line, { priceListId: value })],
      [
        'lines[0].promotion.promotionId',
        (line, value) => withLine(line, { promotion: { kind: 'PERCENT', promotionId: value, percent: percent('5') } }),
      ],
    ];
    for (const [field, patch] of cases) {
      for (const value of ['', '   ', 'x'.repeat(256), 12]) {
        const outcome = outcomeOf(runLines(patch(base(), value)));
        expect(outcome, field).toEqual({ reason: 'invalid-reference', field });
      }
      expect(reasonOf(runLines(patch(base(), 'x'.repeat(255)))), field).toBe('ok');
    }
  });

  it('[SM1DR2EM-01] absent identifier is invalid-instance; identifier present as null is invalid-reference', () => {
    const absent: readonly (readonly [string, () => unknown])[] = [
      ['tenantId', () => run(without(documentOf([base()]), 'tenantId'))()],
      ['lines[0].tenantId', runLines(without(base(), 'tenantId'))],
      ['lines[0].productId', runLines(without(base(), 'productId'))],
      ['lines[0].price.tenantId', runLines(withLine(base(), { price: without(base().price, 'tenantId') }))],
      ['lines[0].price.priceListId', runLines(withLine(base(), { price: without(base().price, 'priceListId') }))],
      ['lines[0].promotion.promotionId', runLines(withLine(base(), { promotion: { kind: 'PERCENT', percent: percent('5') } }))],
      ['lines[0].arithmeticPolicy', runLines(without(base(), 'arithmeticPolicy'))],
    ];
    for (const [field, action] of absent) expect(outcomeOf(action), field).toEqual({ reason: 'invalid-instance', field });

    const present: readonly (readonly [string, () => unknown])[] = [
      ['tenantId', run({ ...documentOf([base()]), tenantId: null })],
      ['lines[0].tenantId', runLines(withLine(base(), { tenantId: null }))],
      ['lines[0].productId', runLines(withLine(base(), { productId: null }))],
      ['lines[0].price.tenantId', runLines(priceWith(base(), { tenantId: null }))],
      ['lines[0].price.priceListId', runLines(priceWith(base(), { priceListId: null }))],
      [
        'lines[0].promotion.promotionId',
        runLines(withLine(base(), { promotion: { kind: 'PERCENT', promotionId: null, percent: percent('5') } })),
      ],
      ['lines[0].arithmeticPolicy', runLines(withLine(base(), { arithmeticPolicy: null }))],
    ];
    for (const [field, action] of present) expect(outcomeOf(action), field).toEqual({ reason: 'invalid-reference', field });
  });
});

describe('commerce document — tenants and composition boundary', () => {
  it('[T-01] refuses a line or price snapshot of another tenant (negative isolation)', () => {
    expect(outcomeOf(runLines(withLine(base(), { tenantId: TENANT_B })))).toEqual({
      reason: 'tenant-mismatch',
      field: 'lines[0].tenantId',
    });
    expect(outcomeOf(runLines(priceWith(base(), { tenantId: TENANT_B })))).toEqual({
      reason: 'tenant-mismatch',
      field: 'lines[0].price.tenantId',
    });
    const otherDocument = { ...documentOf([base()]), tenantId: TENANT_B };
    expect(reasonOf(run(otherDocument))).toBe('tenant-mismatch');
  });

  it('[T-02] accepts a document of a single tenant and keeps its tenantId (positive isolation)', () => {
    const forB = demoPolicy.calculateDocument({
      ...documentOf([lineOf({ position: 0, quantity: '1', price: '10', tenantId: TENANT_B })]),
      tenantId: TENANT_B,
    });
    expect(forB.tenantId).toBe(TENANT_B);
    expect(forB.lines[0]?.input.tenantId).toBe(TENANT_B);
    expect(demoPolicy.calculateDocument(documentOf([base()])).tenantId).toBe(TENANT_A);
  });

  it('[T-03] validates tenantId with parseTenantId: malformed values are invalid-reference; case is normalized', () => {
    const malformed = ['', 'abc', '00000000-0000-0000-0000-000000000000', 42];
    for (const tenantId of malformed) {
      const outcome = outcomeOf(run({ ...documentOf([base()]), tenantId }));
      expect(outcome).toEqual({ reason: 'invalid-reference', field: 'tenantId' });
      expect(reasonOf(runLines(withLine(base(), { tenantId })))).toBe('invalid-reference');
      expect(reasonOf(runLines(priceWith(base(), { tenantId })))).toBe('invalid-reference');
    }
    const upper = TENANT_A.toUpperCase() as TenantId;
    const result = demoPolicy.calculateDocument(documentOf([withLine(base(), { tenantId: upper })]));
    expect(result.lines[0]?.input.tenantId).toBe(TENANT_A);
  });

  it('[T-04] leaves TenantContextError to the composition boundary and never translates it', () => {
    expect(() => assertTenantContext(undefined)).toThrow(TenantContextError);
    const original = new TenantContextError('invalid');
    const policy = createAritDemo1Policy({
      reference: { id: 'TAX-DEMO-A', version: 1 },
      splitIncludedTax: () => {
        throw original;
      },
    });
    let thrown: unknown;
    try {
      policy.calculateDocument(documentOf([base()]));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBe(original);
  });
});

describe('commerce document — stage 0 order and results', () => {
  it('[ORD-01] decides by step order, then input order', () => {
    // Passo 1 (instância) antes do passo 2 (referência) de uma linha anterior.
    const missingSpec = without(lineOf({ position: 1, quantity: '1', price: '1' }), 'unitSpec');
    expect(outcomeOf(runLines(withLine(base(), { productId: '' }), missingSpec))).toEqual({
      reason: 'invalid-instance',
      field: 'lines[1].unitSpec',
    });
    // Passo 3 (tenant) antes do passo 5 (posição).
    expect(reasonOf(runLines(withLine(base(), { tenantId: TENANT_B, originalPosition: -1 })))).toBe('tenant-mismatch');
    // Passo 5 (posição) antes do passo 6 (unidade) e do passo 7 (versão de preço).
    const kilo = lineOf({ position: 1, unit: 'KG', quantity: '1', price: '1' });
    expect(
      reasonOf(runLines(withLine(base(), { originalPosition: 1.5 }), priceWith(withLine(kilo, { unitSpec: ProductUnitSpec.create('L', ['L']) }), { priceVersion: '' }))),
    ).toBe('invalid-position');
    // invalid-instance antes de empty-document.
    expect(reasonOf(run({ ...documentOf([]), documentDiscount: { kind: 'FOO' } }))).toBe('invalid-instance');
    // Posição inválida (todas) antes de posição repetida.
    expect(outcomeOf(runLines(base(), base(), withLine(base(), { originalPosition: -1 })))).toEqual({
      reason: 'invalid-position',
      field: 'lines[2].originalPosition',
    });
  });

  it('[POS-01] [POS-02] [POS-03] validates positions and keeps values per position', () => {
    for (const originalPosition of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1, '0']) {
      expect(reasonOf(runLines(withLine(base(), { originalPosition })))).toBe('invalid-position');
    }
    expect(reasonOf(runLines(base(), base()))).toBe('duplicate-position');
    const lines = [
      lineOf({ position: 5, quantity: '1', price: '100' }),
      lineOf({ position: 1, quantity: '1', price: '200' }),
      lineOf({ position: 3, quantity: '1', price: '300' }),
    ];
    const discount = { kind: 'AMOUNT', amount: money('10.01') } as const;
    const ordered = demoPolicy.calculateDocument(documentOf(lines, discount));
    const permuted = demoPolicy.calculateDocument(documentOf([lines[2], lines[0], lines[1]] as CommercialLineInput[], discount));
    expect(permuted.lines.map((line) => line.input.originalPosition)).toEqual([3, 5, 1]);
    for (const line of permuted.lines) {
      const same = ordered.lines.find((candidate) => candidate.input.originalPosition === line.input.originalPosition);
      expect(line.documentDiscount.minorUnits).toBe(same?.documentDiscount.minorUnits);
    }
  });

  it('[U-05] refuses a price or promotional price in another unit, and a product spec of another unit', () => {
    const kilo = lineOf({ position: 0, unit: 'KG', quantity: '1', price: '1' });
    expect(reasonOf(runLines(priceWith(kilo, { unitPrice: UnitPrice.parse('1', 'AOA', 'L') })))).toBe('unit-mismatch');
    expect(
      reasonOf(
        runLines(withLine(kilo, { promotion: { kind: 'PROMOTIONAL_PRICE', promotionId: 'p', unitPrice: UnitPrice.parse('1', 'AOA', 'UN') } })),
      ),
    ).toBe('unit-mismatch');
    expect(reasonOf(runLines(withLine(kilo, { unitSpec: ProductUnitSpec.create('L', ['L']) })))).toBe('unit-mismatch');
  });

  it('[D-01] [D-04] refuses discounts above the amount they reduce', () => {
    expect(reasonOf(run(documentOf([base()], { kind: 'AMOUNT', amount: money('10.01') })))).toBe('discount-exceeds-total');
    expect(demoPolicy.calculateDocument(documentOf([base()], { kind: 'AMOUNT', amount: money('10.00') })).totalAmount.minorUnits).toBe(0n);
    expect(reasonOf(runLines(withLine(base(), { lineDiscount: { kind: 'AMOUNT', amount: money('10.01') } })))).toBe(
      'discount-exceeds-total',
    );
  });

  it('[D-02] accepts a zero document after 100 % discounts without zero-total-weight', () => {
    const lines = [0, 1].map((position) =>
      lineOf({ position, quantity: '1', price: '5', lineDiscount: { kind: 'PERCENT', percent: percent('100') } }),
    );
    const result = demoPolicy.calculateDocument(documentOf(lines, { kind: 'AMOUNT', amount: money('0') }));
    expect(result.totalAmount.minorUnits).toBe(0n);
    expect(result.taxAmount.minorUnits).toBe(0n);
  });

  it('[D-03] refuses an injected decomposition that does not close or does not return Money', () => {
    const port = (split: TaxBreakdownPolicy['splitIncludedTax']): TaxBreakdownPolicy => ({
      reference: { id: 'TAX-DEMO-A', version: 1 },
      splitIncludedTax: split,
    });
    const notClosing = createAritDemo1Policy(
      port((finalAmount) => ({ baseAmount: finalAmount, taxAmount: Money.fromMinorUnits(1n, 'AOA') })),
    );
    expect(reasonOf(() => notClosing.calculateDocument(documentOf([base()])))).toBe('tax-breakdown-inconsistent');
    const notMoney = createAritDemo1Policy(
      port(() => ({ baseAmount: { minorUnits: 0n }, taxAmount: { minorUnits: 1000n } }) as never),
    );
    expect(reasonOf(() => notMoney.calculateDocument(documentOf([base()])))).toBe('tax-breakdown-inconsistent');
    expect(reasonOf(() => createAritDemo1Policy(port(() => null as never)).calculateDocument(documentOf([base()])))).toBe(
      'tax-breakdown-inconsistent',
    );
  });

  it('[D-05] calls the decomposition port only after the whole document is valid', () => {
    let calls = 0;
    const counting = createAritDemo1Policy({
      reference: { id: 'TAX-DEMO-A', version: 1 },
      splitIncludedTax: (finalAmount, tax) => {
        calls += 1;
        return createTaxDemoAPolicy().splitIncludedTax(finalAmount, tax);
      },
    });
    expect(reasonOf(() => counting.calculateDocument(documentOf([base(), priceWith(lineOf({ position: 1, quantity: '1', price: '1' }), { priceVersion: '' })])))).toBe('price-version-missing');
    expect(reasonOf(() => counting.calculateDocument(documentOf([base()], { kind: 'AMOUNT', amount: money('99') })))).toBe(
      'discount-exceeds-total',
    );
    expect(calls).toBe(0);
  });

  it('[P-01] copies the caller input once, computes on the copy and returns a deeply frozen result', () => {
    let priceVersionReads = 0;
    const line = base();
    const price = {
      ...line.price,
      get priceVersion(): string {
        priceVersionReads += 1;
        return priceVersionReads === 1 ? 'v1' : '';
      },
    };
    const callerLine = { ...line, price } as CommercialLineInput & { price: typeof price; productId: string };
    const callerLines = [callerLine];
    const document = documentOf(callerLines);
    const result = demoPolicy.calculateDocument(document);
    expect(priceVersionReads).toBe(1);
    expect(result.lines[0]?.input.price.priceVersion).toBe('v1');
    // Alterar os objectos do chamador não muda o resultado.
    callerLine.productId = 'changed';
    (callerLine as { lineDiscount: unknown }).lineDiscount = { kind: 'AMOUNT', amount: money('5') };
    callerLines.push(lineOf({ position: 9, quantity: '1', price: '1' }));
    expect(result.lines).toHaveLength(1);
    expect(result.lines[0]?.input.productId).toBe('product-0');
    expect(result.lines[0]?.input.lineDiscount.kind).toBe('NONE');
    expect(result.lines[0]?.input).not.toBe(callerLine);
    // O chamador continua dono dos seus objectos, que não ficam congelados.
    expect(Object.isFrozen(callerLine)).toBe(false);
    expect(Object.isFrozen(document)).toBe(false);
    // Resultado congelado em profundidade.
    const frozen = (value: unknown): void => {
      if (typeof value !== 'object' || value === null) return;
      expect(Object.isFrozen(value)).toBe(true);
      for (const key of Object.keys(value)) frozen((value as Record<string, unknown>)[key]);
    };
    frozen(result);
    expect(() => {
      (result as { totalAmount: unknown }).totalAmount = money('1');
    }).toThrow(TypeError);
  });

  it('[P-02] refuses mixed policy versions in one document', () => {
    expect(reasonOf(runLines(base(), withLine(lineOf({ position: 1, quantity: '1', price: '1' }), { arithmeticPolicy: { id: 'ARIT-DEMO-1', version: 2 } })))).toBe(
      'mixed-policy-version',
    );
    expect(reasonOf(runLines(base(), withLine(lineOf({ position: 1, quantity: '1', price: '1' }), { taxBreakdownPolicy: { id: 'TAX-DEMO-B', version: 1 } })))).toBe(
      'mixed-policy-version',
    );
  });

  it('[P-03] refuses references other than the injected policy, and non-demonstration classifications', () => {
    expect(reasonOf(runLines(withLine(base(), { arithmeticPolicy: { id: 'ARIT-DEMO-1', version: 2 } })))).toBe('policy-mismatch');
    expect(reasonOf(runLines(withLine(base(), { taxBreakdownPolicy: { id: 'TAX-REAL', version: 1 } })))).toBe('policy-mismatch');
    expect(reasonOf(runLines(withLine(base(), { tax: { classification: 'VAT', rate: TaxRate.parse('14') } })))).toBe('policy-mismatch');
    expect(reasonOf(() => createTaxDemoAPolicy().splitIncludedTax(money('1'), { classification: 'VAT', rate: TaxRate.parse('14') } as never))).toBe(
      'policy-mismatch',
    );
  });

  it('[CUR-01] refuses a document currency other than AOA', () => {
    expect(reasonOf(run({ ...documentOf([base()]), currency: 'USD' as CurrencyCode }))).toBe('currency-mismatch');
  });

  it('[PO-01] refuses an injected port without a valid reference or function', () => {
    expect(reasonOf(() => createAritDemo1Policy({ reference: { id: 'x', version: 1 } } as never))).toBe('invalid-instance');
    expect(reasonOf(() => createAritDemo1Policy({ reference: { id: 'tax', version: 1 }, splitIncludedTax: () => null } as never))).toBe(
      'invalid-reference',
    );
    expect(reasonOf(() => createAritDemo1Policy(null as never))).toBe('invalid-instance');
  });

  it('[PO-02] exposes a frozen facade of the captured port, never the mutable injected object (RV-SM1AM-01)', () => {
    const demo = createTaxDemoAPolicy();
    const reads = { reference: 0, splitIncludedTax: 0 };
    const calls = { original: 0, replacement: 0 };
    // Porta mutável TAX-DEMO-A v1, com leituras contadas.
    const mutableReference = { id: 'TAX-DEMO-A', version: 1 };
    let currentSplit: TaxBreakdownPolicy['splitIncludedTax'] = (finalAmount, tax) => {
      calls.original += 1;
      return demo.splitIncludedTax(finalAmount, tax);
    };
    const injected = {
      get reference(): PolicyReference {
        reads.reference += 1;
        return mutableReference;
      },
      get splitIncludedTax(): TaxBreakdownPolicy['splitIncludedTax'] {
        reads.splitIncludedTax += 1;
        return currentSplit;
      },
      set splitIncludedTax(next: TaxBreakdownPolicy['splitIncludedTax']) {
        currentSplit = next;
      },
    };
    const policy = createAritDemo1Policy(injected);
    expect(reads).toEqual({ reference: 1, splitIncludedTax: 1 });

    // O chamador altera a referência original para v2 e substitui a função.
    mutableReference.version = 2;
    injected.splitIncludedTax = (finalAmount, tax) => {
      calls.replacement += 1;
      return demo.splitIncludedTax(finalAmount, tax);
    };

    const facade = policy.taxBreakdown;
    // Object.is: `not.toBe` do Vitest compara em profundidade quando difere e leria os getters da porta.
    expect(Object.is(facade, injected)).toBe(false);
    expect(Object.is(facade.reference, mutableReference)).toBe(false);
    expect(facade.reference).toEqual({ id: 'TAX-DEMO-A', version: 1 });

    // O cálculo mantém a versão capturada: V-16 continua com 173,95 Kz de imposto demonstrativo.
    const result = policy.calculateDocument(f17Document());
    expect(result.taxAmount.toCanonicalString()).toBe('173.95');
    expect(result.baseAmount.toCanonicalString()).toBe('1242.41');
    expect(result.totalAmount.toCanonicalString()).toBe('1416.36');
    expect(result.taxBreakdownPolicy).toEqual({ id: 'TAX-DEMO-A', version: 1 });
    expect(result.taxSummary.map((entry) => entry.taxBreakdownPolicy)).toEqual([{ id: 'TAX-DEMO-A', version: 1 }]);
    expect(calls).toEqual({ original: 2, replacement: 0 });

    // A fachada usa a mesma função capturada que o cálculo.
    const split = facade.splitIncludedTax(money('350'), { classification: 'DEMONSTRATION', rate: TaxRate.parse('14') });
    expect(split.taxAmount.toCanonicalString()).toBe('42.99');
    expect(calls).toEqual({ original: 3, replacement: 0 });

    // Um documento que declare a referência v2 do chamador é recusado.
    expect(
      reasonOf(() => policy.calculateDocument(documentOf([withLine(base(), { taxBreakdownPolicy: { id: 'TAX-DEMO-A', version: 2 } })]))),
    ).toBe('policy-mismatch');

    // A porta foi lida uma única vez, na criação.
    expect(reads).toEqual({ reference: 1, splitIncludedTax: 1 });

    // A fachada é imutável.
    expect(Object.isFrozen(facade)).toBe(true);
    expect(Object.isFrozen(facade.reference)).toBe(true);
    expect(() => {
      (facade as { reference: unknown }).reference = { id: 'TAX-DEMO-A', version: 2 };
    }).toThrow(TypeError);
    expect(() => {
      (facade.reference as { version: number }).version = 2;
    }).toThrow(TypeError);
    expect(() => {
      (facade as { splitIncludedTax: unknown }).splitIncludedTax = () => null;
    }).toThrow(TypeError);
    expect(facade.reference).toEqual({ id: 'TAX-DEMO-A', version: 1 });
    expect(policy.calculateDocument(f17Document()).taxAmount.toCanonicalString()).toBe('173.95');
    expect(calls.replacement).toBe(0);
  });

  it('[PO-03] keeps the injected port as `this` when the facade calls the captured function', () => {
    const receivers: boolean[] = [];
    const demo = createTaxDemoAPolicy();
    const port = {
      reference: { id: 'TAX-DEMO-A', version: 1 },
      splitIncludedTax(...args: Parameters<TaxBreakdownPolicy['splitIncludedTax']>): ReturnType<TaxBreakdownPolicy['splitIncludedTax']> {
        receivers.push(this === port);
        return demo.splitIncludedTax(...args);
      },
    };
    const policy = createAritDemo1Policy(port);
    policy.taxBreakdown.splitIncludedTax(money('1'), { classification: 'DEMONSTRATION', rate: TaxRate.parse('14') });
    policy.calculateDocument(documentOf([base()]));
    expect(receivers).toEqual([true, true]);
  });

  it('[PO-04] keeps a non-default injected reference coherent from the facade to the result (RV-F1M-01)', () => {
    const custom = { id: 'TAX-DEMO-X', version: 3 } as const;
    const demo = createTaxDemoAPolicy();
    const policy = createAritDemo1Policy({
      reference: { ...custom },
      splitIncludedTax: (finalAmount, tax) => demo.splitIncludedTax(finalAmount, tax),
    });
    const declaring = (reference: unknown): CommercialDocumentInput => {
      const f17 = f17Document();
      return documentOf(
        f17.lines.map((line) => withLine(line, { taxBreakdownPolicy: reference })),
        f17.documentDiscount,
      );
    };
    expect(policy.taxBreakdown.reference).toEqual(custom);

    // Todas as linhas declaram TAX-DEMO-X v3; o cálculo aceita-o e mantém a referência capturada.
    const document = declaring({ ...custom });
    expect(document.lines.map((line) => line.taxBreakdownPolicy)).toEqual([custom, custom]);
    const result = policy.calculateDocument(document);
    expect(result.taxBreakdownPolicy).toEqual(custom);
    expect(result.taxBreakdownPolicy).toEqual(policy.taxBreakdown.reference);
    expect(result.lines.map((line) => line.input.taxBreakdownPolicy)).toEqual([custom, custom]);
    expect(result.taxSummary.map((entry) => entry.taxBreakdownPolicy)).toEqual([custom]);

    // Valores F-17/V-16 e invariantes monetários.
    expect(result.lines.map((line) => line.finalAmount.toCanonicalString())).toEqual(['642.32', '774.04']);
    expect(result.lines.map((line) => line.taxAmount.toCanonicalString())).toEqual(['78.89', '95.06']);
    expect(result.taxAmount.toCanonicalString()).toBe('173.95');
    expect(result.baseAmount.toCanonicalString()).toBe('1242.41');
    expect(result.totalAmount.toCanonicalString()).toBe('1416.36');
    let total = 0n;
    let base = 0n;
    let tax = 0n;
    for (const line of result.lines) {
      expect(line.baseAmount.minorUnits + line.taxAmount.minorUnits).toBe(line.finalAmount.minorUnits);
      total += line.finalAmount.minorUnits;
      base += line.baseAmount.minorUnits;
      tax += line.taxAmount.minorUnits;
    }
    expect([result.totalAmount.minorUnits, result.baseAmount.minorUnits, result.taxAmount.minorUnits]).toEqual([total, base, tax]);
    expect(result.baseAmount.minorUnits + result.taxAmount.minorUnits).toBe(result.totalAmount.minorUnits);
    const summary = result.taxSummary[0];
    expect([summary?.finalAmount.minorUnits, summary?.baseAmount.minorUnits, summary?.taxAmount.minorUnits]).toEqual([total, base, tax]);

    // Referências diferentes da capturada, incluindo a predefinida TAX-DEMO-A v1, são recusadas.
    for (const other of [
      { id: 'TAX-DEMO-A', version: 1 },
      { id: 'TAX-DEMO-X', version: 2 },
      { id: 'TAX-DEMO-X', version: 4 },
      { id: 'TAX-DEMO-Y', version: 3 },
    ]) {
      expect(reasonOf(() => policy.calculateDocument(declaring(other)))).toBe('policy-mismatch');
    }
  });
});

describe('commerce — reason matrix (SM-1-D §9.4)', () => {
  it('[MX-01] reaches every one of the 27 closed reasons with at least one negative vector', () => {
    const units = (scaled: bigint) => CommercialQuantity.fromScaled(scaled, 'UN');
    const amount = (minor: bigint) => Money.fromMinorUnits(minor, 'AOA');
    const matrix: Readonly<Record<CommerceErrorReason, () => unknown>> = {
      'invalid-decimal': () => Money.parse('1,5', 'AOA'),
      'scale-exceeded': () => Money.parse('1.005', 'AOA'),
      'out-of-range': () => Money.fromMinorUnits(INT64_MAX + 1n, 'AOA'),
      'arithmetic-overflow': runLines(lineOf({ position: 0, quantity: '9223372036854775807', price: '922337203685477.5807' })),
      'negative-amount': () => Money.fromMinorUnits(-1n, 'AOA'),
      'zero-quantity': () => CommercialQuantity.parse('0', 'UN'),
      'invalid-percentage': () => DiscountPercentage.parse('100.0001'),
      'invalid-reference': runLines(withLine(base(), { productId: '' })),
      'invalid-instance': () => Money.parse(5 as unknown as string, 'AOA'),
      'unit-not-allowed': () => CommercialQuantity.parse('1', 'KGS' as 'KG'),
      'unit-mismatch': runLines(priceWith(base(), { unitPrice: UnitPrice.parse('1', 'AOA', 'KG') })),
      'ambiguous-conversion': () => ProductUnitSpec.create('L', ['G']),
      'currency-mismatch': () => Money.parse('1', 'USD' as 'AOA'),
      'empty-allocation': () => allocateLargestRemainder(amount(1n), []),
      'negative-weight': () => allocateLargestRemainder(amount(1n), [{ originalPosition: 0, weight: -1n }]),
      'zero-total-weight': () => allocateLargestRemainder(amount(1n), [{ originalPosition: 0, weight: 0n }]),
      'invalid-position': () => allocateLargestRemainder(amount(1n), [{ originalPosition: -1, weight: 1n }]),
      'duplicate-position': runLines(base(), base()),
      'discount-exceeds-total': run(documentOf([base()], { kind: 'AMOUNT', amount: money('10.01') })),
      'empty-document': run(documentOf([])),
      'tenant-mismatch': runLines(withLine(base(), { tenantId: TENANT_B })),
      'policy-mismatch': runLines(withLine(base(), { arithmeticPolicy: { id: 'ARIT-DEMO-1', version: 9 } })),
      'mixed-policy-version': runLines(base(), withLine(lineOf({ position: 1, quantity: '1', price: '1' }), { arithmeticPolicy: { id: 'ARIT-DEMO-1', version: 9 } })),
      'price-version-missing': runLines(priceWith(base(), { priceVersion: '' })),
      'tax-breakdown-inconsistent': () =>
        createAritDemo1Policy({ reference: { id: 'TAX-DEMO-A', version: 1 }, splitIncludedTax: (finalAmount) => ({ baseAmount: finalAmount, taxAmount: finalAmount }) }).calculateDocument(
          documentOf([base()]),
        ),
      'return-quantity-exceeded': () =>
        accumulatedFinalReturn({
          originalFinalAmount: amount(100n),
          originalQuantity: units(3n),
          alreadyReturnedScaled: 2n,
          alreadyReturnedFinalAmount: amount(67n),
          requestedQuantity: units(2n),
        }),
      'return-amount-inconsistent': () =>
        accumulatedFinalReturn({
          originalFinalAmount: amount(100n),
          originalQuantity: units(3n),
          alreadyReturnedScaled: 1n,
          alreadyReturnedFinalAmount: amount(34n),
          requestedQuantity: units(1n),
        }),
    };
    expect(COMMERCE_ERROR_REASONS).toHaveLength(27);
    expect(Object.keys(matrix).sort()).toEqual([...COMMERCE_ERROR_REASONS].sort());
    for (const reason of COMMERCE_ERROR_REASONS) expect(reasonOf(matrix[reason]), reason).toBe(reason);
  });

  it('[MX-02] never echoes received values in error messages', () => {
    const secret = 'secret-identifier-value';
    try {
      demoPolicy.calculateDocument(documentOf([withLine(base(), { tenantId: secret })]));
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message).not.toContain(secret);
    }
  });
});
