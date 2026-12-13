/** Única moeda do recorte inicial (SM-1-D §4.1). */
export type CurrencyCode = 'AOA';

/** Unidades comerciais: linhas, preços e resultados (DP-SM0-09, D-289). */
export type CommercialUnit = 'UN' | 'KG' | 'L';

/** Unidades de entrada: as comerciais e `G`, só de etiqueta ou balança, convertida em `KG`. */
export type InputUnit = CommercialUnit | 'G';

/** A escala decorre da unidade; não é um campo independente. */
export const UNIT_SCALE: Readonly<Record<InputUnit, 0 | 3>> = Object.freeze({ UN: 0, KG: 3, L: 3, G: 0 });

// Comparações estritas contra o catálogo fechado, sem conversão (SM-1-D §4.2).
export const isCurrencyCode = (value: unknown): value is CurrencyCode => value === 'AOA';

export const isCommercialUnit = (value: unknown): value is CommercialUnit =>
  value === 'UN' || value === 'KG' || value === 'L';

export const isInputUnit = (value: unknown): value is InputUnit => isCommercialUnit(value) || value === 'G';
