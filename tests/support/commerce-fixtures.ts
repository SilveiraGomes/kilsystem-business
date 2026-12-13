import { CommerceDomainError, type CommerceErrorReason } from '../../packages/commerce/src/index';

export const INT64_MAX = 9223372036854775807n;

/** Resultado observável de uma operação: a razão do `CommerceDomainError`, ou `ok`. */
export interface Outcome {
  readonly reason: CommerceErrorReason | 'ok';
  readonly field?: string | undefined;
}

/** Executa e devolve a razão; outros erros propagam, para não serem confundidos com recusas. */
export const outcomeOf = (action: () => unknown): Outcome => {
  try {
    action();
    return { reason: 'ok' };
  } catch (error) {
    if (error instanceof CommerceDomainError) return { reason: error.reason, field: error.field };
    throw error;
  }
};

export const reasonOf = (action: () => unknown): CommerceErrorReason | 'ok' => outcomeOf(action).reason;

/** Construtor visto como em JavaScript, sem a restrição `private` do TypeScript. */
export type LooseConstructor = new (...args: unknown[]) => object;

/** Objecto com conversões instrumentadas: conta chamadas a `toString`, `valueOf` e `Symbol.toPrimitive`. */
export const unstableTextObject = (): { readonly value: object; readonly calls: () => number } => {
  let calls = 0;
  const next = (): string => {
    calls += 1;
    return calls === 1 ? '5' : '123456789012345678901';
  };
  const value = {
    toString: next,
    valueOf: next,
    [Symbol.toPrimitive]: next,
  };
  return { value, calls: () => calls };
};

/** Gerador determinístico (xorshift32) para testes de propriedade reprodutíveis; não monetário. */
export const seededRandom = (seed: number): ((limit: number) => number) => {
  let state = seed >>> 0 || 1;
  return (limit: number): number => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state % limit;
  };
};

/** Cêntimos legíveis, para mensagens de teste. */
export const cents = (value: bigint): string => {
  const integer = (value / 100n).toString();
  const fraction = (value % 100n).toString().padStart(2, '0');
  return `${integer}.${fraction}`;
};
