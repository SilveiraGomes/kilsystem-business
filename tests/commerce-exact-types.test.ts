import { describe, expect, it } from 'vitest';

import {
  allocateLargestRemainder,
  CommercialQuantity,
  DiscountPercentage,
  InputQuantity,
  Money,
  ProductUnitSpec,
  TaxRate,
  toCommercialQuantity,
  UnitPrice,
  type CommercialUnit,
  type CurrencyCode,
  type InputUnit,
  type MoneyDto,
  type PercentageDto,
} from '../packages/commerce/src/index';
import { INT64_MAX, outcomeOf, reasonOf, unstableTextObject, type LooseConstructor } from './support/commerce-fixtures';

// SM-1a-M1: tipos exactos opacos, gramática, DTO e unidades (SM-1-D §4.1, §4.2, §9.2; D-289/D-290).
const AOA: CurrencyCode = 'AOA';
const asBigint = (value: unknown): bigint => value as bigint;
const asText = (value: unknown): string => value as string;
const asCurrency = (value: unknown): CurrencyCode => value as CurrencyCode;
const asCommercialUnit = (value: unknown): CommercialUnit => value as CommercialUnit;
const asInputUnit = (value: unknown): InputUnit => value as InputUnit;
const looseMoney = Money as unknown as LooseConstructor;
const oneCentParts = [{ originalPosition: 0, weight: 1n }] as const;

/** Cada classe exacta, com uma fábrica legítima e uma operação que verifica a marca. */
const EXACT_CLASSES = [
  { name: 'Money', type: Money as unknown, factory: 'fromMinorUnits', make: () => Money.fromMinorUnits(1n, AOA) },
  { name: 'UnitPrice', type: UnitPrice as unknown, factory: 'fromScaled', make: () => UnitPrice.fromScaled(1n, AOA, 'UN') },
  {
    name: 'CommercialQuantity',
    type: CommercialQuantity as unknown,
    factory: 'fromScaled',
    make: () => CommercialQuantity.fromScaled(1n, 'UN'),
  },
  { name: 'InputQuantity', type: InputQuantity as unknown, factory: 'fromScaled', make: () => InputQuantity.fromScaled(1n, 'G') },
  { name: 'DiscountPercentage', type: DiscountPercentage as unknown, factory: 'parse', make: () => DiscountPercentage.parse('5') },
  { name: 'TaxRate', type: TaxRate as unknown, factory: 'parse', make: () => TaxRate.parse('14') },
  {
    name: 'ProductUnitSpec',
    type: ProductUnitSpec as unknown,
    factory: 'create',
    make: () => ProductUnitSpec.create('KG', ['KG', 'G']),
  },
] as const;

/** Parsers de todos os tipos exactos com o passo 0 da §4.2. */
const PARSERS: readonly { readonly name: string; readonly parse: (text: unknown) => unknown }[] = [
  { name: 'Money', parse: (text) => Money.parse(asText(text), AOA) },
  { name: 'UnitPrice', parse: (text) => UnitPrice.parse(asText(text), AOA, 'KG') },
  { name: 'CommercialQuantity', parse: (text) => CommercialQuantity.parse(asText(text), 'UN') },
  { name: 'InputQuantity', parse: (text) => InputQuantity.parse(asText(text), 'G') },
  { name: 'DiscountPercentage', parse: (text) => DiscountPercentage.parse(asText(text)) },
  { name: 'TaxRate', parse: (text) => TaxRate.parse(asText(text)) },
];

describe('commerce exact types — limits and grammar', () => {
  it('[N-01] accepts INT64_MAX cents and serializes it; INT64_MAX + 1 is out-of-range', () => {
    const max = Money.fromMinorUnits(INT64_MAX, AOA);
    expect(max.toCanonicalString()).toBe('92233720368547758.07');
    expect(Money.parse('92233720368547758.07', AOA).minorUnits).toBe(INT64_MAX);
    expect(reasonOf(() => Money.fromMinorUnits(INT64_MAX + 1n, AOA))).toBe('out-of-range');
  });

  it('[N-03] applies the §4.2 table deterministically, by the documented validation order', () => {
    const money: readonly (readonly [string, string])[] = [
      ['0', '0.00'],
      ['0.0', '0.00'],
      ['1.50', '1.50'],
      ['92233720368547758.07', '92233720368547758.07'],
    ];
    for (const [text, canonical] of money) expect(Money.parse(text, AOA).toCanonicalString(), text).toBe(canonical);
    const invalid = ['5.', '.5', '-0', '+1', '1e3', '1,5', '00.5', '01', ' 1', '１', '٣', '', '1'.repeat(65)];
    for (const text of invalid) expect(reasonOf(() => Money.parse(text, AOA)), text).toBe('invalid-decimal');
    expect(reasonOf(() => Money.parse('1.005', AOA))).toBe('scale-exceeded');
    expect(reasonOf(() => Money.parse('92233720368547758.08', AOA))).toBe('out-of-range');
    expect(reasonOf(() => Money.parse('1'.repeat(21), AOA))).toBe('out-of-range');
    // Comprimento antes da forma: 65 algarismos válidos dão invalid-decimal, não out-of-range.
    expect(reasonOf(() => Money.parse('9'.repeat(65), AOA))).toBe('invalid-decimal');
    // 64 caracteres com zeros à esquerda proibidos pela forma.
    expect(reasonOf(() => Money.parse(`0${'9'.repeat(63)}`, AOA))).toBe('invalid-decimal');
    expect(reasonOf(() => Money.parse('9'.repeat(64), AOA))).toBe('out-of-range');
  });

  it('[N-04] round-trips the maxima through DTO with exact bigint equality and the original class', () => {
    const money = Money.fromDto(Money.fromMinorUnits(INT64_MAX, AOA).toDto());
    expect(money).toBeInstanceOf(Money);
    expect(Object.getPrototypeOf(money)).toBe(Money.prototype);
    expect(money.minorUnits).toBe(INT64_MAX);
    expect(JSON.parse(JSON.stringify(money.toDto()))).toEqual({ currency: 'AOA', amount: '92233720368547758.07' });
    expect(UnitPrice.fromDto(UnitPrice.fromScaled(INT64_MAX, AOA, 'KG').toDto()).scaledAmount).toBe(INT64_MAX);
    expect(CommercialQuantity.fromDto(CommercialQuantity.fromScaled(INT64_MAX, 'L').toDto()).scaledAmount).toBe(INT64_MAX);
  });

  it('[PCT-01] [PCT-02] accept 0, 100 and 100.0000 with canonical scale 4', () => {
    expect(DiscountPercentage.parse('0').toCanonicalString()).toBe('0.0000');
    expect(DiscountPercentage.parse('100').toCanonicalString()).toBe('100.0000');
    expect(DiscountPercentage.parse('100.0000').scaledPercent).toBe(1_000_000n);
  });

  it('[PCT-03] rejects representable percentages above 100 % with invalid-percentage', () => {
    expect(reasonOf(() => DiscountPercentage.parse('100.0001'))).toBe('invalid-percentage');
    expect(reasonOf(() => DiscountPercentage.parse('922337203685477.5807'))).toBe('invalid-percentage');
  });

  it('[PCT-04] [PCT-05] reject signs, bad forms, excess scale and non-representable values in that order', () => {
    expect(reasonOf(() => DiscountPercentage.parse('-5'))).toBe('invalid-decimal');
    expect(reasonOf(() => DiscountPercentage.parse('-0.0001'))).toBe('invalid-decimal');
    for (const text of ['5,0', 'abc', '']) expect(reasonOf(() => DiscountPercentage.parse(text)), text).toBe('invalid-decimal');
    expect(reasonOf(() => DiscountPercentage.parse('100.00001'))).toBe('scale-exceeded');
    expect(reasonOf(() => DiscountPercentage.parse('922337203685477.5808'))).toBe('out-of-range');
    expect(reasonOf(() => DiscountPercentage.parse('1'.repeat(30)))).toBe('out-of-range');
  });

  it('[PCT-06] keeps TaxRate without a functional limit in the core', () => {
    expect(TaxRate.parse('922337203685477.5807').scaledPercent).toBe(INT64_MAX);
    expect(TaxRate.parse('14').toCanonicalString()).toBe('14.0000');
    expect(reasonOf(() => TaxRate.parse('922337203685477.5808'))).toBe('out-of-range');
  });

  it('[E-06] rejects zero quantities after the structural limit', () => {
    expect(reasonOf(() => CommercialQuantity.parse('0', 'UN'))).toBe('zero-quantity');
    expect(reasonOf(() => CommercialQuantity.parse('0.000', 'KG'))).toBe('zero-quantity');
    expect(reasonOf(() => CommercialQuantity.fromScaled(0n, 'KG'))).toBe('zero-quantity');
    expect(reasonOf(() => InputQuantity.parse('0', 'G'))).toBe('zero-quantity');
    expect(reasonOf(() => CommercialQuantity.fromScaled(-1n, 'UN'))).toBe('negative-amount');
  });

  it('[E-07] rejects any currency other than AOA in factories and DTO', () => {
    expect(reasonOf(() => Money.fromMinorUnits(1n, asCurrency('USD')))).toBe('currency-mismatch');
    expect(reasonOf(() => Money.parse('1.00', asCurrency('USD')))).toBe('currency-mismatch');
    expect(reasonOf(() => UnitPrice.parse('1', asCurrency('aoa'), 'UN'))).toBe('currency-mismatch');
    expect(reasonOf(() => Money.fromDto({ currency: asCurrency('USD'), amount: '1.00' }))).toBe('currency-mismatch');
    expect(reasonOf(() => UnitPrice.fromDto({ currency: asCurrency('USD'), perUnit: 'UN', amount: '1' }))).toBe(
      'currency-mismatch',
    );
  });
});

describe('commerce exact types — units', () => {
  it('[U-01] converts 755 G into 0.755 KG with the same raw integer', () => {
    const spec = ProductUnitSpec.create('KG', ['KG', 'G']);
    const grams = InputQuantity.parse('755', 'G');
    const kilograms = toCommercialQuantity(grams, spec);
    expect(kilograms).toBeInstanceOf(CommercialQuantity);
    expect(kilograms.unit).toBe('KG');
    expect(kilograms.scaledAmount).toBe(755n);
    expect(kilograms.toCanonicalString()).toBe('0.755');
    expect(toCommercialQuantity(InputQuantity.parse('1.250', 'KG'), spec).toCanonicalString()).toBe('1.250');
  });

  it('[U-02] derives the scale from the unit and refuses extra decimals instead of rounding', () => {
    expect(CommercialQuantity.parse('0.755', 'KG').scale).toBe(3);
    expect(CommercialQuantity.parse('3', 'UN').toCanonicalString()).toBe('3');
    expect(CommercialQuantity.parse('1.25', 'L').toCanonicalString()).toBe('1.250');
    expect(reasonOf(() => CommercialQuantity.parse('3.001', 'UN'))).toBe('scale-exceeded');
    expect(reasonOf(() => CommercialQuantity.parse('3.0', 'UN'))).toBe('scale-exceeded');
    expect(reasonOf(() => InputQuantity.parse('755.1', 'G'))).toBe('scale-exceeded');
    expect(reasonOf(() => CommercialQuantity.parse('0.7550', 'KG'))).toBe('scale-exceeded');
    expect(reasonOf(() => CommercialQuantity.parse('1.0001', 'L'))).toBe('scale-exceeded');
  });

  it('[U-03] refuses ambiguous unit pairs and undeclared input units', () => {
    expect(reasonOf(() => ProductUnitSpec.create('L', ['G']))).toBe('ambiguous-conversion');
    expect(reasonOf(() => ProductUnitSpec.create('KG', ['UN']))).toBe('ambiguous-conversion');
    expect(reasonOf(() => ProductUnitSpec.create('KG', ['L']))).toBe('ambiguous-conversion');
    const kilogramsOnly = ProductUnitSpec.create('KG', ['KG']);
    expect(reasonOf(() => toCommercialQuantity(InputQuantity.parse('755', 'G'), kilogramsOnly))).toBe('unit-not-allowed');
  });

  it('[U-04] keeps InputQuantity apart from CommercialQuantity at compile time and at run time', () => {
    const grams = InputQuantity.parse('755', 'G');
    // @ts-expect-error U-04: InputQuantity não é atribuível a CommercialQuantity.
    const misuse: CommercialQuantity = grams;
    expect(misuse).toBe(grams);
    const spec = ProductUnitSpec.create('KG', ['KG', 'G']);
    expect(reasonOf(() => toCommercialQuantity(CommercialQuantity.parse('1', 'KG') as unknown as InputQuantity, spec))).toBe(
      'invalid-instance',
    );
    // `CommercialUnit` não contém G: um preço por G não existe.
    expect(reasonOf(() => UnitPrice.parse('1', AOA, asCommercialUnit('G')))).toBe('unit-not-allowed');
    expect(reasonOf(() => CommercialQuantity.parse('755', asCommercialUnit('G')))).toBe('unit-not-allowed');
  });

  it('[E-05] refuses units outside the catalog and empty or repeated input lists', () => {
    expect(reasonOf(() => CommercialQuantity.fromScaled(1n, asCommercialUnit('KGS')))).toBe('unit-not-allowed');
    expect(reasonOf(() => InputQuantity.parse('1', asInputUnit('kg')))).toBe('unit-not-allowed');
    expect(reasonOf(() => UnitPrice.fromScaled(1n, AOA, asCommercialUnit('KGS')))).toBe('unit-not-allowed');
    expect(reasonOf(() => ProductUnitSpec.create(asCommercialUnit('KGS'), ['KG']))).toBe('unit-not-allowed');
    expect(reasonOf(() => ProductUnitSpec.create('KG', []))).toBe('unit-not-allowed');
    expect(reasonOf(() => ProductUnitSpec.create('KG', ['G', 'G']))).toBe('unit-not-allowed');
    expect(reasonOf(() => ProductUnitSpec.create('KG', [asInputUnit('LB')]))).toBe('unit-not-allowed');
    // Por regra: a unidade fora do catálogo é decidida antes do par ambíguo de uma posição anterior.
    expect(outcomeOf(() => ProductUnitSpec.create('KG', ['UN', asInputUnit('LB')]))).toEqual({
      reason: 'unit-not-allowed',
      field: 'inputUnits[1]',
    });
  });

  it('[U-06] returns frozen input unit lists that the caller cannot alter', () => {
    const units: InputUnit[] = ['KG', 'G'];
    const spec = ProductUnitSpec.create('KG', units);
    units.push('L');
    expect(spec.inputUnits).toEqual(['KG', 'G']);
    expect(Object.isFrozen(spec.inputUnits)).toBe(true);
  });
});

describe('commerce exact types — opaque instances (I-01 to I-09)', () => {
  it('[I-01] refuses object literals at compile time and at run time', () => {
    // @ts-expect-error I-01: um literal não é atribuível a Money (classe nominal com campos privados).
    const literal: Money = { currency: 'AOA', minorUnits: -1n };
    expect(reasonOf(() => allocateLargestRemainder(literal, oneCentParts))).toBe('invalid-instance');
  });

  it('[I-02] refuses direct construction from JavaScript', () => {
    expect(reasonOf(() => new looseMoney(-1n))).toBe('invalid-instance');
    expect(reasonOf(() => new looseMoney(undefined, 'AOA', -1n))).toBe('invalid-instance');
    // @ts-expect-error I-02: o construtor é privado no TypeScript.
    expect(reasonOf(() => new Money())).toBe('invalid-instance');
  });

  it('[I-03] refuses forged creation symbols, plain or registered', () => {
    expect(reasonOf(() => new looseMoney(Symbol('commerce.money.create'), 'AOA', -1n))).toBe('invalid-instance');
    expect(reasonOf(() => new looseMoney(Symbol.for('commerce.money.create'), 'AOA', -1n))).toBe('invalid-instance');
  });

  it('[I-04] refuses subclasses and Reflect.construct; inherited factories build the original class', () => {
    class WithConstructor extends looseMoney {
      constructor() {
        super(Symbol('commerce.money.create'), 'AOA', -1n);
      }
    }
    class WithoutConstructor extends looseMoney {}
    expect(reasonOf(() => new WithConstructor())).toBe('invalid-instance');
    expect(reasonOf(() => new WithoutConstructor('AOA', -1n))).toBe('invalid-instance');
    expect(reasonOf(() => Reflect.construct(looseMoney, [undefined, 'AOA', -1n], WithoutConstructor))).toBe(
      'invalid-instance',
    );
    const inherited = (WithoutConstructor as unknown as typeof Money).fromMinorUnits(1n, AOA);
    expect(Object.getPrototypeOf(inherited)).toBe(Money.prototype);
    // @ts-expect-error I-04: em TypeScript, `extends Money` não compila (construtor privado).
    class Forbidden extends Money {}
    expect(Forbidden.prototype).toBeInstanceOf(Money);
  });

  it('[I-05] refuses Object.create(prototype) and structured clones in operations', () => {
    const fake = Object.create(Money.prototype) as Money;
    expect(reasonOf(() => allocateLargestRemainder(fake, oneCentParts))).toBe('invalid-instance');
    const clone = structuredClone(Money.fromMinorUnits(100n, AOA));
    expect(reasonOf(() => allocateLargestRemainder(clone, oneCentParts))).toBe('invalid-instance');
    const spec = ProductUnitSpec.create('KG', ['G']);
    const fakeInput = Object.create(InputQuantity.prototype) as InputQuantity;
    expect(reasonOf(() => toCommercialQuantity(fakeInput, spec))).toBe('invalid-instance');
    expect(reasonOf(() => toCommercialQuantity(InputQuantity.parse('1', 'G'), structuredClone(spec)))).toBe(
      'invalid-instance',
    );
  });

  it('[I-06] accepts legitimate instances, which are frozen', () => {
    for (const exact of EXACT_CLASSES) {
      const instance = exact.make();
      expect(Object.isFrozen(instance), exact.name).toBe(true);
      expect(() => {
        Object.setPrototypeOf(instance, {});
      }, exact.name).toThrow(TypeError);
    }
    const money = Money.fromMinorUnits(5n, AOA);
    expect(() => {
      (money as unknown as { minorUnits: bigint }).minorUnits = 7n;
    }).toThrow(TypeError);
    expect(money.minorUnits).toBe(5n);
    expect(allocateLargestRemainder(money, oneCentParts)[0]?.amount.minorUnits).toBe(5n);
  });

  it('[I-07] factories reject negatives, out-of-range, number and foreign currency', () => {
    expect(reasonOf(() => Money.fromMinorUnits(-1n, AOA))).toBe('negative-amount');
    expect(reasonOf(() => Money.fromMinorUnits(INT64_MAX + 1n, AOA))).toBe('out-of-range');
    expect(reasonOf(() => Money.fromMinorUnits(asBigint(5), AOA))).toBe('invalid-instance');
    expect(reasonOf(() => Money.fromMinorUnits(1n, asCurrency('USD')))).toBe('currency-mismatch');
    expect(reasonOf(() => UnitPrice.fromScaled(asBigint(1.5), AOA, 'UN'))).toBe('invalid-instance');
    expect(reasonOf(() => CommercialQuantity.fromScaled(asBigint('3'), 'UN'))).toBe('invalid-instance');
    expect(reasonOf(() => UnitPrice.fromScaled(-1n, AOA, 'UN'))).toBe('negative-amount');
    expect(reasonOf(() => InputQuantity.fromScaled(INT64_MAX + 1n, 'G'))).toBe('out-of-range');
    // @ts-expect-error I-07: `number` não é aceite em compilação.
    expect(reasonOf(() => Money.fromMinorUnits(10, AOA))).toBe('invalid-instance');
  });

  it('[I-08] parse accepts only primitive strings and never triggers implicit conversions', () => {
    for (const parser of PARSERS) {
      for (const value of [5, 5n, null, undefined, true, new String('5'), ['5'], { amount: '5' }]) {
        expect(reasonOf(() => parser.parse(value)), `${parser.name}`).toBe('invalid-instance');
      }
      const unstable = unstableTextObject();
      expect(reasonOf(() => parser.parse(unstable.value)), parser.name).toBe('invalid-instance');
      expect(unstable.calls(), parser.name).toBe(0);
    }
  });

  it('[I-09] freezes every class and prototype and exposes no replaceable brand check', () => {
    for (const exact of EXACT_CLASSES) {
      const type = exact.type as Record<string, unknown> & { readonly prototype: object };
      expect(Object.isFrozen(type), exact.name).toBe(true);
      expect(Object.isFrozen(type.prototype), exact.name).toBe(true);
      expect(() => {
        type[exact.factory] = () => 'FORGED';
      }, exact.name).toThrow(TypeError);
      expect(() => {
        type.isGenuine = () => true;
      }, exact.name).toThrow(TypeError);
      expect(() => Object.defineProperty(type.prototype, 'toString', { value: () => 'FORGED' }), exact.name).toThrow(
        TypeError,
      );
      expect(() => {
        Object.setPrototypeOf(type.prototype, {});
      }, exact.name).toThrow(TypeError);
      const ownNames = [...Object.getOwnPropertyNames(type), ...Object.getOwnPropertyNames(type.prototype)];
      expect(ownNames.filter((name) => /^(?:is|has)[A-Z]|brand|genuine/i.test(name)), exact.name).toEqual([]);
    }
    const accessor = Object.getOwnPropertyDescriptor(Money.prototype, 'minorUnits');
    expect(() => Object.defineProperty(Money.prototype, 'minorUnits', { get: () => -1n })).toThrow(TypeError);
    expect(Object.getOwnPropertyDescriptor(Money.prototype, 'minorUnits')).toEqual(accessor);
    // Depois das tentativas: forjados continuam recusados, legítimos aceites.
    expect(reasonOf(() => allocateLargestRemainder(Object.create(Money.prototype) as Money, oneCentParts))).toBe(
      'invalid-instance',
    );
    expect(allocateLargestRemainder(Money.fromMinorUnits(3n, AOA), oneCentParts)[0]?.amount.minorUnits).toBe(3n);
  });
});

describe('commerce exact types — DTO', () => {
  it('[DTO-01] round-trips every exact type at maxima and admitted zeros, keeping the original class', () => {
    interface RoundTrip {
      readonly original: { toDto(): unknown };
      readonly restore: (dto: never) => unknown;
      readonly raw: (value: never) => bigint;
    }
    const money = (value: Money): RoundTrip => ({
      original: value,
      restore: (dto: MoneyDto) => Money.fromDto(dto),
      raw: (restored: Money) => restored.minorUnits,
    });
    const price = (value: UnitPrice): RoundTrip => ({
      original: value,
      restore: (dto: ReturnType<UnitPrice['toDto']>) => UnitPrice.fromDto(dto),
      raw: (restored: UnitPrice) => restored.scaledAmount,
    });
    const commercial = (value: CommercialQuantity): RoundTrip => ({
      original: value,
      restore: (dto: ReturnType<CommercialQuantity['toDto']>) => CommercialQuantity.fromDto(dto),
      raw: (restored: CommercialQuantity) => restored.scaledAmount,
    });
    const input = (value: InputQuantity): RoundTrip => ({
      original: value,
      restore: (dto: ReturnType<InputQuantity['toDto']>) => InputQuantity.fromDto(dto),
      raw: (restored: InputQuantity) => restored.scaledAmount,
    });
    const discount = (value: DiscountPercentage): RoundTrip => ({
      original: value,
      restore: (dto: PercentageDto) => DiscountPercentage.fromDto(dto),
      raw: (restored: DiscountPercentage) => restored.scaledPercent,
    });
    const rate = (value: TaxRate): RoundTrip => ({
      original: value,
      restore: (dto: PercentageDto) => TaxRate.fromDto(dto),
      raw: (restored: TaxRate) => restored.scaledPercent,
    });
    const cases: readonly RoundTrip[] = [
      money(Money.fromMinorUnits(0n, AOA)),
      money(Money.fromMinorUnits(INT64_MAX, AOA)),
      price(UnitPrice.fromScaled(0n, AOA, 'UN')),
      price(UnitPrice.fromScaled(INT64_MAX, AOA, 'L')),
      commercial(CommercialQuantity.fromScaled(1n, 'KG')),
      commercial(CommercialQuantity.fromScaled(INT64_MAX, 'UN')),
      input(InputQuantity.fromScaled(INT64_MAX, 'G')),
      discount(DiscountPercentage.parse('0')),
      discount(DiscountPercentage.parse('100')),
      rate(TaxRate.parse('0')),
      rate(TaxRate.parse('922337203685477.5807')),
    ];
    for (const { original, restore, raw } of cases) {
      const dto = JSON.parse(JSON.stringify(original.toDto())) as never;
      const restored = restore(dto);
      expect(Object.getPrototypeOf(restored)).toBe(Object.getPrototypeOf(original));
      expect(raw(restored as never)).toBe(raw(original as never));
      expect(Object.isFrozen(original.toDto())).toBe(true);
    }
    expect(reasonOf(() => Money.fromDto({ currency: AOA, amount: '1.005' }))).toBe('scale-exceeded');
    expect(reasonOf(() => Money.fromDto({ currency: AOA, amount: '1,00' }))).toBe('invalid-decimal');
    expect(reasonOf(() => CommercialQuantity.fromDto({ unit: 'UN', amount: '0' }))).toBe('zero-quantity');
    expect(reasonOf(() => DiscountPercentage.fromDto({ percent: '100.0001' }))).toBe('invalid-percentage');
    expect(reasonOf(() => TaxRate.fromDto({ percent: '922337203685477.5808' }))).toBe('out-of-range');
  });

  it('[DTO-02] rejects null, non-object, incomplete and mistyped DTO without implicit conversion', () => {
    const fromMoneyDto = (dto: unknown) => () => Money.fromDto(dto as MoneyDto);
    [null, undefined, '350.00', 350, [], ['AOA', '350.00']].forEach((dto, index) => {
      expect(reasonOf(fromMoneyDto(dto)), `case ${index}`).toBe('invalid-instance');
    });
    expect(outcomeOf(fromMoneyDto({ currency: 'AOA' }))).toEqual({ reason: 'invalid-instance', field: 'MoneyDto.amount' });
    for (const amount of [350, 350n, null, new String('350.00')]) {
      expect(reasonOf(fromMoneyDto({ currency: 'AOA', amount }))).toBe('invalid-instance');
    }
    const unstable = unstableTextObject();
    expect(reasonOf(fromMoneyDto({ currency: 'AOA', amount: unstable.value }))).toBe('invalid-instance');
    expect(unstable.calls()).toBe(0);
    expect(reasonOf(() => DiscountPercentage.fromDto({ percent: 5 } as unknown as PercentageDto))).toBe(
      'invalid-instance',
    );
    expect(reasonOf(() => CommercialQuantity.fromDto({ unit: asCommercialUnit('KGS'), amount: '1' }))).toBe(
      'unit-not-allowed',
    );
    // Tipo do campo antes da moeda: { currency: 'USD', amount: 1 } é invalid-instance.
    expect(reasonOf(fromMoneyDto({ currency: 'USD', amount: 1 }))).toBe('invalid-instance');
  });

  it('[DTO-03] reads each expected DTO field exactly once and ignores extra fields', () => {
    let amountReads = 0;
    let extraReads = 0;
    const dto = {
      currency: 'AOA',
      get amount(): string {
        amountReads += 1;
        return amountReads === 1 ? '1.00' : '999999.99';
      },
      get extra(): string {
        extraReads += 1;
        return 'x';
      },
    };
    expect(Money.fromDto(dto as MoneyDto).minorUnits).toBe(100n);
    expect(amountReads).toBe(1);
    expect(extraReads).toBe(0);
  });
});
