/**
 * `@kil-business/commerce` — núcleo comercial puro (SM-1a, D-290; contratos da SM-1-D, D-289).
 *
 * Sem persistência, transporte, autorização nem regras fiscais reais. As verificações de marca dos
 * tipos exactos são privadas dos módulos e não constam desta API (SM-1-D §4.1).
 */
export { COMMERCE_ERROR_REASONS, CommerceDomainError, type CommerceErrorReason } from './errors.js';
export { UNIT_SCALE, type CommercialUnit, type CurrencyCode, type InputUnit } from './units.js';
export { Money, type MoneyDto } from './money.js';
export { UnitPrice, type UnitPriceDto } from './unit-price.js';
export {
  CommercialQuantity,
  InputQuantity,
  type CommercialQuantityDto,
  type InputQuantityDto,
} from './quantity.js';
export { DiscountPercentage, TaxRate, type PercentageDto } from './percentage.js';
export { ProductUnitSpec, toCommercialQuantity } from './product-unit-spec.js';
export {
  accumulatedFinalReturn,
  allocateLargestRemainder,
  roundHalfUp,
  type AccumulatedFinalReturnInput,
  type AllocatedPart,
  type AllocationPart,
} from './arithmetic.js';
export type {
  CommercialArithmeticPolicy,
  CommercialDocumentInput,
  CommercialDocumentResult,
  CommercialLineInput,
  CommercialLineResult,
  CommercialReadingsInput,
  DemonstrationTax,
  DocumentDiscount,
  LineDiscount,
  PolicyReference,
  PriceSnapshot,
  Promotion,
  TaxBreakdown,
  TaxBreakdownPolicy,
  TaxSummaryEntry,
} from './document-types.js';
export {
  ARIT_DEMO_1,
  createAritDemo1Policy,
  createTaxDemoAPolicy,
  TAX_DEMO_A,
  type DemonstrationArithmeticPolicy,
  type DemonstrationClassification,
  type DemonstrationTaxBreakdownPolicy,
} from './demonstration.js';
