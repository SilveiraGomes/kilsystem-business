import { CommerceDomainError } from './errors.js';
import { formatScaled, parseScaledDecimal, requireDecimalText } from './internal/decimal.js';
import { PERCENT_ONE } from './internal/limits.js';
import { readTextDto } from './internal/records.js';

export interface PercentageDto {
  readonly percent: string;
}

const PERCENT_SCALE = 4;
const PERCENT_DTO_KEYS = ['percent'] as const;

/** Passos 1 a 5 para percentagens de desconto: o funcional (100 %) só depois do estrutural. */
function parseDiscountPercent(text: string, field: string): bigint {
  const raw = parseScaledDecimal(text, PERCENT_SCALE, field);
  if (raw > PERCENT_ONE) throw new CommerceDomainError('invalid-percentage', field);
  return raw;
}

const CREATE_DISCOUNT: unique symbol = Symbol('commerce.discount-percentage.create');
let hasDiscountPercentageBrand: (value: unknown) => boolean;

/** Percentagem de desconto à escala 4; funcional `0..100.0000` (SM-1-D §4.2). */
export class DiscountPercentage {
  readonly #scaledPercent: bigint;

  private constructor(token: typeof CREATE_DISCOUNT, scaledPercent: bigint) {
    if (token !== CREATE_DISCOUNT || new.target !== DiscountPercentage) {
      throw new CommerceDomainError('invalid-instance', 'DiscountPercentage');
    }
    this.#scaledPercent = scaledPercent;
    Object.freeze(this);
  }

  static {
    hasDiscountPercentageBrand = (value: unknown): boolean =>
      typeof value === 'object' && value !== null && #scaledPercent in value;
  }

  static parse(text: string): DiscountPercentage {
    const checked = requireDecimalText(text, 'percent');
    return new DiscountPercentage(CREATE_DISCOUNT, parseDiscountPercent(checked, 'percent'));
  }

  static fromDto(dto: PercentageDto): DiscountPercentage {
    const { percent } = readTextDto(dto, PERCENT_DTO_KEYS, 'PercentageDto');
    return new DiscountPercentage(CREATE_DISCOUNT, parseDiscountPercent(percent, 'PercentageDto.percent'));
  }

  get scaledPercent(): bigint {
    return this.#scaledPercent;
  }

  toCanonicalString(): string {
    return formatScaled(this.#scaledPercent, PERCENT_SCALE);
  }

  toDto(): PercentageDto {
    return Object.freeze({ percent: this.toCanonicalString() });
  }
}
Object.freeze(DiscountPercentage.prototype);
Object.freeze(DiscountPercentage);

const CREATE_TAX_RATE: unique symbol = Symbol('commerce.tax-rate.create');
let hasTaxRateBrand: (value: unknown) => boolean;

/**
 * Taxa à escala 4; só limite estrutural no núcleo. Usada apenas por `TAX-DEMO-A` (demonstração):
 * não representa nenhuma taxa fiscal real (DP-SM0-07 e PI-07 pendentes).
 */
export class TaxRate {
  readonly #scaledPercent: bigint;

  private constructor(token: typeof CREATE_TAX_RATE, scaledPercent: bigint) {
    if (token !== CREATE_TAX_RATE || new.target !== TaxRate) throw new CommerceDomainError('invalid-instance', 'TaxRate');
    this.#scaledPercent = scaledPercent;
    Object.freeze(this);
  }

  static {
    hasTaxRateBrand = (value: unknown): boolean => typeof value === 'object' && value !== null && #scaledPercent in value;
  }

  static parse(text: string): TaxRate {
    const checked = requireDecimalText(text, 'percent');
    return new TaxRate(CREATE_TAX_RATE, parseScaledDecimal(checked, PERCENT_SCALE, 'percent'));
  }

  static fromDto(dto: PercentageDto): TaxRate {
    const { percent } = readTextDto(dto, PERCENT_DTO_KEYS, 'PercentageDto');
    return new TaxRate(CREATE_TAX_RATE, parseScaledDecimal(percent, PERCENT_SCALE, 'PercentageDto.percent'));
  }

  get scaledPercent(): bigint {
    return this.#scaledPercent;
  }

  toCanonicalString(): string {
    return formatScaled(this.#scaledPercent, PERCENT_SCALE);
  }

  toDto(): PercentageDto {
    return Object.freeze({ percent: this.toCanonicalString() });
  }
}
Object.freeze(TaxRate.prototype);
Object.freeze(TaxRate);

/** Interno ao pacote: marca privada de `DiscountPercentage`. */
export function isDiscountPercentage(value: unknown): value is DiscountPercentage {
  return hasDiscountPercentageBrand(value);
}

/** Interno ao pacote: marca privada de `TaxRate`. */
export function isTaxRate(value: unknown): value is TaxRate {
  return hasTaxRateBrand(value);
}
