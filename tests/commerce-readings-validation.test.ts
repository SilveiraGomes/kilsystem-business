import { describe, expect, it } from 'vitest';

import {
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
  type CommercialLineInput,
  type CommercialReadingsInput,
  type TaxBreakdownPolicy,
} from '../packages/commerce/src/index';
import type { TenantId } from '../packages/shared-types/src/index';
import { outcomeOf, reasonOf, seededRandom, type Outcome } from './support/commerce-fixtures';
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

// SM-1b M1 (D-291 (3), mandato SM-1b §1): validateReadings executa só a etapa 0 de calculateDocument
// e devolve cópias normalizadas e congeladas; nunca executa aritmética monetária nem a porta.
const readingsOf = (lines: readonly unknown[], tenantId: TenantId = TENANT_A): CommercialReadingsInput => ({
  tenantId,
  currency: 'AOA',
  lines: lines as CommercialLineInput[],
});
const validate = (input: unknown) => () => demoPolicy.validateReadings(input as CommercialReadingsInput);
const validateLines = (...lines: readonly unknown[]) => validate(readingsOf(lines));
/** Mesma entrada como documento sem desconto: a referência da etapa 0. */
const calculateLines = (...lines: readonly unknown[]) => () =>
  demoPolicy.calculateDocument(documentOf(lines as CommercialLineInput[]));
const water = (position: number, quantity = '1'): CommercialLineInput =>
  withLine(lineOf({ position, quantity, price: '350' }), { productId: 'DEMO-AGUA-15' });
const priceWith = (line: CommercialLineInput, patch: Readonly<Record<string, unknown>>): CommercialLineInput =>
  withLine(line, { price: { ...line.price, ...patch } });

/**
 * Valores observáveis, para comparação: os tipos opacos só têm campos privados, que `toEqual` não
 * vê; são convertidos pelo seu `toDto` (e `ProductUnitSpec` pelos seus acessores).
 */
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

/** Contador de chamadas da porta: qualquer chamada falha o teste e fica registada. */
const countingPolicy = () => {
  const state = { calls: 0 };
  const port: TaxBreakdownPolicy = {
    reference: { id: 'TAX-DEMO-A', version: 1 },
    splitIncludedTax: (finalAmount, tax) => {
      state.calls += 1;
      return createTaxDemoAPolicy().splitIncludedTax(finalAmount, tax);
    },
  };
  return { policy: createAritDemo1Policy(port), state };
};

describe('commerce validateReadings — snapshot (SM-1b M1)', () => {
  it('[VR-01] returns the same validated copies as stage 0 of calculateDocument, normalized and deeply frozen', () => {
    const upper = TENANT_A.toUpperCase() as TenantId;
    const callerLines = [
      withLine(water(0), { productId: '  DEMO-AGUA-15 ', tenantId: upper }),
      priceWith(water(1), { priceListId: ' demo-list ', tenantId: upper }),
      lineOf({ position: 2, unit: 'KG', quantity: '0.755', price: '1299.99' }),
      withLine(lineOf({ position: 3, quantity: '2', price: '10' }), {
        promotion: { kind: 'PERCENT', promotionId: ' PROMO-5 ', percent: percent('5') },
        lineDiscount: { kind: 'AMOUNT', amount: money('1.00') },
      }),
    ];
    const lines = demoPolicy.validateReadings(readingsOf(callerLines, upper));

    // Equivalência com a cópia própria que calculateDocument usaria.
    const reference = demoPolicy.calculateDocument({ ...documentOf(callerLines), tenantId: upper });
    expect(plain(lines)).toEqual(plain(reference.lines.map((line) => line.input)));
    expect(plain(lines[3]?.lineDiscount)).toEqual({ kind: 'AMOUNT', amount: { currency: 'AOA', amount: '1.00' } });
    // Normalização: identificadores pelos contratos de shared-types.
    expect(lines.map((line) => line.tenantId)).toEqual([TENANT_A, TENANT_A, TENANT_A, TENANT_A]);
    expect(lines[0]?.productId).toBe('DEMO-AGUA-15');
    expect(lines[1]?.price.tenantId).toBe(TENANT_A);
    expect(lines[1]?.price.priceListId).toBe('demo-list');
    expect(lines[3]?.promotion).toMatchObject({ kind: 'PERCENT', promotionId: 'PROMO-5' });
    // Ordem e posições de entrada, sem fusão nem renumeração.
    expect(lines.map((line) => line.originalPosition)).toEqual([0, 1, 2, 3]);
    expect(lines.map((line) => line.quantity.scaledAmount)).toEqual([1n, 1n, 755n, 2n]);
    // Cópias próprias congeladas em profundidade; instâncias opacas genuínas mantidas.
    expectDeepFrozen(lines);
    lines.forEach((line, index) => {
      const caller = callerLines[index];
      expect(line).not.toBe(caller);
      expect(line.price).not.toBe(caller?.price);
      expect(line.arithmeticPolicy).not.toBe(caller?.arithmeticPolicy);
      expect(line.quantity).toBe(caller?.quantity);
    });
    expect(() => {
      (lines as CommercialLineInput[]).push(water(9));
    }).toThrow(TypeError);
  });

  it('[VR-02] leaves the caller input untouched and is not affected by later changes to it', () => {
    const callerLine = water(0) as CommercialLineInput & { productId: string };
    const callerLines = [callerLine, water(1)];
    const input = readingsOf(callerLines);
    const before = structuredClone({ ...input, lines: callerLines.map((line) => ({ ...line })) });
    const lines = demoPolicy.validateReadings(input);
    // Entrada não congelada nem alterada.
    expect(Object.isFrozen(input)).toBe(false);
    expect(Object.isFrozen(callerLines)).toBe(false);
    expect(Object.isFrozen(callerLine)).toBe(false);
    expect(structuredClone({ ...input, lines: callerLines.map((line) => ({ ...line })) })).toEqual(before);
    // Alterações posteriores do chamador não chegam ao snapshot.
    callerLine.productId = 'changed';
    callerLines.push(water(2));
    expect(lines).toHaveLength(2);
    expect(lines[0]?.productId).toBe('DEMO-AGUA-15');
  });

  it('[VR-03] reads tenantId, currency, lines and each line field once, and never reads other input fields', () => {
    const reads = { tenantId: 0, currency: 0, lines: 0, documentDiscount: 0, quantity: 0, priceVersion: 0 };
    const genuine = water(1);
    const unstableLine = {
      ...genuine,
      get quantity(): unknown {
        reads.quantity += 1;
        return reads.quantity === 1 ? genuine.quantity : { unit: 'UN', scale: 0, scaledAmount: -1n };
      },
      price: {
        ...genuine.price,
        get priceVersion(): string {
          reads.priceVersion += 1;
          return reads.priceVersion === 1 ? 'v1' : '';
        },
      },
    };
    const input = {
      get tenantId(): TenantId {
        reads.tenantId += 1;
        return reads.tenantId === 1 ? TENANT_A : TENANT_B;
      },
      get currency(): string {
        reads.currency += 1;
        return reads.currency === 1 ? 'AOA' : 'USD';
      },
      get lines(): unknown {
        reads.lines += 1;
        return reads.lines === 1 ? [water(0), unstableLine] : [];
      },
      get documentDiscount(): unknown {
        reads.documentDiscount += 1;
        return { kind: 'AMOUNT', amount: money('1000000') };
      },
    };
    const lines = demoPolicy.validateReadings(input as unknown as CommercialReadingsInput);
    expect(reads).toEqual({ tenantId: 1, currency: 1, lines: 1, documentDiscount: 0, quantity: 1, priceVersion: 1 });
    expect(lines).toHaveLength(2);
    expect(lines[1]?.quantity).toBe(genuine.quantity);
    expect(lines[1]?.price.priceVersion).toBe('v1');
  });
});

describe('commerce validateReadings — refusals equal to stage 0 (SM-1b M1)', () => {
  /** A razão e o campo de validateReadings são os da etapa 0 de calculateDocument. */
  const expectStage0 = (lines: readonly unknown[], expected: Outcome): void => {
    expect(outcomeOf(validateLines(...lines))).toEqual(expected);
    expect(outcomeOf(calculateLines(...lines))).toEqual(expected);
  };

  it('[VR-04] refuses forged or proxied instances instead of laundering them into genuine ones', () => {
    const genuine = water(2);
    const forgedQuantities: readonly unknown[] = [
      { unit: 'UN', scale: 0, scaledAmount: 1n },
      { unit: 'UN', scale: 0, scaledAmount: -1n },
      structuredClone(genuine.quantity),
      Object.create(CommercialQuantity.prototype) as unknown,
      new Proxy(genuine.quantity, {}),
      1,
      '1',
      null,
    ];
    for (const quantity of forgedQuantities) {
      // A leitura forjada é absorvível (mesmo produto e preço que as anteriores).
      expectStage0([water(0), water(1), withLine(genuine, { quantity })], {
        reason: 'invalid-instance',
        field: 'lines[2].quantity',
      });
    }
    const forgedFields: readonly (readonly [string, CommercialLineInput])[] = [
      ['lines[0].unitSpec', withLine(water(0), { unitSpec: { commercialUnit: 'UN', inputUnits: ['UN'] } })],
      ['lines[0].unitSpec', withLine(water(0), { unitSpec: new Proxy(ProductUnitSpec.create('UN', ['UN']), {}) })],
      ['lines[0].price.unitPrice', priceWith(water(0), { unitPrice: { scaledAmount: 3_500_000n, currency: 'AOA', perUnit: 'UN' } })],
      ['lines[0].price.unitPrice', priceWith(water(0), { unitPrice: new Proxy(UnitPrice.parse('350', 'AOA', 'UN'), {}) })],
      [
        'lines[0].promotion.unitPrice',
        withLine(water(0), { promotion: { kind: 'PROMOTIONAL_PRICE', promotionId: 'P', unitPrice: { scaledAmount: 1n } } }),
      ],
      ['lines[0].lineDiscount.percent', withLine(water(0), { lineDiscount: { kind: 'PERCENT', percent: { scaledPercent: 50_000n } } })],
      ['lines[0].lineDiscount.amount', withLine(water(0), { lineDiscount: { kind: 'AMOUNT', amount: { minorUnits: -100n, currency: 'AOA' } } })],
      ['lines[0].tax.rate', withLine(water(0), { tax: { classification: 'DEMONSTRATION', rate: structuredClone(TaxRate.parse('14')) } })],
      [
        'lines[0].promotion.percent',
        withLine(water(0), { promotion: { kind: 'PERCENT', promotionId: 'P', percent: Object.create(DiscountPercentage.prototype) as unknown } }),
      ],
    ];
    for (const [field, line] of forgedFields) expectStage0([line], { reason: 'invalid-instance', field });
  });

  it('[VR-05] keeps genuine quantities immutable: they cannot be adulterated into negative values', () => {
    const quantity = water(0).quantity;
    expect(Object.isFrozen(quantity)).toBe(true);
    expect(() => Object.defineProperty(quantity, 'scaledAmount', { value: -1n })).toThrow(TypeError);
    expect(quantity.scaledAmount).toBe(1n);
    expect(reasonOf(() => CommercialQuantity.fromScaled(-1n, 'UN'))).toBe('negative-amount');
    // Um objecto que herda de uma instância genuína não é genuíno.
    const derived = Object.create(quantity, { scaledAmount: { value: -1n } }) as unknown;
    expectStage0([water(0), withLine(water(1), { quantity: derived })], {
      reason: 'invalid-instance',
      field: 'lines[1].quantity',
    });
  });

  it('[VR-06] refuses duplicated or invalid positions without renumbering, including a resubmitted reading', () => {
    expectStage0([water(0), water(1), water(0)], { reason: 'duplicate-position', field: 'lines[2].originalPosition' });
    expectStage0([water(4), lineOf({ position: 4, quantity: '1', price: '2' })], {
      reason: 'duplicate-position',
      field: 'lines[1].originalPosition',
    });
    for (const originalPosition of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1, '0', undefined, null]) {
      const line = originalPosition === undefined ? without(water(0), 'originalPosition') : withLine(water(0), { originalPosition });
      const expected = originalPosition === undefined ? 'invalid-instance' : 'invalid-position';
      expect(reasonOf(validateLines(line)), String(originalPosition)).toBe(expected);
    }
  });

  it('[VR-07] uses the tenant given by the composition and never infers it from the readings', () => {
    // Todas as leituras de B num pedido de A: recusadas, nunca aceites como B.
    const ofB = [0, 1].map((position) => lineOf({ position, quantity: '1', price: '1', tenantId: TENANT_B }));
    expect(outcomeOf(validate(readingsOf(ofB, TENANT_A)))).toEqual({ reason: 'tenant-mismatch', field: 'lines[0].tenantId' });
    expectStage0([water(0), withLine(water(1), { tenantId: TENANT_B })], { reason: 'tenant-mismatch', field: 'lines[1].tenantId' });
    expectStage0([priceWith(water(0), { tenantId: TENANT_B })], { reason: 'tenant-mismatch', field: 'lines[0].price.tenantId' });
    // Isolamento positivo: as mesmas leituras de B são aceites no pedido de B e ficam com B.
    expect(demoPolicy.validateReadings(readingsOf(ofB, TENANT_B)).map((line) => line.tenantId)).toEqual([TENANT_B, TENANT_B]);
    // Tenant do pedido malformado ou ausente.
    for (const tenantId of ['', 'abc', '00000000-0000-0000-0000-000000000000', 42, null]) {
      expect(outcomeOf(validate({ ...readingsOf([water(0)]), tenantId }))).toEqual({ reason: 'invalid-reference', field: 'tenantId' });
    }
    expect(outcomeOf(validate(without(readingsOf([water(0)]), 'tenantId')))).toEqual({
      reason: 'invalid-instance',
      field: 'tenantId',
    });
  });

  it('[VR-08] refuses invalid currency, policy references, classifications, units and price versions', () => {
    for (const currency of ['USD', 'aoa', '', 1, null]) {
      expect(outcomeOf(validate({ ...readingsOf([water(0)]), currency }))).toEqual({ reason: 'currency-mismatch', field: 'currency' });
    }
    expectStage0([withLine(water(0), { arithmeticPolicy: { id: 'arit-demo-1', version: 1 } })], {
      reason: 'invalid-reference',
      field: 'lines[0].arithmeticPolicy.id',
    });
    expectStage0([withLine(water(0), { taxBreakdownPolicy: { id: 'TAX-DEMO-A', version: 0 } })], {
      reason: 'invalid-reference',
      field: 'lines[0].taxBreakdownPolicy.version',
    });
    expectStage0([water(0), withLine(water(1), { arithmeticPolicy: { id: 'ARIT-DEMO-1', version: 2 } })], {
      reason: 'mixed-policy-version',
      field: 'lines[1].arithmeticPolicy',
    });
    expectStage0([withLine(water(0), { taxBreakdownPolicy: { id: 'TAX-OTHER', version: 1 } })], {
      reason: 'policy-mismatch',
      field: 'taxBreakdownPolicy',
    });
    expectStage0([withLine(water(0), { tax: { classification: 'IVA', rate: TaxRate.parse('14') } })], {
      reason: 'policy-mismatch',
      field: 'lines[0].tax.classification',
    });
    expectStage0([withLine(water(0), { unitSpec: ProductUnitSpec.create('KG', ['KG', 'G']) })], {
      reason: 'unit-mismatch',
      field: 'lines[0].unitSpec',
    });
    expectStage0([priceWith(water(0), { priceVersion: '  ' })], {
      reason: 'price-version-missing',
      field: 'lines[0].price.priceVersion',
    });
  });

  it('[VR-09] refuses an empty list, a non-list and a non-object request', () => {
    expect(outcomeOf(validate(readingsOf([])))).toEqual({ reason: 'empty-document', field: 'lines' });
    expect(outcomeOf(validate({ ...readingsOf([]), lines: 'x' }))).toEqual({ reason: 'invalid-instance', field: 'lines' });
    expect(outcomeOf(validate(without(readingsOf([water(0)]), 'lines')))).toEqual({ reason: 'invalid-instance', field: 'lines' });
    for (const input of [null, undefined, 1, 'readings', [water(0)]]) {
      expect(outcomeOf(validate(input))).toEqual({ reason: 'invalid-instance', field: 'document' });
    }
  });
});

describe('commerce validateReadings — no arithmetic and no port (SM-1b M1)', () => {
  it('[VR-10] never calls the injected decomposition port, even when it would throw or not close', () => {
    const { policy, state } = countingPolicy();
    const lines = [water(0), water(1, '3'), lineOf({ position: 2, unit: 'KG', quantity: '0.742', price: '1200' })];
    expect(policy.validateReadings(readingsOf(lines))).toHaveLength(3);
    expect(state.calls).toBe(0);
    let throwingCalls = 0;
    const throwing = createAritDemo1Policy({
      reference: { id: 'TAX-DEMO-A', version: 1 },
      splitIncludedTax: () => {
        throwingCalls += 1;
        throw new Error('port must not be called');
      },
    });
    expect(throwing.validateReadings(readingsOf(lines))).toHaveLength(3);
    const notClosing = createAritDemo1Policy({
      reference: { id: 'TAX-DEMO-A', version: 1 },
      splitIncludedTax: (finalAmount) => ({ baseAmount: finalAmount, taxAmount: Money.fromMinorUnits(1n, 'AOA') }),
    });
    expect(reasonOf(() => notClosing.calculateDocument(documentOf(lines)))).toBe('tax-breakdown-inconsistent');
    expect(notClosing.validateReadings(readingsOf(lines))).toHaveLength(3);
    expect(throwingCalls).toBe(0);
    // Uma referência de porta diferente continua a ser verificada pela etapa 0.
    const otherPort = createAritDemo1Policy({ ...createTaxDemoAPolicy(), reference: { id: 'TAX-DEMO-B', version: 1 } });
    expect(outcomeOf(() => otherPort.validateReadings(readingsOf(lines)))).toEqual({
      reason: 'policy-mismatch',
      field: 'taxBreakdownPolicy',
    });
  });

  it('[VR-11] produces no monetary error that only the calculation after merging could produce', () => {
    // Produto preço × quantidade não representável: só o passo 1 o detecta.
    const huge = lineOf({ position: 0, quantity: '9223372036854775807', price: '922337203685477.5807' });
    expect(reasonOf(calculateLines(huge))).toBe('arithmetic-overflow');
    expect(demoPolicy.validateReadings(readingsOf([huge]))[0]?.quantity.scaledAmount).toBe(9223372036854775807n);
    // Duas linhas representáveis cuja soma não cabe em Money: só o passo 6 o detecta.
    const atLimit = lineOf({ position: 0, quantity: '9223372036854775807', price: '0.01' });
    const cent = lineOf({ position: 1, quantity: '1', price: '0.01' });
    expect(reasonOf(calculateLines(atLimit, cent))).toBe('arithmetic-overflow');
    expect(demoPolicy.validateReadings(readingsOf([atLimit, cent]))).toHaveLength(2);
    // Desconto de linha superior ao bruto: só o passo 3 o detecta.
    const excessive = withLine(water(0), { lineDiscount: { kind: 'AMOUNT', amount: money('350.01') } });
    expect(reasonOf(calculateLines(excessive))).toBe('discount-exceeds-total');
    const kept = demoPolicy.validateReadings(readingsOf([excessive]))[0]?.lineDiscount;
    expect(kept?.kind === 'AMOUNT' ? kept.amount.minorUnits : undefined).toBe(35_001n);
  });

  it('[VR-12] keeps calculateDocument unchanged: the snapshot recalculates to the same result and revalidates to itself', () => {
    const callerLines = [
      water(0),
      lineOf({ position: 1, unit: 'KG', quantity: '0.742', price: '1200', lineDiscount: { kind: 'PERCENT', percent: percent('10') } }),
      water(2, '2'),
    ];
    const snapshot = demoPolicy.validateReadings(readingsOf(callerLines));
    const discount = { kind: 'AMOUNT', amount: money('50.00') } as const;
    const fromSnapshot = demoPolicy.calculateDocument(documentOf(snapshot, discount));
    const fromCaller = demoPolicy.calculateDocument(documentOf(callerLines, discount));
    expect(plain(fromSnapshot)).toEqual(plain(fromCaller));
    expect(fromSnapshot.totalAmount.minorUnits).toBe(fromCaller.totalAmount.minorUnits);
    expect(fromSnapshot.taxAmount.minorUnits).toBe(fromCaller.taxAmount.minorUnits);
    expect(plain(demoPolicy.validateReadings(readingsOf(snapshot)))).toEqual(plain(snapshot));
  });
});

describe('commerce validateReadings — equivalence and closed reasons (SM-1b M1)', () => {
  it('[VR-13] refuses exactly what stage 0 of calculateDocument refuses, on seeded mutated readings', () => {
    // Gerador xorshift das fixtures, com semente fixa: execução determinística, sem Math.random.
    const next = seededRandom(0x5eed_1b01);
    const mutations: readonly ((line: CommercialLineInput) => unknown)[] = [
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
      (line) => withLine(line, { promotion: { kind: 'BOGUS' } }),
      (line) => without(line, 'unitSpec'),
      () => null,
    ];
    const afterStage0 = new Set<CommerceErrorReason | 'ok'>(['ok', 'arithmetic-overflow', 'discount-exceeds-total']);
    let refused = 0;
    let accepted = 0;
    for (let sample = 0; sample < 400; sample += 1) {
      const count = 1 + next(4);
      const lines = Array.from({ length: count }, (_, position) => {
        const mutation = mutations[next(mutations.length)];
        return mutation === undefined ? water(position) : mutation(water(position, String(1 + next(3))));
      });
      const validated = outcomeOf(validate(readingsOf(lines)));
      const calculated = outcomeOf(calculateLines(...lines));
      if (validated.reason === 'ok') {
        accepted += 1;
        expect(afterStage0.has(calculated.reason), `sample ${sample}`).toBe(true);
      } else {
        refused += 1;
        expect(calculated, `sample ${sample}`).toEqual(validated);
      }
    }
    expect(refused).toBeGreaterThan(100);
    expect(accepted).toBeGreaterThan(20);
  });

  it('[VR-14] adds no error reason and echoes no received value', () => {
    expect(COMMERCE_ERROR_REASONS).toHaveLength(27);
    let thrown: unknown;
    try {
      demoPolicy.validateReadings(readingsOf([withLine(water(0), { productId: 'SEGREDO-'.repeat(40) })]));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toBe('commerce: invalid-reference (lines[0].productId)');
  });
});
