import type { TenantId } from '@kil-business/shared-types';

import type { AccumulatedFinalReturnInput, AllocatedPart, AllocationPart } from './arithmetic.js';
import type { Money } from './money.js';
import type { DiscountPercentage, TaxRate } from './percentage.js';
import type { ProductUnitSpec } from './product-unit-spec.js';
import type { CommercialQuantity } from './quantity.js';
import type { UnitPrice } from './unit-price.js';
import type { CurrencyCode } from './units.js';

/** Referência versionada de uma política: `id` `^[A-Z0-9][A-Z0-9-]{0,63}$`, `version` inteiro seguro `>= 1`. */
export interface PolicyReference {
  readonly id: string;
  readonly version: number;
}

/** Preço fixado na linha quando é registada (DP-SM0-08 demonstrativa). */
export interface PriceSnapshot {
  readonly tenantId: TenantId;
  readonly priceListId: string;
  /** Obrigatório e não vazio. */
  readonly priceVersion: string;
  /** Identifica `perUnit`. */
  readonly unitPrice: UnitPrice;
}

/** Uma promoção por linha; preço promocional e percentagem não se acumulam. */
export type Promotion =
  | { readonly kind: 'NONE' }
  | { readonly kind: 'PERCENT'; readonly promotionId: string; readonly percent: DiscountPercentage }
  | { readonly kind: 'PROMOTIONAL_PRICE'; readonly promotionId: string; readonly unitPrice: UnitPrice };

export type LineDiscount =
  | { readonly kind: 'NONE' }
  | { readonly kind: 'PERCENT'; readonly percent: DiscountPercentage }
  | { readonly kind: 'AMOUNT'; readonly amount: Money };

/**
 * Só por valor no recorte inicial. O desconto de documento percentual (SM-RQ-PRD-11, Aprovado) fica
 * pendente como SM1-PEND-01, sem regra inventada: será uma extensão aditiva com decisão própria.
 */
export type DocumentDiscount = { readonly kind: 'NONE' } | { readonly kind: 'AMOUNT'; readonly amount: Money };

/** `'DEMONSTRATION'` é deliberadamente o único membro: não é classificação fiscal (PI-07, DP-SM0-07). */
export interface DemonstrationTax {
  readonly classification: 'DEMONSTRATION';
  readonly rate: TaxRate;
}

export interface CommercialLineInput {
  readonly tenantId: TenantId;
  /** Inteiro seguro `>= 0`, único no documento. */
  readonly originalPosition: number;
  readonly productId: string;
  readonly unitSpec: ProductUnitSpec;
  /** Nunca `G`: uma entrada em gramas é convertida antes com `toCommercialQuantity`. */
  readonly quantity: CommercialQuantity;
  readonly price: PriceSnapshot;
  readonly promotion: Promotion;
  readonly lineDiscount: LineDiscount;
  readonly tax: DemonstrationTax;
  readonly arithmeticPolicy: PolicyReference;
  readonly taxBreakdownPolicy: PolicyReference;
}

export interface CommercialLineResult {
  /** Cópia própria, congelada em profundidade. */
  readonly input: CommercialLineInput;
  /** Passo 1. */
  readonly gross: Money;
  /** Passo 2. */
  readonly promotionDiscount: Money;
  /** Passo 3. */
  readonly lineDiscount: Money;
  /** Resultado do passo 3 e peso do passo 4. */
  readonly amountBeforeDocumentDiscount: Money;
  /** Parcela do passo 4. */
  readonly documentDiscount: Money;
  readonly finalAmount: Money;
  /** Passo 5. */
  readonly baseAmount: Money;
  /** Passo 5. */
  readonly taxAmount: Money;
  readonly arithmeticPolicy: PolicyReference;
  readonly taxBreakdownPolicy: PolicyReference;
}

export interface CommercialDocumentInput {
  readonly tenantId: TenantId;
  readonly currency: CurrencyCode;
  /** Pelo menos uma. */
  readonly lines: readonly CommercialLineInput[];
  readonly documentDiscount: DocumentDiscount;
}

/**
 * Leituras a validar antes de uma composição sectorial (SM-1b M1, D-291 (3)). Os campos têm os nomes
 * do documento para que razões e campos de erro sejam os da etapa 0 de `calculateDocument`.
 */
export interface CommercialReadingsInput {
  /** Do `TenantContext` autenticado da composição; nunca inferido de uma leitura. */
  readonly tenantId: TenantId;
  readonly currency: CurrencyCode;
  /** Lista integral das leituras originais; pelo menos uma. */
  readonly lines: readonly CommercialLineInput[];
}

export interface TaxSummaryEntry {
  readonly classification: 'DEMONSTRATION';
  readonly rate: TaxRate;
  readonly taxBreakdownPolicy: PolicyReference;
  readonly baseAmount: Money;
  readonly taxAmount: Money;
  readonly finalAmount: Money;
}

export interface CommercialDocumentResult {
  readonly tenantId: TenantId;
  readonly currency: CurrencyCode;
  readonly arithmeticPolicy: PolicyReference;
  readonly taxBreakdownPolicy: PolicyReference;
  /** Pela ordem de entrada. */
  readonly lines: readonly CommercialLineResult[];
  readonly documentDiscount: Money;
  readonly totalAmount: Money;
  readonly baseAmount: Money;
  readonly taxAmount: Money;
  /** Por taxa crescente; somas das linhas, nunca recalculadas no total. */
  readonly taxSummary: readonly TaxSummaryEntry[];
}

export interface TaxBreakdown {
  readonly baseAmount: Money;
  readonly taxAmount: Money;
}

/** Porta de decomposição de um montante final com imposto incluído. */
export interface TaxBreakdownPolicy {
  readonly reference: PolicyReference;
  splitIncludedTax(finalAmount: Money, tax: DemonstrationTax): TaxBreakdown;
}

/** Política aritmética injectável e versionada. */
export interface CommercialArithmeticPolicy {
  readonly reference: PolicyReference;
  readonly taxBreakdown: TaxBreakdownPolicy;
  /** Passos 1 a 6. */
  calculateDocument(input: CommercialDocumentInput): CommercialDocumentResult;
  /**
   * Só a etapa 0 de `calculateDocument`, com desconto de documento `NONE`: devolve cópias próprias
   * normalizadas e congeladas das leituras. Sem passos 1 a 6 e sem chamar a porta de decomposição.
   */
  validateReadings(input: CommercialReadingsInput): readonly CommercialLineInput[];
  /** Passos 4 e 7. */
  allocate(amount: Money, parts: readonly AllocationPart[]): readonly AllocatedPart[];
  /** Só montante final. */
  calculateAccumulatedFinalReturn(input: AccumulatedFinalReturnInput): Money;
}
