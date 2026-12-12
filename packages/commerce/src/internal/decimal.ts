import { CommerceDomainError } from '../errors.js';
import { INT64_MAX, INT64_MAX_DIGITS, MAX_DECIMAL_LENGTH } from './limits.js';

// Gramática única de entrada, só ASCII (SM-1-D §4.2). Sem sinal, sem expoente, sem separadores.
const DECIMAL_FORM = /^(0|[1-9][0-9]*)(\.[0-9]+)?$/;
const LEADING_ZEROS = /^0+(?=[0-9])/;

export type DecimalScale = 0 | 2 | 3 | 4;

/**
 * Passo 0 da SM-1-D §4.2: só um primitivo `string`. Verificado com `typeof` antes de qualquer
 * expressão regular, conversão implícita ou `BigInt`, por isso `toString`, `valueOf` e
 * `Symbol.toPrimitive` de um objecto nunca são chamados.
 */
export function requireDecimalText(text: unknown, field: string): string {
  if (typeof text !== 'string') throw new CommerceDomainError('invalid-instance', field);
  return text;
}

/**
 * Passos 1 a 4 da SM-1-D §4.2 sobre um texto já verificado pelo passo 0. Devolve o inteiro bruto à
 * escala pedida. O limite funcional do tipo (passo 5) fica com quem chama.
 */
export function parseScaledDecimal(text: string, scale: DecimalScale, field: string): bigint {
  if (text.length > MAX_DECIMAL_LENGTH) throw new CommerceDomainError('invalid-decimal', field);
  const match = DECIMAL_FORM.exec(text);
  const integerPart = match?.[1];
  if (match === null || integerPart === undefined) throw new CommerceDomainError('invalid-decimal', field);
  const fractionPart = match[2] === undefined ? '' : match[2].slice(1);
  if (fractionPart.length > scale) throw new CommerceDomainError('scale-exceeded', field);
  // Limite estrutural sem construir um `bigint` sem limite: no máximo 19 algarismos significativos.
  const digits = `${integerPart}${fractionPart.padEnd(scale, '0')}`.replace(LEADING_ZEROS, '');
  if (digits.length > INT64_MAX_DIGITS) throw new CommerceDomainError('out-of-range', field);
  const raw = BigInt(digits);
  if (raw > INT64_MAX) throw new CommerceDomainError('out-of-range', field);
  return raw;
}

/** Texto canónico: escala completa, sem formatação localizada (SM-1-D §4.2). */
export function formatScaled(raw: bigint, scale: DecimalScale): string {
  if (scale === 0) return raw.toString();
  const divisor = 10n ** BigInt(scale);
  const integerPart = (raw / divisor).toString();
  const fractionPart = (raw % divisor).toString().padStart(scale, '0');
  return `${integerPart}.${fractionPart}`;
}
