import { CommerceDomainError } from './errors.js';
import { formatScaled, parseScaledDecimal, requireDecimalText } from './internal/decimal.js';
import { INT64_MAX } from './internal/limits.js';
import { readTextDto } from './internal/records.js';
import { isCommercialUnit, isInputUnit, UNIT_SCALE, type CommercialUnit, type InputUnit } from './units.js';

export interface CommercialQuantityDto {
  readonly unit: CommercialUnit;
  readonly amount: string;
}

export interface InputQuantityDto {
  readonly unit: InputUnit;
  readonly amount: string;
}

const QUANTITY_DTO_KEYS = ['unit', 'amount'] as const;

/** Limites de uma quantidade: tipo, sinal, `INT64_MAX` (estrutural) e zero (funcional). */
function checkScaledQuantity(scaledAmount: unknown, field: string): bigint {
  if (typeof scaledAmount !== 'bigint') throw new CommerceDomainError('invalid-instance', field);
  if (scaledAmount < 0n) throw new CommerceDomainError('negative-amount', field);
  if (scaledAmount > INT64_MAX) throw new CommerceDomainError('out-of-range', field);
  if (scaledAmount === 0n) throw new CommerceDomainError('zero-quantity', field);
  return scaledAmount;
}

/** Passos 1 a 5 da SM-1-D §4.2 para quantidades: escala derivada da unidade; zero recusado. */
function parseQuantityText(text: string, unit: InputUnit, field: string): bigint {
  const raw = parseScaledDecimal(text, UNIT_SCALE[unit], field);
  if (raw === 0n) throw new CommerceDomainError('zero-quantity', field);
  return raw;
}

const CREATE_COMMERCIAL: unique symbol = Symbol('commerce.commercial-quantity.create');
let hasCommercialQuantityBrand: (value: unknown) => boolean;

/** Quantidade de linha em `UN` (escala 0), `KG` ou `L` (escala 3); `1..INT64_MAX`; nunca `G`. */
export class CommercialQuantity {
  readonly #unit: CommercialUnit;
  readonly #scaledAmount: bigint;

  private constructor(token: typeof CREATE_COMMERCIAL, unit: CommercialUnit, scaledAmount: bigint) {
    if (token !== CREATE_COMMERCIAL || new.target !== CommercialQuantity) {
      throw new CommerceDomainError('invalid-instance', 'CommercialQuantity');
    }
    this.#unit = unit;
    this.#scaledAmount = scaledAmount;
    Object.freeze(this);
  }

  static {
    hasCommercialQuantityBrand = (value: unknown): boolean =>
      typeof value === 'object' && value !== null && #scaledAmount in value;
  }

  static fromScaled(scaledAmount: bigint, unit: CommercialUnit): CommercialQuantity {
    if (typeof scaledAmount !== 'bigint') throw new CommerceDomainError('invalid-instance', 'scaledAmount');
    if (!isCommercialUnit(unit)) throw new CommerceDomainError('unit-not-allowed', 'unit');
    return new CommercialQuantity(CREATE_COMMERCIAL, unit, checkScaledQuantity(scaledAmount, 'scaledAmount'));
  }

  static parse(text: string, unit: CommercialUnit): CommercialQuantity {
    const checked = requireDecimalText(text, 'amount');
    if (!isCommercialUnit(unit)) throw new CommerceDomainError('unit-not-allowed', 'unit');
    return new CommercialQuantity(CREATE_COMMERCIAL, unit, parseQuantityText(checked, unit, 'amount'));
  }

  static fromDto(dto: CommercialQuantityDto): CommercialQuantity {
    const { unit, amount } = readTextDto(dto, QUANTITY_DTO_KEYS, 'CommercialQuantityDto');
    if (!isCommercialUnit(unit)) throw new CommerceDomainError('unit-not-allowed', 'CommercialQuantityDto.unit');
    return new CommercialQuantity(CREATE_COMMERCIAL, unit, parseQuantityText(amount, unit, 'CommercialQuantityDto.amount'));
  }

  get unit(): CommercialUnit {
    return this.#unit;
  }

  get scale(): 0 | 3 {
    return UNIT_SCALE[this.#unit];
  }

  get scaledAmount(): bigint {
    return this.#scaledAmount;
  }

  toCanonicalString(): string {
    return formatScaled(this.#scaledAmount, UNIT_SCALE[this.#unit]);
  }

  toDto(): CommercialQuantityDto {
    return Object.freeze({ unit: this.#unit, amount: this.toCanonicalString() });
  }
}
Object.freeze(CommercialQuantity.prototype);
Object.freeze(CommercialQuantity);

const CREATE_INPUT: unique symbol = Symbol('commerce.input-quantity.create');
let hasInputQuantityBrand: (value: unknown) => boolean;

/** Quantidade de entrada (etiqueta ou balança), incluindo `G`; só entra no cálculo convertida. */
export class InputQuantity {
  readonly #unit: InputUnit;
  readonly #scaledAmount: bigint;

  private constructor(token: typeof CREATE_INPUT, unit: InputUnit, scaledAmount: bigint) {
    if (token !== CREATE_INPUT || new.target !== InputQuantity) {
      throw new CommerceDomainError('invalid-instance', 'InputQuantity');
    }
    this.#unit = unit;
    this.#scaledAmount = scaledAmount;
    Object.freeze(this);
  }

  static {
    hasInputQuantityBrand = (value: unknown): boolean =>
      typeof value === 'object' && value !== null && #scaledAmount in value;
  }

  static fromScaled(scaledAmount: bigint, unit: InputUnit): InputQuantity {
    if (typeof scaledAmount !== 'bigint') throw new CommerceDomainError('invalid-instance', 'scaledAmount');
    if (!isInputUnit(unit)) throw new CommerceDomainError('unit-not-allowed', 'unit');
    return new InputQuantity(CREATE_INPUT, unit, checkScaledQuantity(scaledAmount, 'scaledAmount'));
  }

  static parse(text: string, unit: InputUnit): InputQuantity {
    const checked = requireDecimalText(text, 'amount');
    if (!isInputUnit(unit)) throw new CommerceDomainError('unit-not-allowed', 'unit');
    return new InputQuantity(CREATE_INPUT, unit, parseQuantityText(checked, unit, 'amount'));
  }

  static fromDto(dto: InputQuantityDto): InputQuantity {
    const { unit, amount } = readTextDto(dto, QUANTITY_DTO_KEYS, 'InputQuantityDto');
    if (!isInputUnit(unit)) throw new CommerceDomainError('unit-not-allowed', 'InputQuantityDto.unit');
    return new InputQuantity(CREATE_INPUT, unit, parseQuantityText(amount, unit, 'InputQuantityDto.amount'));
  }

  get unit(): InputUnit {
    return this.#unit;
  }

  get scale(): 0 | 3 {
    return UNIT_SCALE[this.#unit];
  }

  get scaledAmount(): bigint {
    return this.#scaledAmount;
  }

  toCanonicalString(): string {
    return formatScaled(this.#scaledAmount, UNIT_SCALE[this.#unit]);
  }

  toDto(): InputQuantityDto {
    return Object.freeze({ unit: this.#unit, amount: this.toCanonicalString() });
  }
}
Object.freeze(InputQuantity.prototype);
Object.freeze(InputQuantity);

/** Interno ao pacote: marca privada de `CommercialQuantity`. */
export function isCommercialQuantity(value: unknown): value is CommercialQuantity {
  return hasCommercialQuantityBrand(value);
}

/** Interno ao pacote: marca privada de `InputQuantity`. */
export function isInputQuantity(value: unknown): value is InputQuantity {
  return hasInputQuantityBrand(value);
}
