import { CommerceDomainError } from './errors.js';
import { CommercialQuantity, isInputQuantity, type InputQuantity } from './quantity.js';
import { isCommercialUnit, isInputUnit, type CommercialUnit, type InputUnit } from './units.js';

const CREATE: unique symbol = Symbol('commerce.product-unit-spec.create');
let hasProductUnitSpecBrand: (value: unknown) => boolean;

/** Par admitido: mesma unidade, ou `G → KG` (exacto, mesmo inteiro bruto). */
const isAllowedPair = (input: InputUnit, commercial: CommercialUnit): boolean =>
  input === commercial || (input === 'G' && commercial === 'KG');

/** Unidade comercial de um produto e unidades de entrada aceites (SM-1-D §3.5 e §4.1). */
export class ProductUnitSpec {
  readonly #commercialUnit: CommercialUnit;
  readonly #inputUnits: readonly InputUnit[];

  private constructor(token: typeof CREATE, commercialUnit: CommercialUnit, inputUnits: readonly InputUnit[]) {
    if (token !== CREATE || new.target !== ProductUnitSpec) {
      throw new CommerceDomainError('invalid-instance', 'ProductUnitSpec');
    }
    this.#commercialUnit = commercialUnit;
    this.#inputUnits = inputUnits;
    Object.freeze(this);
  }

  static {
    hasProductUnitSpecBrand = (value: unknown): boolean =>
      typeof value === 'object' && value !== null && #commercialUnit in value;
  }

  /**
   * Valida por regra sobre toda a lista, pela ordem de entrada: unidade comercial do catálogo; lista;
   * não vazia; cada unidade no catálogo; sem repetições; cada par admitido.
   */
  static create(commercialUnit: CommercialUnit, inputUnits: readonly InputUnit[]): ProductUnitSpec {
    if (!isCommercialUnit(commercialUnit)) throw new CommerceDomainError('unit-not-allowed', 'commercialUnit');
    if (!Array.isArray(inputUnits)) throw new CommerceDomainError('invalid-instance', 'inputUnits');
    const length = inputUnits.length;
    const copy: unknown[] = [];
    for (let index = 0; index < length; index += 1) copy.push(inputUnits[index]);
    if (copy.length === 0) throw new CommerceDomainError('unit-not-allowed', 'inputUnits');
    const units: InputUnit[] = [];
    copy.forEach((unit, index) => {
      if (!isInputUnit(unit)) throw new CommerceDomainError('unit-not-allowed', `inputUnits[${index}]`);
      units.push(unit);
    });
    units.forEach((unit, index) => {
      if (units.indexOf(unit) !== index) throw new CommerceDomainError('unit-not-allowed', `inputUnits[${index}]`);
    });
    units.forEach((unit, index) => {
      if (!isAllowedPair(unit, commercialUnit)) {
        throw new CommerceDomainError('ambiguous-conversion', `inputUnits[${index}]`);
      }
    });
    return new ProductUnitSpec(CREATE, commercialUnit, Object.freeze(units));
  }

  get commercialUnit(): CommercialUnit {
    return this.#commercialUnit;
  }

  /** Lista congelada. */
  get inputUnits(): readonly InputUnit[] {
    return this.#inputUnits;
  }
}
Object.freeze(ProductUnitSpec.prototype);
Object.freeze(ProductUnitSpec);

/** Interno ao pacote: marca privada de `ProductUnitSpec`. */
export function isProductUnitSpec(value: unknown): value is ProductUnitSpec {
  return hasProductUnitSpecBrand(value);
}

/**
 * Converte uma quantidade de entrada na unidade comercial do produto. Na mesma unidade é a
 * identidade; de `G` para `KG` mantém o inteiro bruto (1 g = 0,001 kg, a unidade bruta de `KG`).
 */
export function toCommercialQuantity(input: InputQuantity, spec: ProductUnitSpec): CommercialQuantity {
  if (!isInputQuantity(input)) throw new CommerceDomainError('invalid-instance', 'input');
  if (!isProductUnitSpec(spec)) throw new CommerceDomainError('invalid-instance', 'spec');
  if (!spec.inputUnits.includes(input.unit)) throw new CommerceDomainError('unit-not-allowed', 'input.unit');
  return CommercialQuantity.fromScaled(input.scaledAmount, spec.commercialUnit);
}
