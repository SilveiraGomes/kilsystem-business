import { CommerceDomainError } from './errors.js';
import { formatScaled, parseScaledDecimal, requireDecimalText } from './internal/decimal.js';
import { INT64_MAX } from './internal/limits.js';
import { readTextDto } from './internal/records.js';
import { isCommercialUnit, isCurrencyCode, type CommercialUnit, type CurrencyCode } from './units.js';

export interface UnitPriceDto {
  readonly currency: CurrencyCode;
  readonly perUnit: CommercialUnit;
  readonly amount: string;
}

const PRICE_SCALE = 4;
const UNIT_PRICE_DTO_KEYS = ['currency', 'perUnit', 'amount'] as const;

const CREATE: unique symbol = Symbol('commerce.unit-price.create');
let hasUnitPriceBrand: (value: unknown) => boolean;

/** Preço unitário à escala 4 por `UN`, `KG` ou `L` (nunca por `G`). */
export class UnitPrice {
  readonly #currency: CurrencyCode;
  readonly #perUnit: CommercialUnit;
  readonly #scaledAmount: bigint;

  private constructor(token: typeof CREATE, currency: CurrencyCode, perUnit: CommercialUnit, scaledAmount: bigint) {
    if (token !== CREATE || new.target !== UnitPrice) throw new CommerceDomainError('invalid-instance', 'UnitPrice');
    this.#currency = currency;
    this.#perUnit = perUnit;
    this.#scaledAmount = scaledAmount;
    Object.freeze(this);
  }

  static {
    hasUnitPriceBrand = (value: unknown): boolean =>
      typeof value === 'object' && value !== null && #scaledAmount in value;
  }

  static fromScaled(scaledAmount: bigint, currency: CurrencyCode, perUnit: CommercialUnit): UnitPrice {
    if (typeof scaledAmount !== 'bigint') throw new CommerceDomainError('invalid-instance', 'scaledAmount');
    if (!isCurrencyCode(currency)) throw new CommerceDomainError('currency-mismatch', 'currency');
    if (!isCommercialUnit(perUnit)) throw new CommerceDomainError('unit-not-allowed', 'perUnit');
    if (scaledAmount < 0n) throw new CommerceDomainError('negative-amount', 'scaledAmount');
    if (scaledAmount > INT64_MAX) throw new CommerceDomainError('out-of-range', 'scaledAmount');
    return new UnitPrice(CREATE, currency, perUnit, scaledAmount);
  }

  static parse(text: string, currency: CurrencyCode, perUnit: CommercialUnit): UnitPrice {
    const checked = requireDecimalText(text, 'amount');
    if (!isCurrencyCode(currency)) throw new CommerceDomainError('currency-mismatch', 'currency');
    if (!isCommercialUnit(perUnit)) throw new CommerceDomainError('unit-not-allowed', 'perUnit');
    return new UnitPrice(CREATE, currency, perUnit, parseScaledDecimal(checked, PRICE_SCALE, 'amount'));
  }

  static fromDto(dto: UnitPriceDto): UnitPrice {
    const { currency, perUnit, amount } = readTextDto(dto, UNIT_PRICE_DTO_KEYS, 'UnitPriceDto');
    if (!isCurrencyCode(currency)) throw new CommerceDomainError('currency-mismatch', 'UnitPriceDto.currency');
    if (!isCommercialUnit(perUnit)) throw new CommerceDomainError('unit-not-allowed', 'UnitPriceDto.perUnit');
    return new UnitPrice(CREATE, currency, perUnit, parseScaledDecimal(amount, PRICE_SCALE, 'UnitPriceDto.amount'));
  }

  get currency(): CurrencyCode {
    return this.#currency;
  }

  get perUnit(): CommercialUnit {
    return this.#perUnit;
  }

  get scaledAmount(): bigint {
    return this.#scaledAmount;
  }

  toCanonicalString(): string {
    return formatScaled(this.#scaledAmount, PRICE_SCALE);
  }

  toDto(): UnitPriceDto {
    return Object.freeze({ currency: this.#currency, perUnit: this.#perUnit, amount: this.toCanonicalString() });
  }
}
Object.freeze(UnitPrice.prototype);
Object.freeze(UnitPrice);

/** Interno ao pacote: marca privada de `UnitPrice`. */
export function isUnitPrice(value: unknown): value is UnitPrice {
  return hasUnitPriceBrand(value);
}
