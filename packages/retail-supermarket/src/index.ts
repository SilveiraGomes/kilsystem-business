/**
 * `@kil-business/retail-supermarket` — núcleo sectorial puro do Supermercado (SM-1b, D-291).
 *
 * Só funde leituras antes do cálculo comercial; não calcula dinheiro, não persiste, não transporta e
 * não aplica regras fiscais. Depende apenas de `@kil-business/commerce` e de `shared-types`.
 */
export { mergeUnitReadings, type MergedSupermarketLine, type UnitReadingMergeContext } from './merge.js';
