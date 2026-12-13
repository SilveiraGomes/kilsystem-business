import {
  ARIT_DEMO_1,
  CommercialQuantity,
  createAritDemo1Policy,
  DiscountPercentage,
  Money,
  ProductUnitSpec,
  TAX_DEMO_A,
  TaxRate,
  UnitPrice,
  type CommercialDocumentInput,
  type CommercialLineInput,
  type CommercialUnit,
  type DocumentDiscount,
  type LineDiscount,
  type Promotion,
} from '../../packages/commerce/src/index';
import { parseTenantId, type TenantId } from '../../packages/shared-types/src/index';

// Tenants fictícios de teste (UUID v4 canónicos); não correspondem a empresas reais.
export const TENANT_A: TenantId = parseTenantId('7c9e6679-7425-40de-944b-e07fc1f90ae7');
export const TENANT_B: TenantId = parseTenantId('0f8fad5b-d9cb-469f-a165-70867728950e');

export const demoPolicy = createAritDemo1Policy();

export const money = (text: string): Money => Money.parse(text, 'AOA');

export interface LineSpec {
  readonly position: number;
  readonly unit?: CommercialUnit;
  readonly quantity: string;
  readonly price: string;
  readonly rate?: string;
  readonly promotion?: Promotion;
  readonly lineDiscount?: LineDiscount;
  readonly tenantId?: TenantId;
}

/** Linha demonstrativa válida; os campos podem ser substituídos pelos testes negativos. */
export const lineOf = (spec: LineSpec): CommercialLineInput => {
  const unit = spec.unit ?? 'UN';
  return {
    tenantId: spec.tenantId ?? TENANT_A,
    originalPosition: spec.position,
    productId: `product-${spec.position}`,
    unitSpec: ProductUnitSpec.create(unit, unit === 'KG' ? ['KG', 'G'] : [unit]),
    quantity: CommercialQuantity.parse(spec.quantity, unit),
    price: {
      tenantId: spec.tenantId ?? TENANT_A,
      priceListId: 'demo-list',
      priceVersion: 'v1',
      unitPrice: UnitPrice.parse(spec.price, 'AOA', unit),
    },
    promotion: spec.promotion ?? { kind: 'NONE' },
    lineDiscount: spec.lineDiscount ?? { kind: 'NONE' },
    tax: { classification: 'DEMONSTRATION', rate: TaxRate.parse(spec.rate ?? '14') },
    arithmeticPolicy: { id: ARIT_DEMO_1.id, version: ARIT_DEMO_1.version },
    taxBreakdownPolicy: { id: TAX_DEMO_A.id, version: TAX_DEMO_A.version },
  };
};

export const documentOf = (
  lines: readonly CommercialLineInput[],
  documentDiscount: DocumentDiscount = { kind: 'NONE' },
): CommercialDocumentInput => ({ tenantId: TENANT_A, currency: 'AOA', lines, documentDiscount });

/** Linhas `UN` de quantidade 1 com o mesmo preço, em posições 0..n-1. */
export const repeatedLines = (count: number, price: string): CommercialLineInput[] =>
  Array.from({ length: count }, (_, position) => lineOf({ position, quantity: '1', price }));

/** Substitui campos de uma linha por valores arbitrários, como faria um chamador JavaScript. */
export const withLine = (line: CommercialLineInput, patch: Readonly<Record<string, unknown>>): CommercialLineInput => {
  const patched: Record<string, unknown> = { ...line, ...patch };
  return patched as unknown as CommercialLineInput;
};

/** Cópia sem a propriedade indicada (propriedade ausente, não `undefined`). */
export const without = <Value extends object>(value: Value, key: string): Value => {
  const copy = { ...value } as Record<string, unknown>;
  delete copy[key];
  return copy as Value;
};

/** F-17 (V-16): água 2 UN × 350,00 com 5 %; banana 0,742 KG × 1 200,00/KG com 10 %; desconto 50,00. */
export const f17Document = (): CommercialDocumentInput =>
  documentOf(
    [
      lineOf({ position: 0, quantity: '2', price: '350', lineDiscount: { kind: 'PERCENT', percent: percent('5') } }),
      lineOf({
        position: 1,
        unit: 'KG',
        quantity: '0.742',
        price: '1200',
        lineDiscount: { kind: 'PERCENT', percent: percent('10') },
      }),
    ],
    { kind: 'AMOUNT', amount: money('50.00') },
  );

export function percent(text: string): DiscountPercentage {
  return DiscountPercentage.parse(text);
}
