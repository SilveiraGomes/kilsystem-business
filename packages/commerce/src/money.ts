import { CommerceDomainError } from './errors.js';
import { formatScaled, parseScaledDecimal, requireDecimalText } from './internal/decimal.js';
import { INT64_MAX } from './internal/limits.js';
import { readTextDto } from './internal/records.js';
import { isCurrencyCode, type CurrencyCode } from './units.js';

export interface MoneyDto {
  readonly currency: CurrencyCode;
  readonly amount: string;
}

const MONEY_SCALE = 2;
const MONEY_DTO_KEYS = ['currency', 'amount'] as const;

// Regras 2 e 3 da SM-1-D §4.1: símbolo de criação do módulo, nunca exportado nem registado.
const CREATE: unique symbol = Symbol('commerce.money.create');
// Verificação de marca privada do módulo, atribuída no bloco `static` (protecção da classe).
let hasMoneyBrand: (value: unknown) => boolean;

/** Montante final em cêntimos (escala 2), `0..INT64_MAX`. Instâncias, classe e protótipo congelados. */
export class Money {
  readonly #currency: CurrencyCode;
  readonly #minorUnits: bigint;

  private constructor(token: typeof CREATE, currency: CurrencyCode, minorUnits: bigint) {
    if (token !== CREATE || new.target !== Money) throw new CommerceDomainError('invalid-instance', 'Money');
    this.#currency = currency;
    this.#minorUnits = minorUnits;
    Object.freeze(this);
  }

  static {
    hasMoneyBrand = (value: unknown): boolean => typeof value === 'object' && value !== null && #minorUnits in value;
  }

  /** Fábrica a partir de cêntimos: tipo, moeda, sinal e `INT64_MAX` validados antes de criar. */
  static fromMinorUnits(minorUnits: bigint, currency: CurrencyCode): Money {
    if (typeof minorUnits !== 'bigint') throw new CommerceDomainError('invalid-instance', 'minorUnits');
    if (!isCurrencyCode(currency)) throw new CommerceDomainError('currency-mismatch', 'currency');
    if (minorUnits < 0n) throw new CommerceDomainError('negative-amount', 'minorUnits');
    if (minorUnits > INT64_MAX) throw new CommerceDomainError('out-of-range', 'minorUnits');
    return new Money(CREATE, currency, minorUnits);
  }

  /** Texto decimal canónico de entrada (SM-1-D §4.2), escala 2. */
  static parse(text: string, currency: CurrencyCode): Money {
    const checked = requireDecimalText(text, 'amount');
    if (!isCurrencyCode(currency)) throw new CommerceDomainError('currency-mismatch', 'currency');
    return new Money(CREATE, currency, parseScaledDecimal(checked, MONEY_SCALE, 'amount'));
  }

  static fromDto(dto: MoneyDto): Money {
    const { currency, amount } = readTextDto(dto, MONEY_DTO_KEYS, 'MoneyDto');
    if (!isCurrencyCode(currency)) throw new CommerceDomainError('currency-mismatch', 'MoneyDto.currency');
    return new Money(CREATE, currency, parseScaledDecimal(amount, MONEY_SCALE, 'MoneyDto.amount'));
  }

  get currency(): CurrencyCode {
    return this.#currency;
  }

  get minorUnits(): bigint {
    return this.#minorUnits;
  }

  toCanonicalString(): string {
    return formatScaled(this.#minorUnits, MONEY_SCALE);
  }

  toDto(): MoneyDto {
    return Object.freeze({ currency: this.#currency, amount: this.toCanonicalString() });
  }
}
Object.freeze(Money.prototype);
Object.freeze(Money);

/** Interno ao pacote (não consta de `index.ts`): marca privada de `Money`. */
export function isMoney(value: unknown): value is Money {
  return hasMoneyBrand(value);
}

/**
 * Interno: materializa um resultado calculado. Acima de `INT64_MAX` é `arithmetic-overflow` (o
 * intermédio exacto não cabe no tipo público), nunca *wrap* nem saturação (SM-1-D §6.2).
 */
export function moneyFromComputed(minorUnits: bigint, currency: CurrencyCode, field: string): Money {
  if (minorUnits > INT64_MAX) throw new CommerceDomainError('arithmetic-overflow', field);
  return Money.fromMinorUnits(minorUnits, currency);
}
