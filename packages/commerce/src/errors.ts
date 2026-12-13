/**
 * Razões fechadas dos erros do núcleo comercial (SM-1-D §4.6, D-289). Uma razão nova exige decisão
 * própria; as condições sem razão própria usam uma destas (SM-1-D §4.6).
 */
export const COMMERCE_ERROR_REASONS = Object.freeze([
  // formato e limites
  'invalid-decimal',
  'scale-exceeded',
  'out-of-range',
  'arithmetic-overflow',
  'negative-amount',
  'zero-quantity',
  'invalid-percentage',
  'invalid-reference',
  'invalid-instance',
  // unidades e moeda
  'unit-not-allowed',
  'unit-mismatch',
  'ambiguous-conversion',
  'currency-mismatch',
  // rateio e descontos
  'empty-allocation',
  'negative-weight',
  'zero-total-weight',
  'invalid-position',
  'duplicate-position',
  'discount-exceeds-total',
  // documento e políticas
  'empty-document',
  'tenant-mismatch',
  'policy-mismatch',
  'mixed-policy-version',
  'price-version-missing',
  'tax-breakdown-inconsistent',
  // devolução
  'return-quantity-exceeded',
  'return-amount-inconsistent',
] as const);

export type CommerceErrorReason = (typeof COMMERCE_ERROR_REASONS)[number];

/**
 * Erro de domínio comercial. A mensagem contém só a razão e o nome do campo (definido pelo próprio
 * núcleo), nunca o valor recebido.
 */
export class CommerceDomainError extends Error {
  override readonly name = 'CommerceDomainError';
  readonly reason: CommerceErrorReason;
  readonly field: string | undefined;

  constructor(reason: CommerceErrorReason, field?: string) {
    super(field === undefined ? `commerce: ${reason}` : `commerce: ${reason} (${field})`);
    this.reason = reason;
    this.field = field;
  }
}
