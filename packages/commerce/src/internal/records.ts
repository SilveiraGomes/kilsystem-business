import { CommerceDomainError } from '../errors.js';

/** Objecto não nulo e não lista: a única forma aceite para DTO e estruturas de entrada. */
export function isPlainRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Lê cada campo previsto **uma única vez** para uma cópia local, sem ler campos adicionais
 * (SM-1-D §4.2, `fromDto`, passo 2). Um valor que não seja objecto dá `undefined` em todos os campos.
 */
export function copyFields<Key extends string>(
  value: unknown,
  keys: readonly Key[],
): Readonly<Record<Key, unknown>> {
  const copy = {} as Record<Key, unknown>;
  const source = isPlainRecord(value) ? value : undefined;
  for (const key of keys) copy[key] = source === undefined ? undefined : source[key];
  return copy;
}

/**
 * `fromDto`, passos 1 a 3 da SM-1-D §4.2: DTO objecto não nulo; cópia dos campos previstos lida uma
 * vez; campo ausente ou que não seja primitivo `string` → `invalid-instance`, sem conversão.
 */
export function readTextDto<Key extends string>(
  dto: unknown,
  keys: readonly Key[],
  field: string,
): Readonly<Record<Key, string>> {
  if (!isPlainRecord(dto)) throw new CommerceDomainError('invalid-instance', field);
  const copy = copyFields(dto, keys);
  const texts = {} as Record<Key, string>;
  for (const key of keys) {
    const value = copy[key];
    if (typeof value !== 'string') throw new CommerceDomainError('invalid-instance', `${field}.${key}`);
    texts[key] = value;
  }
  return texts;
}
