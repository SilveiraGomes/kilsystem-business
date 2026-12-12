# SM-1-D — Formalização das decisões técnicas do Núcleo Comercial

- **Estado:** proposta técnica corrigida pela [SM-1-D-R1](SM-1-D-R1.md) (C-01 a C-06 da revisão SM-1-D-M) e pela [SM-1-D-R2](SM-1-D-R2.md) (SM1DR1M-01 a 08 da revisão incremental SM-1-D-R1-M, branch `docs/sm-1-d-r1-review`, commit `c18f9e8`), com fecho editorial SM-1-D-R2-E (SM1DR2M-01 a 04 da revisão SM-1-D-R2-M, branch `docs/sm-1-d-r2-review`, commit `3e4d31a`; nota de fecho na SM-1-D-R2 §11); **não ratificada**; sem autorização de implementação; aguarda verificação dirigida desses quatro achados.
- **Base verificada:** `main` `b268b4de3e880cc1686e9c27d12852fff2ab229f`.
- **Branch de entrega:** `docs/sm-1-domain-decisions` (PR #82, Draft). Revisão independente: branch `docs/sm-1-d-review`, commit `56655ada1c76069d40344b031d2b7eb15eab82cf` (PR #83, Draft), ficheiro `docs/tasks/SM-1-D-M.md` nessa branch.
- **Âmbito:** DP-SM0-02, DP-SM0-05, parte demonstrativa da DP-SM0-06, parte demonstrativa da DP-SM0-08 e DP-SM0-09.
- **Limites:** só documentação. Não cria pacotes, código comercial, testes de implementação, dependências, migrações, tabelas, *endpoints* nem alterações a `apps/desktop`.

## 1. Conclusão proposta

Recomenda-se ratificar as cinco decisões na direcção indicada pelo responsável, com os contratos e limites deste documento:

1. colocar os contratos comerciais, a aritmética exacta e a implementação demonstrativa `ARIT-DEMO-1` em `packages/commerce`; as regras específicas do supermercado em `packages/retail-supermarket`; manter `packages/shared-types` para identidade e isolamento; não alterar `packages/fiscal` nesta etapa. As dependências não têm ciclos e são verificadas mecanicamente;
2. representar montantes finais em cêntimos e todos os cálculos em `bigint`, com escalas fixas, limites explícitos e tipos opacos criados só por fábricas que validam, sem `number` nem *binary64* nas APIs monetárias;
3. adoptar `ARIT-DEMO-1` como política injectável e versionada, exclusivamente demonstrativa, com a ordem de oito operações da SM-0, uma operação de documento em etapas, *half-up* onde proposto, maior resto pelas maiores partes fraccionárias, conservação exacta nos rateios e devolução acumulada **apenas do montante final**;
4. usar preço público ilustrativo com IVA incluído, fixar o preço e as referências de política na linha, aplicar a variante A apenas na demonstração e construir resumos pela soma das linhas;
5. adoptar `UN`, `KG` e `L` como unidades comerciais e `G` apenas como unidade de entrada, convertida exactamente em `KG`; o preço unitário identifica a unidade a que se refere.

Estas recomendações não alteram `docs/decisions.md`, não fecham a PI-07, não ratificam percentagens ou códigos fiscais e não autorizam a SM-1. A implementação só pode começar depois da ratificação expressa das cinco DP e de um mandato próprio.

## 2. Ponto de partida verificado

- `packages/shared-types` contém contratos de domínio, identificadores, contexto empresarial e erros, sem dependência de aplicações. `packages/database` depende de `shared-types`; as aplicações e serviços dependem dos pacotes, não o inverso.
- `packages/accounting` e `packages/fiscal` são marcadores sem regras implementadas e sem condição `source` nas exportações. `packages/licensing` só expõe a porta `LicenseProvider`. Não existe `packages/commerce` nem `packages/retail-supermarket`.
- A D-010 exige representação decimal segura, documentos corrigidos por operações auditáveis e regras legais só com fonte, versão e vigência. A D-019 coloca «contratos de domínio e interfaces de repositório multiempresa» em `packages/shared-types` e a persistência em `packages/database` (ver a delimitação na §3.1).
- A D-285 aprovou apenas a DP-SM0-01 com alteração e a DP-SM0-29 (a). A D-286 integrou a SM-0 e manteve as outras 28 DP-SM0 por ratificar. A D-288 não autoriza a SM-1.
- A SM-0 §11 definia `ARIT-DEMO-1` com a frase «quotas com maior parte truncada», que contradiz o método: o maior resto ordena as **partes fraccionárias** que sobram depois da truncagem. As duas leituras só dão resultados diferentes quando a ordem das quotas truncadas difere da ordem das partes fraccionárias. Entre os vectores existentes, isso acontece em **V-04** e em **F-17/V-16**; V-03, V-05, V-06, V-07, V-11 e MR-01 dão o mesmo resultado com as duas leituras (verificado na SM-1-D-R1). A SM-0 §11.1 foi corrigida no commit `623c286`; o passo 4 de F-17 em `SM-0-flows.md` foi corrigido na SM-1-D-R1.

## 3. Alternativas e escolhas recomendadas

### 3.1 DP-SM0-02 — Organização em pacotes

| Alternativa | Avaliação | Recomendação |
| --- | --- | --- |
| Núcleo e política demonstrativa em `commerce`, sector em `retail-supermarket`, fronteira fiscal futura em `fiscal` | Mantém o núcleo reutilizável e testável sozinho, isola as regras sectoriais e impede que uma hipótese fiscal contamine os tipos monetários | **Escolher** |
| Colocar o núcleo em `shared-types` | Aumenta um pacote transversal já responsável por identidade, tenant e autorização; cria acoplamento de consumidores não comerciais | Rejeitar |
| Um pacote único `pos` | Mistura núcleo comercial, regras de supermercado e adaptação fiscal; dificulta outros sectores | Rejeitar |

Responsabilidades públicas propostas:

- `@kil-business/commerce`: tipos exactos (dinheiro, preço por unidade, quantidades, percentagens, taxas), unidades e conversão de entrada, instantâneos de preço, linhas, documento demonstrativo, totais e resumos, primitivas puras (*half-up*, maior resto, devolução acumulada do montante final), portas de política e a implementação demonstrativa `ARIT-DEMO-1` com a variante A, num módulo claramente marcado como demonstrativo;
- `@kil-business/retail-supermarket`: regras específicas do supermercado, como a fusão de linhas `UN` iguais, a proibição de fundir artigos de peso variável e a declaração das unidades de entrada aceites pelos produtos do supermercado; futuras regras de balança e etiqueta (SM-2);
- `@kil-business/shared-types`: permanece dono de `TenantId`, `CompanyId`, `BranchId`, `TenantContext` e dos contratos transversais de identidade e isolamento. Não recebe tipos comerciais;
- `@kil-business/fiscal`: **sem implementação nem alteração nesta etapa**. Só na fase fiscal (SM-F), com fonte, versão e vigência aprovadas, poderá fornecer concretizações da porta de decomposição definida em `commerce`.

**Delimitação proposta da D-019 (sem a reescrever).** A D-019 continua em vigor e o seu texto não é alterado. Diz que «contratos de domínio e interfaces de repositório multiempresa ficam em `packages/shared-types`». Dinheiro, linha e documento comerciais também são contratos de domínio. Colocá-los em `commerce` **restringe, portanto, o âmbito da D-019** e não é uma mera leitura do seu texto.

Esta proposta delimita a D-019 a identidade, tenant, autorização e interfaces de repositório multiempresa. Os contratos de cálculo comercial puro, sem persistência, repositório nem autorização, ficam em `commerce`. Enquanto o responsável não a ratificar, a delimitação **não tem efeito normativo** e a D-019 continua a aplicar-se com o texto actual. A ratificação exige uma nova entrada em `docs/decisions.md` que:

- cite expressamente a **D-010** e a **D-019**;
- quanto à D-010, declare que a representação em inteiros escalados `bigint` (§3.2, DP-SM0-05) é a concretização proposta da «representação decimal segura», sem alterar nem substituir a D-010;
- quanto à D-019, declare expressamente a restrição do seu âmbito descrita acima;
- preserve as duas entradas históricas, sem reescrever nenhuma.

As futuras interfaces de repositório comerciais (SM-4) **não** são decididas aqui. Podem ficar em `shared-types`, conforme a D-019, ou noutro pacote por nova decisão que a referencie; essa escolha fica para a SM-4.

**Reutilização pelos quatro sectores (D-018).** Um futuro pacote de Farmácia, Combustíveis ou Restauração depende só de `commerce` e `shared-types` e pode usar `ARIT-DEMO-1` sem depender de `retail-supermarket`. As regras sectoriais ficam em cada pacote sectorial; nenhum pacote sectorial depende de outro.

### 3.2 DP-SM0-05 — Representação monetária

| Alternativa | Avaliação | Recomendação |
| --- | --- | --- |
| Inteiros de cêntimos para montantes finais; escalas próprias para preço, quantidade e taxa; `bigint` em todo o cálculo | Exacta, sem dependência, compatível com `INTEGER` SQLite e com as escalas da SM-0 | **Escolher** |
| Texto decimal como representação interna e biblioteca decimal | Exacta, mas introduz dependência antes de necessidade demonstrada e torna limites menos evidentes | Não escolher na SM-1 |
| Escala 4 única para todos os valores | Confunde montante final, preço e quantidade; permite estados inválidos e obriga a arredondamentos implícitos | Rejeitar |

As funções de domínio não aceitam nem devolvem `number` para dinheiro, preço, quantidade, percentagem, taxa ou resultados intermédios. As fronteiras recebem texto decimal canónico ou `bigint` validado por uma fábrica. Qualquer conversão para `number`, incluindo para JSON fiscal, fica fora do núcleo e exige um adaptador futuro com política confirmada.

### 3.3 DP-SM0-06 — Parte demonstrativa

Recomenda-se adoptar `ARIT-DEMO-1`, versão `1`, como uma concretização injectada do contrato `CommercialArithmeticPolicy`, fornecida por `commerce`. A referência completa é `{ id: "ARIT-DEMO-1", version: 1 }`; a referência da decomposição demonstrativa é `{ id: "TAX-DEMO-A", version: 1 }` (nome proposto). Ambas são fixadas em cada linha e no documento demonstrativo.

- *Half-up* aplica-se apenas nos passos que a política demonstrativa identifica.
- O imposto da variante A usa arredondamento por excesso porque é a única regra encontrada em fonte oficial pela SM-0; isso não transforma a combinação demonstrativa em regra fiscal.
- Rateios usam as maiores partes fraccionárias das quotas exactas. Em empate, vence a menor `originalPosition`: um inteiro seguro não negativo, único no documento ou no rateio, fixado quando a linha, pagador ou parte entra no cálculo. Ordenar uma lista para apresentação não muda o resultado.
- **Devolução (decisão do responsável na SM-1-D-R1):** a SM-1 define apenas a primitiva de devolução acumulada do **montante final**. A reconciliação simultânea de montante, base e imposto de uma devolução pertence à SM-3, com especificação, testes e decisão próprias. O fluxo operacional de devolução continua fora da SM-1.
- A política fiscal efectiva será outro objecto, com outro identificador e versão, criado apenas depois da PI-07 e das decisões da SM-F.

### 3.4 DP-SM0-08 — Preços e IVA

| Tema | Escolha demonstrativa recomendada | Limite |
| --- | --- | --- |
| Preço público | IVA incluído | Ilustrativo; não afirma conformidade AGT |
| Momento de captura | Preço, unidade do preço e versão da lista fixados quando a linha é registada | Alterações posteriores não recalculam a linha |
| Políticas | Referências da política aritmética e da decomposição fixadas na linha e no documento | Um documento não mistura versões (`mixed-policy-version`) |
| Extracção | Variante A: imposto por excesso; base por subtracção | Só `ARIT-DEMO-1` / `TAX-DEMO-A` |
| Resumo por taxa | Soma das bases e impostos das linhas com a mesma chave de taxa | Nunca recalcular no total do documento |

As variantes B e C continuam alternativas documentadas. A PI-07 continua aberta. A SM-1 não cria códigos, taxas, isenções, calendários de vigência nem validações AGT reais. A taxa de 14 % dos vectores é um dado de teste com classificação `DEMONSTRATION`, não uma tabela fiscal.

### 3.5 DP-SM0-09 — Unidades

O catálogo inicial contém quatro códigos fechados, em dois tipos distintos:

| Unidade | Tipo | Escala (derivada da unidade) | Conversão |
| --- | --- | --- | --- |
| `UN` | `CommercialUnit` e entrada | 0; inteiro positivo | nenhuma |
| `KG` | `CommercialUnit` e entrada | 3; milésimos de quilograma | recebe `G` |
| `L` | `CommercialUnit` e entrada | 3; milésimos de litro | nenhuma |
| `G` | só `InputUnit` (etiqueta ou balança) | 0; gramas inteiras | `G → KG` exacta |

`G` não é unidade comercial no primeiro recorte e o tipo `CommercialUnit` não o contém: uma linha, um preço e um resultado só usam `UN`, `KG` ou `L`. Um produto vendido a peso declara, num `ProductUnitSpec`, a unidade comercial `KG` e pode aceitar a entrada `G`. A conversão é exacta e não muda o inteiro bruto: um grama é um milésimo de quilograma, que é a unidade bruta da escala 3 de `KG`, por isso `755 G` torna-se `0.755 KG` com o mesmo valor bruto `755n`. Não se converte massa em volume, unidade em massa, nem embalagem em unidade. Uma entrada com mais casas decimais do que a escala da unidade é recusada, nunca arredondada.

**Embalagens.** A DP-SM0-09 original recomenda também conversões de embalagem por factor inteiro positivo. Esta proposta **não as elimina do produto planeado**: ficam fora da primeira implementação (SM-1) e voltam com a gestão avançada de embalagens da D2 (SM-0 §18), com decisão e vectores próprios. É uma divergência deliberada face ao texto original da DP-SM0-09, registada para o responsável ratificar.

## 4. Contratos e interfaces propostos

As assinaturas seguintes definem a superfície pública esperada; não são implementação nesta tarefa. Os nomes finais podem receber ajustes editoriais na futura SM-1, mas não podem enfraquecer os invariantes.

### 4.1 Tipos exactos opacos

Os valores exactos são classes com campos privados ECMAScript (`#`). O construtor privado do TypeScript é só uma restrição do compilador: em JavaScript, `new Money(-1n)` ou uma subclasse criariam uma instância com os campos privados, que passaria a verificação de marca sem ter sido validada (SM1DR1M-01). Por isso, cada tipo exacto aplica **em conjunto** as oito regras seguintes; nenhuma basta sozinha:

1. **Construtor privado no TypeScript**, para recusar na compilação literais, `new` directo e subclasses.
2. **Símbolo interno de criação**, criado com `Symbol()` (nunca `Symbol.for()`) no módulo do tipo e **nunca exportado**, nem como propriedade da classe ou do protótipo.
3. **Construtor que recusa** com `invalid-instance` qualquer chamada cujo primeiro argumento não seja esse símbolo.
4. **Fábricas que validam tudo antes de criar** (tipo `bigint`, gramática, escala, intervalo, unidade, moeda); o construtor só copia valores já validados.
5. **Verificação `new.target === <Classe>`** no construtor, que recusa com `invalid-instance` subclasses e `Reflect.construct` com outro `newTarget`. É **defesa adicional**: enquanto o símbolo da regra 2 for secreto, nenhum código externo chega a esta verificação, porque a regra 3 recusa antes; a sua remoção isolada é uma mutação equivalente para testes externos (§11, critério 8). Mantém-se para o caso de o símbolo vir a ser exposto por erro.
6. **Fábricas que constroem explicitamente a classe original** (`new Money(CREATE, …)`), nunca `new this`; uma fábrica herdada por uma subclasse devolve a classe original.
7. **Verificação de marca privada** (`#campo in valor`, numa função privada do módulo; ver a protecção da classe, abaixo) em todas as operações públicas que recebem valores exactos: recusa literais, `Object.create(Classe.prototype)` e clones estruturados com `invalid-instance`.
8. **Instâncias imutáveis:** `Object.freeze(this)` no fim do construtor, só acessores de leitura e nenhum mutador. Um objecto congelado também não pode mudar de protótipo.

Forma de referência (ilustrativa; não é código de produção):

```ts
const CREATE: unique symbol = Symbol('commerce.money.create'); // não exportado
let isMoney: (value: unknown) => value is Money;               // privada do módulo; não exportada

export class Money {
  readonly #currency: CurrencyCode;
  readonly #minorUnits: bigint;

  private constructor(token: typeof CREATE, currency: CurrencyCode, minorUnits: bigint) {
    if (token !== CREATE || new.target !== Money) throw new CommerceDomainError('invalid-instance');
    this.#currency = currency;
    this.#minorUnits = minorUnits;
    Object.freeze(this);
  }

  static {
    isMoney = (value: unknown): value is Money =>
      typeof value === 'object' && value !== null && #minorUnits in value;
  }

  static fromMinorUnits(minorUnits: bigint, currency: CurrencyCode): Money {
    // valida tipo, moeda, sinal e INT64_MAX antes de criar
    return new Money(CREATE, currency, minorUnits);
  }
}
Object.freeze(Money.prototype);
Object.freeze(Money);
```

Esta forma foi provada fora do repositório na SM-1-D-R2 (§5 desse registo): compilada com TypeScript 5.9.3 e executada como JavaScript em Node `v24.22.3`, recusou os nove ataques, incluindo a construção directa e as subclasses, e uma mutação sem a verificação do símbolo voltou a aceitar `new Money(-1n)`. O bloco `static` e o congelamento da classe foram acrescentados na SM-1-D-R2-E e provados da mesma forma (SM-1-D-R2 §11).

**Protecção da classe e do protótipo (requisito da futura implementação; SM1DR2M-03).** As oito regras protegem as instâncias, mas não a classe: sem mais nada, `Money.fromMinorUnits = () => forjado` ou a redefinição de um acessor no protótipo seriam aceites e enganariam todos os consumidores. Cada tipo exacto cumpre também:

- **`Object.freeze(Classe.prototype)` e `Object.freeze(Classe)`**, executados no módulo logo a seguir à declaração e antes de qualquer exportação ser usada. Atribuir ou acrescentar membros estáticos, redefinir acessores do protótipo ou mudar o protótipo do protótipo lança `TypeError` (os módulos ECMAScript estão em modo estrito);
- **verificação de marca numa função privada do módulo**, atribuída num bloco `static` da classe (único local, além dos membros da classe, que vê o nome `#campo`) a uma variável do módulo que não é exportada. Nunca é um método estático público, uma propriedade do protótipo nem um membro substituível. Outro módulo de `commerce` que precise dela importa-a de um módulo interno que não consta das exportações públicas do pacote: a ligação importada é só de leitura para quem a importa;
- **testes negativos de adulteração** (I-09): as tentativas sobre a classe e o protótipo lançam `TypeError`, e a seguir as operações continuam a recusar objectos forjados e a aceitar instâncias legítimas.

Outras regras:

- em TypeScript, uma classe com campos privados é nominal: um objecto literal como `{ currency: 'AOA', minorUnits: -1n }` não é atribuível a `Money`, e `InputQuantity` não é atribuível a `CommercialQuantity`;
- nenhuma fábrica, acessor ou operação monetária usa `number`. As únicas excepções são `originalPosition` e `PolicyReference.version`, que não são monetárias e são validadas como inteiros seguros;
- acessores que devolvem listas, como `ProductUnitSpec.inputUnits`, devolvem listas congeladas.

As estruturas compostas (entradas de linha e de documento, `PriceSnapshot`, `Promotion`, descontos, `DemonstrationTax`) são interfaces `readonly` cujos campos são tipos opacos, e pertencem ao chamador. A operação de documento:

- **começa por copiá-las** campo a campo para estruturas novas, lendo cada campo uma única vez;
- **valida e calcula só sobre a cópia** (§4.5, etapa 0);
- **congela a cópia em profundidade**;
- guarda nos resultados apenas essas cópias e os valores opacos, que são imutáveis e podem ser partilhados.

Nunca congela nem retém os objectos do chamador. Uma alteração posterior a esses objectos não modifica uma linha nem um documento já calculados (P-01). A cópia prévia também impede que um *getter* devolva valores diferentes à validação e ao cálculo.

```ts
type CurrencyCode = 'AOA';
type CommercialUnit = 'UN' | 'KG' | 'L';
type InputUnit = CommercialUnit | 'G';

// A escala decorre da unidade; não é um campo independente.
const UNIT_SCALE: Readonly<Record<InputUnit, 0 | 3>> = { UN: 0, KG: 3, L: 3, G: 0 };

// Em todas as classes abaixo, `private constructor()` resume as regras 1 a 8:
// símbolo de criação não exportado, new.target, fábricas com a classe original,
// marca privada e Object.freeze; cada classe e o seu protótipo são congelados e a
// verificação de marca é privada do módulo (protecção da classe, acima).

declare class Money {
  private constructor();
  static fromMinorUnits(minorUnits: bigint, currency: CurrencyCode): Money; // escala 2; 0..INT64_MAX
  static parse(text: string, currency: CurrencyCode): Money;
  static fromDto(dto: MoneyDto): Money;
  get currency(): CurrencyCode;
  get minorUnits(): bigint;
  toCanonicalString(): string; // "350.00"
  toDto(): MoneyDto;
}

declare class UnitPrice {
  private constructor();
  static fromScaled(scaledAmount: bigint, currency: CurrencyCode, perUnit: CommercialUnit): UnitPrice; // escala 4
  static parse(text: string, currency: CurrencyCode, perUnit: CommercialUnit): UnitPrice;
  static fromDto(dto: UnitPriceDto): UnitPrice;
  get currency(): CurrencyCode;
  get perUnit(): CommercialUnit; // preço por UN, por KG ou por L; nunca por G
  get scaledAmount(): bigint;
  toCanonicalString(): string; // "1299.9900"
  toDto(): UnitPriceDto;
}

declare class CommercialQuantity {
  private constructor();
  static fromScaled(scaledAmount: bigint, unit: CommercialUnit): CommercialQuantity; // 1..INT64_MAX
  static parse(text: string, unit: CommercialUnit): CommercialQuantity;
  static fromDto(dto: CommercialQuantityDto): CommercialQuantity;
  get unit(): CommercialUnit;
  get scale(): 0 | 3; // sempre UNIT_SCALE[unit]
  get scaledAmount(): bigint;
  toCanonicalString(): string; // "3", "0.755", "1.250"
  toDto(): CommercialQuantityDto;
}

declare class InputQuantity {
  private constructor();
  static fromScaled(scaledAmount: bigint, unit: InputUnit): InputQuantity; // 1..INT64_MAX
  static parse(text: string, unit: InputUnit): InputQuantity;
  static fromDto(dto: InputQuantityDto): InputQuantity;
  get unit(): InputUnit;
  get scale(): 0 | 3;
  get scaledAmount(): bigint;
  toCanonicalString(): string; // "755", "0.755"
  toDto(): InputQuantityDto;
}

declare class DiscountPercentage {
  private constructor();
  static parse(text: string): DiscountPercentage; // escala 4; funcional 0..100.0000 (§4.2)
  static fromDto(dto: PercentageDto): DiscountPercentage;
  get scaledPercent(): bigint;                     // 0..1 000 000
  toCanonicalString(): string;                     // "5.0000"
  toDto(): PercentageDto;
}

declare class TaxRate {
  private constructor();
  static parse(text: string): TaxRate; // escala 4; estrutural 0..INT64_MAX; sem limite funcional no núcleo
  static fromDto(dto: PercentageDto): TaxRate;
  get scaledPercent(): bigint;
  toCanonicalString(): string;         // "14.0000"
  toDto(): PercentageDto;
}

declare class ProductUnitSpec {
  private constructor();
  static create(commercialUnit: CommercialUnit, inputUnits: readonly InputUnit[]): ProductUnitSpec;
  get commercialUnit(): CommercialUnit;
  get inputUnits(): readonly InputUnit[];
}

function toCommercialQuantity(input: InputQuantity, spec: ProductUnitSpec): CommercialQuantity;
```

Regras de unidades:

- um código de unidade fora do catálogo (por exemplo `'KGS'`, recebido a partir de JavaScript) é recusado com `unit-not-allowed` em qualquer fábrica ou operação;
- `ProductUnitSpec.create` exige pelo menos uma unidade de entrada, sem repetições; lista vazia ou com repetições → `unit-not-allowed`. Cada unidade de entrada é igual à unidade comercial ou forma o par `G → KG`; qualquer outro par (`G → L`, `UN → KG`, `L → KG`…) é recusado com `ambiguous-conversion`;
- `toCommercialQuantity` recusa com `unit-not-allowed` uma entrada cuja unidade o produto não declara. Na mesma unidade é a identidade; de `G` para `KG` mantém o inteiro bruto;
- não existe operação que multiplique um preço por uma `InputQuantity`. `755 G` só chega ao cálculo depois de convertido em `0.755 KG`, e o preço tem de declarar `perUnit: 'KG'` (§4.5, etapa 0, `unit-mismatch`).

### 4.2 Gramática, limites e serialização

Gramática única de entrada para todos os tipos exactos, só com caracteres ASCII, sendo `s` a escala do tipo ou da unidade:

```text
decimal  = inteiro [ "." fraccao ]
inteiro  = "0" / ( "1".."9" *( "0".."9" ) )
fraccao  = 1*s ( "0".."9" )        ; s = 0 proíbe a parte decimal
```

Validação, por esta ordem; a primeira falha determina a razão:

0. **tipo:** `parse` recebe **exclusivamente** um primitivo `string`, verificado com `typeof` antes de qualquer outra operação. `number`, `bigint`, `null`, `undefined`, objectos (incluindo `new String('5')`) e objectos com `toString`, `valueOf` ou `Symbol.toPrimitive` próprios → `invalid-instance`, **antes** da expressão regular, de qualquer conversão implícita e de `BigInt`;
1. comprimento acima de 64 caracteres → `invalid-decimal`, antes de qualquer outra análise;
2. forma geral `^(0|[1-9][0-9]*)(\.[0-9]+)?$` falhada → `invalid-decimal`;
3. mais casas decimais do que `s` → `scale-exceeded`;
4. **limite estrutural:** valor bruto (parte inteira × 10^s + parte decimal completada com zeros) com mais de 19 algarismos ou acima de `INT64_MAX` → `out-of-range`, sem construir um `bigint` sem limite. É o mesmo para todos os tipos exactos;
5. **limite funcional do tipo**, só depois do estrutural: quantidade zero → `zero-quantity`; percentagem de desconto acima de `100.0000` (bruto acima de 1 000 000) → `invalid-percentage`.

O passo 0 fecha um ataque concreto: com a expressão regular primeiro, um objecto cujo `toString` devolve `'5'` na primeira leitura e 21 algarismos na segunda passaria a gramática e chegaria a `BigInt` com um valor que nunca foi validado. **Nenhuma fábrica, operação ou mensagem de erro aplica conversões implícitas** (`String()`, *template literals*, concatenação, comparação não estrita, `toString`, `valueOf`, `Symbol.toPrimitive`) a um valor recebido. Os argumentos de moeda e de unidade comparam-se com `===` contra os códigos do catálogo, sem conversão: outro valor dá `currency-mismatch` ou `unit-not-allowed`.

Assim, `out-of-range` significa sempre «não representável em 64 bits» e as razões do passo 5 significam «representável, mas fora do domínio do tipo». `TaxRate` não tem limite funcional no núcleo: `TAX-DEMO-A` aceita qualquer taxa estruturalmente válida, e uma política futura que restrinja taxas define a sua razão com a sua decisão. Uma percentagem negativa não tem forma válida, porque a gramática não admite sinal; é recusada com `invalid-decimal`.

| Entrada | Escala | Resultado |
| --- | --- | --- |
| `0`, `0.0`, `1.50` | 2 | aceites; canónicos `0.00`, `0.00`, `1.50` |
| `5.`, `.5`, `-0`, `+1`, `1e3`, `1,5`, `00.5`, `01`, `" 1"`, algarismo não ASCII, vazio | 2 | `invalid-decimal` |
| `1.005` | 2 | `scale-exceeded` |
| `3.0` ou `3.001` em `UN`; `755.1` em `G`; `0.7550` em `KG` | 0 / 0 / 3 | `scale-exceeded` |
| `92233720368547758.07` | 2 | aceite (`INT64_MAX` cêntimos) |
| `92233720368547758.08`; 21 algarismos | 2 | `out-of-range` |
| `DiscountPercentage`: `0`, `100`, `100.0000` | 4 | aceites; canónicos `0.0000`, `100.0000`, `100.0000` |
| `DiscountPercentage`: `100.0001`; `922337203685477.5807` | 4 | `invalid-percentage` (representáveis, acima de 100 %) |
| `DiscountPercentage`: `922337203685477.5808`; 30 algarismos | 4 | `out-of-range` |
| `DiscountPercentage`: `-5`, `-0.0001`, `5,0`, `abc`, vazio | 4 | `invalid-decimal` |
| `DiscountPercentage`: `100.00001` | 4 | `scale-exceeded` |

As fábricas a partir de `bigint` aplicam os mesmos limites:

- argumento que não seja `bigint` (por exemplo um `number` vindo de JavaScript) → `invalid-instance`;
- valor negativo → `negative-amount`;
- acima de `INT64_MAX` → `out-of-range`;
- quantidade zero → `zero-quantity`;
- código de moeda diferente de `AOA` → `currency-mismatch`.

Serialização canónica: emite sempre a escala completa e nunca usa formatação localizada. Exemplos: `350.00`, `1299.9900`, `0.755`, `1.250`, `3`, `755`, `5.0000`, `14.0000`. `serialize(parse(texto))` dá o canónico e `parse(serialize(valor))` preserva o inteiro bruto.

Como `JSON.stringify` não serializa `bigint`, os DTO usam as cadeias canónicas, nunca números JSON. Cada DTO tem um par `toDto`/`fromDto` na sua classe:

- `toDto` emite o texto canónico;
- `fromDto` é uma fábrica que passa pela mesma gramática, pelos mesmos limites e pelas mesmas razões que `parse`, e devolve a classe opaca original;
- `PercentageDto` serve `DiscountPercentage` e `TaxRate`, cada uma com o seu limite funcional.

`fromDto` valida o DTO por esta ordem, antes de qualquer criação:

1. o DTO tem de ser um objecto não nulo: `null`, `undefined`, primitivos (incluindo uma cadeia como `'350.00'`) e listas → `invalid-instance`;
2. lê cada campo previsto **uma única vez** para uma cópia local (como na §4.1); campos adicionais não são lidos;
3. campo previsto ausente, ou cujo valor não seja um primitivo `string`, → `invalid-instance`, sem conversão implícita;
4. `currency` diferente de `'AOA'` → `currency-mismatch`; `unit` ou `perUnit` fora do catálogo do tipo → `unit-not-allowed`;
5. `amount` ou `percent` seguem os passos 1 a 5 de `parse`.

```ts
interface MoneyDto { readonly currency: 'AOA'; readonly amount: string }
interface UnitPriceDto { readonly currency: 'AOA'; readonly perUnit: CommercialUnit; readonly amount: string }
interface CommercialQuantityDto { readonly unit: CommercialUnit; readonly amount: string }
interface InputQuantityDto { readonly unit: InputUnit; readonly amount: string }
interface PercentageDto { readonly percent: string }
```

A formatação localizada para a interface não pertence ao núcleo e nunca é usada para reentrada automática.

### 4.3 Preço, promoção, descontos e linha

```ts
interface PolicyReference {
  readonly id: string;      // ^[A-Z0-9][A-Z0-9-]{0,63}$
  readonly version: number; // inteiro seguro >= 1
}

interface PriceSnapshot {
  readonly tenantId: TenantId;
  readonly priceListId: string;
  readonly priceVersion: string; // obrigatório e não vazio
  readonly unitPrice: UnitPrice; // identifica perUnit
}

type Promotion =
  | { readonly kind: 'NONE' }
  | { readonly kind: 'PERCENT'; readonly promotionId: string; readonly percent: DiscountPercentage }
  | { readonly kind: 'PROMOTIONAL_PRICE'; readonly promotionId: string; readonly unitPrice: UnitPrice };

type LineDiscount =
  | { readonly kind: 'NONE' }
  | { readonly kind: 'PERCENT'; readonly percent: DiscountPercentage }
  | { readonly kind: 'AMOUNT'; readonly amount: Money };

type DocumentDiscount =
  | { readonly kind: 'NONE' }
  | { readonly kind: 'AMOUNT'; readonly amount: Money };

interface DemonstrationTax {
  readonly classification: 'DEMONSTRATION'; // único membro na SM-1
  readonly rate: TaxRate;
}

interface CommercialLineInput {
  readonly tenantId: TenantId;
  readonly originalPosition: number; // inteiro seguro >= 0, único no documento
  readonly productId: string;
  readonly unitSpec: ProductUnitSpec;
  readonly quantity: CommercialQuantity; // nunca G
  readonly price: PriceSnapshot;
  readonly promotion: Promotion;
  readonly lineDiscount: LineDiscount;
  readonly tax: DemonstrationTax;
  readonly arithmeticPolicy: PolicyReference;   // fixada ao registar a linha
  readonly taxBreakdownPolicy: PolicyReference; // fixada ao registar a linha
}

interface CommercialLineResult {
  readonly input: CommercialLineInput;          // cópia própria, congelada em profundidade (§4.1)
  readonly gross: Money;                        // passo 1
  readonly promotionDiscount: Money;            // passo 2
  readonly lineDiscount: Money;                 // passo 3
  readonly amountBeforeDocumentDiscount: Money; // resultado do passo 3 e peso do passo 4
  readonly documentDiscount: Money;             // parcela do passo 4
  readonly finalAmount: Money;
  readonly baseAmount: Money;                   // passo 5
  readonly taxAmount: Money;                    // passo 5
  readonly arithmeticPolicy: PolicyReference;
  readonly taxBreakdownPolicy: PolicyReference;
}
```

Não se acumulam preço promocional e promoção percentual: o tipo só admite uma promoção por linha. Na primeira implementação, o desconto de documento só é aceite **por valor**, como em F-17. O desconto de documento percentual exigido pela SM-RQ-PRD-11 («descontos de linha e globais entre 0 % e 100 %», **Aprovado**, D1) fica registado como pendência **SM1-PEND-01**, para especificação e decisão próprias. A SM-0 não define a regra que converte a percentagem em valor nem o seu arredondamento.

- O requisito **não é desclassificado** e mantém o estatuto Aprovado.
- A funcionalidade não é eliminada: será uma extensão aditiva de `DocumentDiscount` (por exemplo `{ kind: 'PERCENT' }`), com a sua regra, vectores e versão de política.
- Até essa decisão, nenhuma camada converte uma percentagem global em valor por conta própria.
- A D1 não fica completa quanto à SM-RQ-PRD-11 enquanto a SM1-PEND-01 estiver aberta.

O literal `'DEMONSTRATION'` é deliberadamente o único membro de `classification`. Uma política fiscal futura acrescenta classificações próprias por alteração aditiva do contrato, só depois da DP-SM0-07 e da PI-07; até lá, o tipo impede apresentar a demonstração como classificação fiscal.

O `tenantId` é obrigatório nos dados empresariais. A futura composição obtém-no do contexto autenticado e não o aceita como autoridade por vir do cliente. A interface pura recebe um identificador já validado para manter os resultados segregáveis e verificar que um documento não mistura tenants. Persistência e autorização não pertencem à SM-1.

**Identificadores e contexto de tenant: autoridade dos contratos existentes.** `commerce` não define formatos próprios para identificadores; usa as funções públicas de `@kil-business/shared-types`:

- **contexto de tenant:** um contexto ausente ou inválido é recusado **antes** de chamar `commerce`, pela futura composição, com `assertTenantContext`/`createTenantContext` e `TenantContextError` (`missing` ou `invalid`), sem novos códigos. O núcleo puro não recebe nem interpreta `TenantContext`;
- **`tenantId` do documento, de cada linha e de cada `PriceSnapshot`:** como `TenantId` é uma marca só de compilação, a etapa 0 volta a validá-lo com `parseTenantId` (UUID canónico, normalizado em minúsculas). A cópia guarda o valor devolvido, e `tenant-mismatch` compara esses valores normalizados;
- **`productId`, `priceListId` e `promotionId`:** validados com `parseRequiredText` (texto, não vazio depois de `trim`, até `MAX_TEXT_LENGTH` = 255 caracteres); a cópia guarda o valor devolvido. O formato definitivo dos identificadores de catálogo pertence à fase que criar o catálogo, com decisão própria;
- **falha:** a `DomainValidationError` dessas funções é traduzida em `CommerceDomainError` com a razão já existente **`invalid-reference`** e o `field` correspondente (`tenantId`, `productId`, `priceListId` ou `promotionId`), sem reproduzir o valor nem a mensagem original. Não se cria nenhum código novo;
- `priceVersion` ausente, vazio ou que não seja `string` continua a dar `price-version-missing`, a única ausência com razão própria; qualquer outro campo obrigatório ausente, incluindo os identificadores acima, dá `invalid-instance` (§4.5, etapa 0, passo 1). Um identificador presente mas recusado pelas funções acima dá `invalid-reference` (passo 2).

### 4.4 Documento demonstrativo e portas de política

```ts
interface CommercialDocumentInput {
  readonly tenantId: TenantId;
  readonly currency: CurrencyCode;
  readonly lines: readonly CommercialLineInput[]; // pelo menos uma
  readonly documentDiscount: DocumentDiscount;
}

interface TaxSummaryEntry {
  readonly classification: 'DEMONSTRATION';
  readonly rate: TaxRate;
  readonly taxBreakdownPolicy: PolicyReference;
  readonly baseAmount: Money;
  readonly taxAmount: Money;
  readonly finalAmount: Money;
}

interface CommercialDocumentResult {
  readonly tenantId: TenantId;
  readonly currency: CurrencyCode;
  readonly arithmeticPolicy: PolicyReference;
  readonly taxBreakdownPolicy: PolicyReference;
  readonly lines: readonly CommercialLineResult[]; // pela ordem de entrada
  readonly documentDiscount: Money;
  readonly totalAmount: Money;
  readonly baseAmount: Money;
  readonly taxAmount: Money;
  readonly taxSummary: readonly TaxSummaryEntry[]; // por taxa crescente
}

interface TaxBreakdown {
  readonly baseAmount: Money;
  readonly taxAmount: Money;
}

interface TaxBreakdownPolicy {
  readonly reference: PolicyReference;
  splitIncludedTax(finalAmount: Money, tax: DemonstrationTax): TaxBreakdown;
}

interface AllocationPart {
  readonly originalPosition: number; // inteiro seguro >= 0, único no rateio
  readonly weight: bigint;           // só bigint; 0..INT64_MAX
}

interface AllocatedPart extends AllocationPart {
  readonly amount: Money;
}

interface AccumulatedFinalReturnInput {
  readonly originalFinalAmount: Money;            // L
  readonly originalQuantity: CommercialQuantity;  // n, valor bruto
  readonly alreadyReturnedScaled: bigint;         // K, valor bruto na mesma unidade, >= 0
  readonly alreadyReturnedFinalAmount: Money;     // R
  readonly requestedQuantity: CommercialQuantity; // k, mesma unidade
}

interface CommercialArithmeticPolicy {
  readonly reference: PolicyReference;
  readonly taxBreakdown: TaxBreakdownPolicy;
  calculateDocument(input: CommercialDocumentInput): CommercialDocumentResult;            // passos 1 a 6
  allocate(amount: Money, parts: readonly AllocationPart[]): readonly AllocatedPart[];    // passos 4 e 7
  calculateAccumulatedFinalReturn(input: AccumulatedFinalReturnInput): Money;             // só montante final
}
```

`commerce` exporta também as primitivas puras que `ARIT-DEMO-1` compõe e que outras políticas podem reutilizar: `roundHalfUp(numerador, denominador)`, `allocateLargestRemainder(montante, partes)` e `accumulatedFinalReturn(entrada)`. As primitivas não recebem nem devolvem dados empresariais e por isso não têm `tenantId`; quem as chama com dados de um tenant é responsável pelo escopo.

Regras de `allocate`, por esta ordem, sobre uma cópia das partes lida uma vez:

- `amount` que não seja `Money` legítimo, `parts` que não seja lista, ou parte que não seja objecto com os dois campos → `invalid-instance`;
- partes vazias → `empty-allocation`;
- posição que não seja inteiro seguro não negativo → `invalid-position`;
- peso que não seja primitivo `bigint` (por exemplo `1`, `'1'` ou `null`) → `invalid-instance`, sem conversão; peso negativo → `negative-weight`; peso acima de `INT64_MAX` → `out-of-range`;
- posição repetida → `duplicate-position`;
- montante zero → todas as parcelas a zero, mesmo com pesos todos a zero;
- montante positivo com soma dos pesos zero → `zero-total-weight`;
- o resultado segue a ordem de entrada e os valores não dependem dessa ordem.

`calculateAccumulatedFinalReturn` devolve `halfUp(L × (K + k) / n) − R` e valida antes:

- unidade de `requestedQuantity` diferente da original → `unit-mismatch`;
- `K` que não seja `bigint` → `invalid-instance`; `K < 0` ou `K > INT64_MAX` → `out-of-range` (entrada inválida, não excesso);
- `K + k > n` → `return-quantity-exceeded`;
- `R ≠ halfUp(L × K / n)` → `return-amount-inconsistent`. Como o acumulado é determinístico, um valor já devolvido que não corresponda à fórmula é recusado em vez de propagado.

Não devolve base nem imposto (§7.4).

### 4.5 Cálculo do documento em etapas

`calculateDocument` executa os passos 1 a 6 da §7.1 por etapas. O rateio do desconto de documento acontece **antes** do resultado tributário de qualquer linha.

**Etapa 0 — cópia e validação.** A operação começa por copiar a entrada para estruturas próprias, lendo cada campo uma vez (§4.1). Valida a cópia por completo antes de calcular, por esta ordem; a primeira violação determina a razão:

1. instâncias e forma: todos os valores exactos vêm das fábricas; um `kind` desconhecido em `Promotion`, `LineDiscount` ou `DocumentDiscount` (por exemplo `{ kind: 'FOO' }` vindo de JavaScript), ou um campo obrigatório ausente (salvo `priceVersion`, passo 7), também dá `invalid-instance`. O documento tem pelo menos uma linha (`empty-document`);
2. referências e identificadores: cada `PolicyReference` é válida; cada `tenantId` é aceite por `parseTenantId`; `productId`, `priceListId` e `promotionId` são aceites por `parseRequiredText` (§4.3); qualquer falha → `invalid-reference`, com o `field` respectivo. Todas as linhas têm a mesma referência aritmética e a mesma referência de decomposição (`mixed-policy-version`); essa referência comum é igual à da política injectada e à da sua porta de decomposição, e a classificação da taxa é aceite pela política (`policy-mismatch`);
3. tenant: o `tenantId` normalizado de cada linha e de cada `PriceSnapshot` é igual ao do documento (`tenant-mismatch`);
4. moeda: preços, preços promocionais e descontos em valor estão na moeda do documento (`currency-mismatch`);
5. posições: inteiros seguros não negativos (`invalid-position`) e distintos (`duplicate-position`);
6. unidades: `quantity.unit`, `unitSpec.commercialUnit` e `price.unitPrice.perUnit` coincidem, tal como `promotion.unitPrice.perUnit` quando há preço promocional (`unit-mismatch`);
7. preço: `priceVersion` presente (`price-version-missing`).

**Etapa 1 — passos 1 a 3, por linha:**

- **passo 1:** o preço efectivo é o promocional, se existir, ou o da lista. `gross = halfUp(preço × quantidade / 10^(2 + escala))`, com produto exacto de escala `4 + escala`;
- **passo 2:** a promoção percentual dá `halfUp(gross × p / 1 000 000)`. O preço promocional já está reflectido no passo 1 e não gera desconto implícito;
- **passo 3:** o desconto percentual incide no resultado do passo 2 e arredonda *half-up*. O desconto em valor não pode exceder esse resultado (`discount-exceeds-total`). `amountBeforeDocumentDiscount` é o que fica.

**Etapa 2 — passo 4, no documento:** `S = Σ amountBeforeDocumentDiscount`. Um desconto de documento acima de `S` é recusado (`discount-exceeds-total`). Desconto zero dá parcelas zero sem chamar `allocate`. Caso contrário, `allocate(desconto, pesos = amountBeforeDocumentDiscount, posições = originalPosition)`.

**Etapa 3 — passo 5, por linha:** `finalAmount = amountBeforeDocumentDiscount − parcela`; base e imposto vêm de `taxBreakdown.splitIncludedTax`. A operação confirma que a porta devolveu dois `Money` legítimos (marca) com `base + imposto = finalAmount`; caso contrário recusa com `tax-breakdown-inconsistent`, porque uma política injectada defeituosa não pode produzir um documento. A não negatividade já é garantida por `Money`.

**Etapa 4 — passo 6:** totais e resumo por taxa são somas das linhas (§8); cada soma tem de caber em `Money` (`arithmetic-overflow`).

Um erro em qualquer etapa termina a operação sem resultado parcial. O resultado devolvido é congelado em profundidade e contém só cópias próprias e valores opacos.

Os passos 7 e 8 não fazem parte de `calculateDocument`. O passo 7 é o primitivo `allocate` sobre um montante já fechado; o passo 8 pertence à SM-3.

### 4.6 Erros de domínio

Propõe-se uma classe `CommerceDomainError` com `reason` fechado e `field` opcional. As mensagens nunca reproduzem o valor recebido. Razões:

- **formato e limites:** `invalid-decimal`, `scale-exceeded`, `out-of-range`, `arithmetic-overflow`, `negative-amount`, `zero-quantity`, `invalid-percentage`, `invalid-reference`, `invalid-instance`;
- **unidades e moeda:** `unit-not-allowed`, `unit-mismatch`, `ambiguous-conversion`, `currency-mismatch`;
- **rateio e descontos:** `empty-allocation`, `negative-weight`, `zero-total-weight`, `invalid-position`, `duplicate-position`, `discount-exceeds-total`;
- **documento e políticas:** `empty-document`, `tenant-mismatch`, `policy-mismatch`, `mixed-policy-version`, `price-version-missing`, `tax-breakdown-inconsistent`;
- **devolução:** `return-quantity-exceeded`, `return-amount-inconsistent`.

Condições sem razão própria usam uma das razões acima, sem acrescentar códigos:

- código de unidade fora do catálogo, ou lista de unidades de entrada vazia ou repetida → `unit-not-allowed`;
- `kind` desconhecido, campo obrigatório ausente, `number` no lugar de `bigint`, ou objecto não criado pelas fábricas → `invalid-instance`;
- valor que não seja primitivo `string` em `parse`; DTO nulo, não objecto, incompleto ou com campo que não seja `string` em `fromDto`; peso de rateio ou `K` que não seja `bigint` → `invalid-instance` (§4.2, §4.4);
- `tenantId` recusado por `parseTenantId`; `productId`, `priceListId` ou `promotionId` recusado por `parseRequiredText` → `invalid-reference` (§4.3);
- código de moeda diferente de `AOA` → `currency-mismatch`;
- `K` negativo na devolução, ou peso de rateio acima de `INT64_MAX` → `out-of-range`.

O contexto de tenant ausente ou inválido não é um erro de `commerce`: é recusado antes, pela composição, com o `TenantContextError` existente (§4.3).

Cada razão tem pelo menos um vector negativo (matriz da §9.4).

`precision-not-allowed` e `conversion-not-exact` deixam de constar. O primeiro coincide com `scale-exceeded`; o segundo não ocorre no recorte, porque `G → KG` é exacta por construção. Uma conversão futura que o exija acrescenta a razão com a sua decisão.

Erros de validação recusam a operação inteira. Não há saturação, truncagem oculta, correcção automática nem resultado parcial.

## 5. Dependências entre pacotes

Seta significa «depende de»:

```text
packages/retail-supermarket ──> packages/commerce ──> packages/shared-types
packages/retail-supermarket ──> packages/shared-types

sem alteração nesta etapa: packages/fiscal (marcador)
futuro packages/fiscal ─────────> packages/commerce                          (SM-F)
futuro packages/database ───────> packages/commerce + packages/shared-types  (SM-4)
futuro services/local-api ──────> retail-supermarket + commerce + database   (SM-6/SM-7)
futuro pacote sectorial ────────> packages/commerce + packages/shared-types  (farmácia, combustíveis, restauração)
futuro packages/accounting ─────> eventos/contratos de commerce               (fase própria)
```

Restrições:

- `shared-types` não depende de `commerce`;
- `commerce` só depende de `shared-types`; não depende de `retail-supermarket`, `fiscal`, `database`, `ui`, serviços ou aplicações;
- `retail-supermarket` só depende de `commerce` e `shared-types`; não depende de `fiscal`;
- nenhum pacote sectorial depende de outro pacote sectorial;
- nenhuma aplicação é importada por um pacote;
- os manifestos novos usam `workspace:*` e a condição `source` nas exportações, como `shared-types` e `database`. A falta de `source` em `fiscal` só é corrigida quando `fiscal` receber conteúdo.

**Verificação mecânica.** A futura SM-1 inclui um teste arquitectural, por exemplo `tests/commerce-architecture.test.ts`, segundo o precedente `tests/crypto-primitives-architecture.test.ts`. O teste lê os manifestos e analisa os imports das fontes com a árvore sintáctica do TypeScript, e confirma que:

- as dependências de `commerce` e de `retail-supermarket` se limitam às autorizadas acima;
- não há dependências de execução fora do workspace;
- nenhuma fonte importa `apps/`, `services/`, `@kil-business/database`, `@kil-business/fiscal` ou `@kil-business/ui`;
- `shared-types` não depende de `commerce`;
- as exportações têm a condição `source`.

## 6. Escalas e limites numéricos

### 6.1 Limites de representação

`INT64_MAX = 9 223 372 036 854 775 807`. Os limites são técnicos e não afirmam limites comerciais ou fiscais.

| Tipo | Escala | Intervalo bruto da SM-1 | Maior valor textual |
| --- | --- | --- | --- |
| `Money` | 2 | `0..INT64_MAX` cêntimos | `92233720368547758.07` AOA |
| `UnitPrice` | 4 | `0..INT64_MAX` | `922337203685477.5807` AOA por `UN`, `KG` ou `L` |
| `CommercialQuantity(UN)` | 0 | `1..INT64_MAX` | `9223372036854775807` |
| `CommercialQuantity(KG/L)` | 3 | `1..INT64_MAX` | `9223372036854775.807` |
| `InputQuantity(G)` | 0 | `1..INT64_MAX`, só na entrada | `9223372036854775807` g, convertidos com o mesmo bruto em `KG` |
| `DiscountPercentage` | 4 pontos percentuais | estrutural `0..INT64_MAX` (`out-of-range`); funcional `0..1000000` (`invalid-percentage`) | `100.0000` % |
| `TaxRate` demonstrativa | 4 pontos percentuais | estrutural `0..INT64_MAX` (`out-of-range`); sem limite funcional no núcleo nem em `TAX-DEMO-A` | `922337203685477.5807` %, sem hipótese legal |

Zero pode existir num resultado ou parcela, mas uma linha vendável exige quantidade e preço efectivo que produzam um montante permitido pela política. Um desconto pode levar a linha a zero; nunca a valor negativo.

### 6.2 Intermédios exactos e controlo de limites

- Preço de escala 4 por quantidade de escala 3 produz um inteiro de escala 7. O produto é calculado em `bigint` sem arredondamento.
- Percentagens e taxas são aplicadas como razões de inteiros. Nenhuma divisão inteira ocorre antes do passo de arredondamento indicado.
- Operandos públicos têm no máximo 19 algarismos brutos. Produtos e somas intermédios podem exceder 64 bits, mas são limitados pela combinação de operandos já validados; não se aceitam cadeias arbitrariamente grandes para criar `bigint`.
- O limite `int64` é verificado ao criar cada valor exacto e cada resultado público. Um produto exacto válido que resulte num montante final acima de `INT64_MAX` termina em `arithmetic-overflow`; nunca sofre *wrap*, saturação ou conversão para `number`.
- A soma dos totais das linhas também tem de caber em `Money`. `bigint` evita *overflow* intermédio, mas não autoriza persistir um total fora do contrato.
- **Persistência futura (SM-4; o pacote `database` não é alterado agora):** o adaptador usará `better-sqlite3` com inteiros seguros **por *statement*** (`statement.safeIntegers(true)`) nas leituras de colunas monetárias e de quantidade, que assim devolvem `bigint`. Não usará `defaultSafeIntegers` na ligação, porque mudaria todas as leituras do pacote, incluindo contagens. Totais não dependem de `SUM` em SQL perto de `INT64_MAX`, que falha por *overflow*; calculam-se no domínio. Fica proibido aceitar um `number` acima de `Number.MAX_SAFE_INTEGER`.

## 7. ARIT-DEMO-1

### 7.1 Ordem das oito operações

1. **Montante bruto da linha.** O preço efectivo é multiplicado pela quantidade de forma exacta. Se a promoção for um preço promocional, este substitui o preço unitário antes da multiplicação. O resultado é arredondado ao cêntimo por *half-up*.
2. **Promoção.** Uma promoção percentual incide no montante do passo 1 e o desconto é arredondado *half-up*. Não se acumulam preço promocional e percentagem.
3. **Desconto de linha.** Incide no resultado do passo 2, é arredondado *half-up* e fica entre zero e o montante disponível.
4. **Desconto de documento.** É repartido pelas linhas, proporcionalmente ao resultado do passo 3, pelo maior resto. A soma das parcelas é exactamente o desconto concedido e este não pode exceder a soma dos pesos.
5. **Base e imposto por linha.** São extraídos do montante final da linha pela porta `TaxBreakdownPolicy`; `ARIT-DEMO-1` usa a variante A.
6. **Totais.** Total, base, imposto e resumo por taxa são somas dos resultados das linhas. Não há novo cálculo nem novo arredondamento ao nível do documento.
7. **Rateio por pagadores ou partes.** Usa o mesmo maior resto sobre o montante já fechado. A SM-1 testa o primitivo matemático; o fluxo de pagamento pertence a incremento posterior.
8. **Pagamento e troco.** Um pagamento não numerário não excede o valor em falta; o troco é o numerário entregue menos o valor em falta imediatamente antes desse numerário. A regra fica formalizada, mas a sua implementação operacional pertence à SM-3.

Os passos 1 a 6 correspondem às etapas de `calculateDocument` (§4.5). Calcular o imposto antes do passo 4 muda o resultado: em V-16, o imposto total seria 180,09 em vez de 173,95 (oráculo da SM-1-D-R1).

### 7.2 Arredondamento *half-up*

Para uma razão não negativa `n / d`, `d > 0`, arredondar a inteiro por *half-up* equivale a:

```text
quociente = n div d
resto = n mod d
resultado = quociente + 1, se 2 × resto >= d; caso contrário, quociente
```

Esta definição opera só sobre inteiros e distingue V-19 de *half-even*. Valores negativos não entram nos montantes da SM-1; uma futura aritmética assinada precisa de definir o sentido do empate separadamente.

### 7.3 Maior resto corrigido

Para repartir `M` cêntimos por pesos não negativos `pᵢ`, com pelo menos um peso positivo quando `M > 0`:

1. calcular a quota exacta `qᵢ = M × pᵢ / Σp`;
2. atribuir inicialmente `floor(qᵢ)` cêntimos;
3. calcular a parte fraccionária exacta `fᵢ = qᵢ - floor(qᵢ)` sem *binary64*, comparando os restos inteiros `M × pᵢ mod Σp`;
4. distribuir, um por um, os cêntimos que faltam pelas **maiores partes fraccionárias**;
5. em `fᵢ` iguais, escolher a menor `originalPosition`;
6. pesos zero recebem zero e não participam no desempate.

O número de cêntimos por distribuir é menor do que o número de pesos positivos. O método conserva `Σ parcela = M`. A leitura antiga, «maior parte truncada», daria resultados diferentes em V-04 (1,66 + 3,34 + 5,01) e em F-17/V-16 (22,67 + 27,33); são estes dois vectores que distinguem os métodos. V-03, V-05, V-06, V-07, V-11 e MR-01 coincidem com as duas leituras e testam conservação e desempate, não a ordenação pelas fracções.

### 7.4 Devolução pelo acumulado: só montante final na SM-1

**Decisão do responsável (SM-1-D-R1, C-05).** A SM-1 define apenas a primitiva de devolução acumulada do **montante final**. Para o montante final original `L`, a quantidade original `n`, a quantidade antes devolvida `K`, o valor antes devolvido `R` e a nova quantidade `k`:

```text
novaParcela = halfUp(L × (K + k) / n) - R
```

Pré-condições: `n > 0`, `K >= 0`, `k > 0`, `K + k <= n` e `R = halfUp(L × K / n)`. A primitiva verifica esta última igualdade (`return-amount-inconsistent`). A soma das parcelas nunca excede `L` e é exactamente `L` quando a linha se esgota. A aplicação guarda os acumulados; recalculá-los a partir de documentos incompletos é recusado.

**Fora da SM-1.** A decomposição de uma devolução em base e imposto, e a reconciliação simultânea de montante, base e imposto, pertencem à SM-3, com especificação, testes e decisão próprias. Essa regra terá de garantir em conjunto:

- `base + imposto = montante devolvido` em cada devolução;
- acumulados que nunca excedem os originais e que coincidem com eles quando a linha se esgota;
- nenhum componente negativo.

A SM-1-D não escolhe a regra. As alternativas medidas nas revisões SM-1-D-M e SM-1-D-R1-M são insumo da SM-3. Nenhuma é trivial: a SM-1-D-R1-M mostrou que acumular o final e a base pela fórmula e tomar `imposto = incremento do final − incremento da base` dá incremento de imposto negativo em 21 de 15 000 pares `(L, n)`.

**Contraexemplo de solução proibida.** Aplicar a fórmula do acumulado separadamente a cada componente não fecha:

- **Linha:** 700,00 (2 × 350,00; variante A: base 614,03, imposto 85,97).
- **Devolução de 1:** montante 350,00, base 307,02, imposto 42,99, e 307,02 + 42,99 = **350,01 ≠ 350,00**.
- **Varrimento:** em 60 000 devoluções unitárias (totais de 0,01 a 30,00, `n` de 2 a 6), 18 896 divergem. O oráculo da SM-1-D-R1 confirma o número da SM-1-D-M.

É a combinação que a SM-0 §11.2 proíbe em qualquer variante. Nenhum contrato da SM-1 a permite: a primitiva devolve um único `Money`.

## 8. Variante A demonstrativa e resumo por taxa

Se `L` é o montante final em cêntimos e `r` é a taxa em escala 4 de pontos percentuais, então `100 % = 1 000 000` unidades de taxa. A variante A (`TAX-DEMO-A`) calcula:

```text
imposto = ceil(L × r / (1 000 000 + r))
base = L - imposto
```

Para `L = 35000` e `r = 140000` (350,00 Kz; 14,0000 %), o imposto exacto antes do arredondamento é `4298,2456…` cêntimos. Por excesso, o resultado é 4 299 cêntimos (42,99 Kz), e a base é 30 701 cêntimos (307,01 Kz). A soma é exactamente 350,00 Kz. Para um total de 0,01 Kz, a variante A dá base 0,00 e imposto 0,01. É aceite na demonstração e fica como ponto a confirmar na PI-07, não como regra.

A chave do resumo demonstrativo contém, no mínimo, a classificação, a taxa exacta e a referência da política de decomposição. Para cada chave:

```text
baseDoResumo = Σ baseAmount das linhas
impostoDoResumo = Σ taxAmount das linhas
totalDoResumo = Σ finalAmount das linhas
```

Não se calcula `ceil(Σbase × taxa)` nem se volta a extrair imposto de `Σtotal`. V-10 e V-18 provam que isso mudaria o resultado. Uma futura chave fiscal pode precisar de código, motivo de isenção e vigência, mas esses campos dependem da DP-SM0-07 e da PI-07 e não são inventados aqui.

## 9. Matriz de vectores e testes futuros

### 9.1 Vectores V-01 a V-19

| ID | Resultado ou propriedade a fixar | Cobertura na futura SM-1 | Cobertura posterior |
| --- | --- | --- | --- |
| V-01 | `3 × 0,3333`: linha fundida = 1,00; três linhas = 0,99 | SM-1a (`commerce`): cálculo de duas entradas distintas, uma linha de quantidade 3 contra três linhas de quantidade 1 | SM-1b (`retail-supermarket`): fusão efectiva das leituras |
| V-02 | `0,755 KG × 1 299,9900 Kz/KG`: exacto 981,4924500; *half-up* = **981,49** | Obrigatória; escala 7 intermédia e arredondamento | Integração com balança na SM-2 |
| V-03 | 10,00 por três pesos iguais: 3,34 + 3,33 + 3,33 | Obrigatória; conservação e desempate | Fluxo de desconto na SM-3 |
| V-04 | 10,01 por 100,00/200,00/300,00: **1,67 + 3,34 + 5,00** | Obrigatória; ordenação pelas fracções 0,833…, 0,666…, 0,5; distingue a leitura truncada | Fluxo de desconto na SM-3 |
| V-05 | 0,01 por três pesos iguais: 0,01 + 0,00 + 0,00 | Obrigatória; empate pela posição original | — |
| V-06 | 100,00 por três: 33,34 + 33,33 + 33,33 | Primitivo de rateio obrigatório | Pagadores na SM-3 |
| V-07 | 100,00 por sete: 4 × 14,29 + 3 × 14,28 | Primitivo de rateio obrigatório | Pagadores na SM-3 |
| V-08 | Três linhas de 350,00: imposto 128,97; uma linha de três: 128,95 | SM-1a (`commerce`): imposto por linha nas duas entradas distintas | SM-1b (`retail-supermarket`): fusão efectiva das leituras |
| V-09 | 350,00: variante A = base **307,01** + imposto **42,99** | Obrigatória; fecho exacto e proibição de 350,01 | Regra fiscal continua pendente |
| V-10 | 3 × 0,99: imposto por linha = 0,39; sobre total = 0,37 | Obrigatória; resumo por soma das linhas | — |
| V-11 | 1 590,40 por três: 530,14 + 530,13 + 530,13 | Primitivo de rateio obrigatório | Pagadores na SM-3 |
| V-12 | 1,00/3: 0,33 + 0,34 + 0,33; 2 + 1: 0,67 + 0,33; **0,03/5: 0,01 + 0,00 + 0,01 + 0,00 + 0,01** | Primitiva do acumulado **só para o montante final** | Base e imposto da devolução, estado e documentos na SM-3 |
| V-13 | Cartão 1 000,00 + numerário 700,00; troco 109,60 | Só contrato do passo 8; não é critério de implementação da SM-1 | Obrigatória na SM-3 |
| V-14 | Numerário 600,00 + cartão 1 000,00 recusado; 990,40 aceite | Só contrato do passo 8; não é critério de implementação da SM-1 | Obrigatória na SM-3 |
| V-15 | Varrimento 0,01…1 000,00: contagens 49 124 e 12 281 da SM-0 | Teste de propriedade da variante A e comparação com combinações proibidas | Confirmação fiscal não inferida |
| V-16 | F-17 por `calculateDocument`: linhas 665,00 / 801,36; desconto de documento 22,68 + 27,32; finais 642,32 / 774,04; imposto 78,89 / 95,06 = 173,95; base 1 242,41 | Núcleo numérico obrigatório, sem supervisor; rateio antes do imposto; distingue a leitura truncada | Autorização e evento na SM-3/SM-6/SM-7 |
| V-17 | 1 000 × 0,10 exactos = 100,00; nunca 99,9999999999986 | Obrigatória; API não aceita `number` | — |
| V-18 | 10 × 1,99: imposto por linha = 2,50; sobre total = 2,45 | Obrigatória; resumo pela soma | — |
| V-19 | 0,125 × 1,0000 = **0,13** | Obrigatória; empate *half-up* | — |

A SM-1 pode declarar V-01 a V-12 e V-15 a V-19 aprovados quando as partes puras passarem. Não pode declarar V-13 ou V-14 aprovados antes da SM-3. Para V-06, V-07, V-11, V-12 e V-16, a aprovação na SM-1 cobre apenas o primitivo ou a operação aritmética explicitados na tabela, não o fluxo operacional. V-12 é critério da SM-1 **apenas para a conservação do montante final**.

**V-01 e V-08 por incremento.** Os números (1,00 contra 0,99; 128,95 contra 128,97) são aritmética do núcleo e testam-se em `commerce` com duas entradas construídas pelo teste: uma linha de quantidade 3 e três linhas de quantidade 1. A **fusão efectiva** é uma regra sectorial de `retail-supermarket`: reunir leituras repetidas de um artigo `UN` numa linha e nunca fundir peso variável. Uma SM-1a só com `commerce` pode declarar aprovada a parte aritmética de V-01 e V-08, mas **não pode declarar a fusão validada**. A fusão só se declara validada na SM-1b.

### 9.2 Vectores complementares

| ID | Entrada | Resultado esperado |
| --- | --- | --- |
| N-01 | `Money` bruto `9223372036854775807n` | aceite e serializado como `92233720368547758.07`; `+1n` recusado `out-of-range` |
| N-02 | preço e quantidade no máximo; produto acima de `int64` | produto intermédio exacto em `bigint`; criação do montante final recusada `arithmetic-overflow`, sem *wrap* |
| N-03 | cadeias da tabela da §4.2 | as razões da tabela, determinísticas, sem construir um `bigint` sem limite |
| N-04 | ida e volta dos máximos por DTO e, na SM-4, por adaptador SQLite com `safeIntegers` por *statement* | igualdade exacta de `bigint`; nenhum `number` observado |
| U-01 | `755 G` para produto `KG` que aceita `G` | `0.755 KG`, mesmo inteiro bruto `755n` |
| U-02 | `0.755 KG`, `3 UN`, `1.250 L` | aceites; `3.001 UN`, `3.0 UN`, `755.1 G` e mais de 3 casas em `KG/L` recusadas `scale-exceeded` |
| U-03 | `ProductUnitSpec` com `G → L`, `UN → KG` ou `L → KG`; entrada `G` num produto que não a declara | `ambiguous-conversion`; `unit-not-allowed` |
| U-04 | `755 G` directamente numa linha com preço por `KG` | erro de compilação (`InputQuantity` não é `CommercialQuantity`) e, em tempo de execução, `invalid-instance`; pela via correcta, U-01 seguido de V-02 dá 981,49 e nunca 981 492,45 |
| U-05 | quantidade `KG` com preço por `L`, ou preço promocional noutra unidade | `unit-mismatch` |
| I-01 | objecto literal `{ currency: 'AOA', minorUnits: -1n }` usado como `Money` | erro de compilação; em tempo de execução, `invalid-instance` |
| I-02 | `new Money(-1n)` chamado em JavaScript | `invalid-instance` |
| I-03 | `new Money(símbolo forjado, 'AOA', -1n)`, com `Symbol('…')` ou `Symbol.for('…')` | `invalid-instance` |
| I-04 | subclasse com construtor próprio, subclasse sem construtor e `Reflect.construct(Money, args, Sub)` | `invalid-instance`; em TypeScript, `extends Money` não compila. A fábrica herdada por uma subclasse devolve a classe original |
| I-05 | `Object.create(Money.prototype)` ou `structuredClone` de uma instância, usados numa operação | `invalid-instance` |
| I-06 | instância legítima criada pela fábrica | aceite; congelada: mudar o protótipo ou escrever num acessor lança `TypeError` |
| I-07 | fábrica com `-1n`; com `INT64_MAX + 1n`; com `number`; com moeda `USD` | `negative-amount`; `out-of-range`; `invalid-instance`; `currency-mismatch` |
| I-08 | `parse` de `Money`, `UnitPrice`, quantidades, `DiscountPercentage` e `TaxRate` com `5`, `5n`, `null`, `undefined`, `new String('5')` e um objecto cujo `toString` devolve `'5'` e depois 21 algarismos | `invalid-instance`; o contador de chamadas a `toString`/`valueOf` fica a zero |
| I-09 | adulteração: reatribuir `Money.fromMinorUnits`; acrescentar um membro estático; redefinir um acessor de `Money.prototype`; `Object.setPrototypeOf(Money.prototype, …)`; procurar uma verificação de marca pública na classe, no protótipo ou nas exportações | cada escrita lança `TypeError`; não existe verificação de marca pública; depois das tentativas, objectos forjados continuam recusados com `invalid-instance` e instâncias legítimas aceites |
| PCT-01 | `DiscountPercentage.parse('0')` | aceite; canónico `0.0000` |
| PCT-02 | `'100'` e `'100.0000'` | aceites; canónico `100.0000` |
| PCT-03 | `'100.0001'` e `'922337203685477.5807'` | `invalid-percentage` |
| PCT-04 | percentagem negativa: `'-5'`, `'-0.0001'` | `invalid-decimal` (a gramática não tem sinal) |
| PCT-05 | entrada inválida: `'5,0'`, `'abc'`, vazio; `'100.00001'`; `'922337203685477.5808'` | `invalid-decimal`; `scale-exceeded`; `out-of-range` |
| E-01 | `PolicyReference` com `version` 0, 1.5 ou `NaN`; `id` vazio ou em minúsculas | `invalid-reference` |
| E-02 | documento sem linhas | `empty-document` |
| E-03 | `PriceSnapshot` com `priceVersion` vazio ou ausente | `price-version-missing` |
| E-04 | `Promotion` `{ kind: 'FOO' }`; campo obrigatório ausente; `number` no lugar de `CommercialQuantity` | `invalid-instance` |
| E-05 | unidade `'KGS'`; `ProductUnitSpec` com lista de entrada vazia ou `['G', 'G']` | `unit-not-allowed` |
| E-06 | `CommercialQuantity.parse('0', 'UN')` e `fromScaled(0n, 'KG')` | `zero-quantity` |
| E-07 | `Money`, `UnitPrice` ou DTO com moeda `USD` | `currency-mismatch` |
| E-08 | `productId`, `priceListId` ou `promotionId` igual a `''`, `'   '`, com 256 caracteres não brancos ou que não seja `string` | `invalid-reference`, com o `field` respectivo e sem o valor na mensagem |
| A-02 | `allocate` com um peso `-1n` | `negative-weight` |
| A-03 | `allocate` com um peso `1`, `'1'` ou `null`; com um peso `INT64_MAX + 1n`; com um peso `INT64_MAX` | `invalid-instance`; `out-of-range`; aceite, com conservação exacta |
| D-04 | desconto de linha em valor acima do resultado do passo 2 | `discount-exceeds-total` |
| R-03 | devolução com `K = -1n` | `out-of-range` |
| R-04 | devolução com `K = 1` (`number`), `'1'` ou ausente | `invalid-instance` |
| DTO-01 | `toDto`/`fromDto` de `Money`, `UnitPrice`, `CommercialQuantity`, `InputQuantity`, `DiscountPercentage` e `TaxRate`, nos máximos e nos zeros admitidos; `fromDto` com texto inválido | ida e volta com igualdade exacta do inteiro bruto e classe original; o texto inválido dá as mesmas razões que `parse` |
| DTO-02 | `fromDto(null)`, `fromDto(undefined)`, `fromDto('350.00')`, `fromDto([])`; `{ currency: 'AOA' }` sem `amount`; `amount` igual a `350`, `350n` ou objecto com `toString`; `CommercialQuantity.fromDto({ unit: 'KGS', amount: '1' })` | `invalid-instance`, sem chamar `toString`; o último dá `unit-not-allowed` |
| MR-01 | 0,02 por três pesos iguais | 0,01 + 0,01 + 0,00; dois empates resolvidos pelas posições 0 e 1 |
| A-01 | `allocate(0, pesos [0, 0])`; `allocate(1, pesos [0, 0])`; partes vazias | `[0, 0]`; `zero-total-weight`; `empty-allocation` |
| POS-01 | posição `-1`, `1.5`, `NaN` ou acima de `Number.MAX_SAFE_INTEGER` | `invalid-position` |
| POS-02 | duas linhas ou partes com a mesma posição | `duplicate-position` |
| POS-03 | permutar a ordem das linhas mantendo as posições | mesmos valores por posição; resultado pela ordem de entrada |
| D-01 | desconto de documento acima de `Σ amountBeforeDocumentDiscount` | `discount-exceeds-total` |
| D-02 | todas as linhas a zero depois de descontos de 100 % e desconto de documento zero | documento a zero, sem `zero-total-weight` |
| D-03 | porta de decomposição dublê que devolve `base + imposto ≠ final` | `tax-breakdown-inconsistent` |
| T-01 | linha ou `PriceSnapshot` com `tenantId` diferente do documento | `tenant-mismatch` (isolamento negativo) |
| T-02 | todas as linhas e preços do mesmo tenant | aceite; o resultado leva o `tenantId` do documento (isolamento positivo) |
| T-03 | `tenantId` do documento, de uma linha ou de um `PriceSnapshot` igual a `''`, `'abc'`, UUID nulo ou `number`; o mesmo UUID em maiúsculas numa linha e em minúsculas no documento | `invalid-reference` com `field` `tenantId`, sem o valor na mensagem; o segundo caso é aceite, porque `parseTenantId` normaliza antes da comparação |
| P-01 | depois de calcular: alterar os objectos do chamador (`price.priceVersion`, `lineDiscount.kind`, substituir `price`); tentar escrever no resultado; *getter* que devolve valores diferentes a cada leitura | o resultado não muda; escrever no resultado lança `TypeError`; os objectos do chamador continuam dele e não ficam congelados; o *getter* é lido uma vez e a validação e o cálculo vêem o mesmo valor |
| P-02 | linhas com versões diferentes da política aritmética ou da decomposição no mesmo documento | `mixed-policy-version` |
| P-03 | referência comum das linhas diferente da política injectada | `policy-mismatch` |
| R-01 | devolução com `K + k > n` | `return-quantity-exceeded` |
| R-02 | `R` diferente de `halfUp(L × K / n)`, por exemplo 0,34 depois de 1 de 3 numa linha de 1,00 | `return-amount-inconsistent` |

### 9.3 Testes de propriedade

- `Σ allocate(M, pesos) = M`; parcelas não negativas; peso zero recebe zero; permutar a apresentação sem mudar `originalPosition` não muda a atribuição.
- Para toda a linha demonstrativa, `baseAmount + taxAmount = finalAmount`; para todo o documento, total, base, imposto e resumo são as somas das linhas.
- Permutar as linhas de um documento, mantendo as posições, não muda nenhum valor por posição.
- A soma das parcelas de devolução do **montante final** nunca excede o original e, ao devolver toda a quantidade, é exactamente o original. A primitiva de devolução não produz base nem imposto.
- `serialize(parse(textoNormalizado))` é canónico e `parse(serialize(valor))` preserva todos os inteiros brutos.
- Nenhuma assinatura pública monetária contém `number`. Testes de compilação rejeitam `number`, objectos literais no lugar de tipos exactos, `InputQuantity` onde se exige `CommercialQuantity`, `new` directo e `extends` dos tipos exactos.

### 9.4 Matriz razão de erro → vector negativo

Cada razão da §4.6 tem pelo menos um vector negativo:

| Razão | Vectores |
| --- | --- |
| `invalid-decimal` | N-03, PCT-04, PCT-05 |
| `scale-exceeded` | N-03, U-02, PCT-05 |
| `out-of-range` | N-01, N-03, I-07, PCT-05, R-03, A-03 |
| `arithmetic-overflow` | N-02 |
| `negative-amount` | I-07 |
| `zero-quantity` | E-06 |
| `invalid-percentage` | PCT-03 |
| `invalid-reference` | E-01, E-08, T-03 |
| `invalid-instance` | I-01 a I-05, I-07 a I-09, U-04, E-04, A-03, R-04, DTO-02 |
| `unit-not-allowed` | U-03, E-05, DTO-02 |
| `unit-mismatch` | U-05 |
| `ambiguous-conversion` | U-03 |
| `currency-mismatch` | I-07, E-07 |
| `empty-allocation` | A-01 |
| `negative-weight` | A-02 |
| `zero-total-weight` | A-01 |
| `invalid-position` | POS-01 |
| `duplicate-position` | POS-02 |
| `discount-exceeds-total` | D-01, D-04 |
| `empty-document` | E-02 |
| `tenant-mismatch` | T-01 |
| `policy-mismatch` | P-03 |
| `mixed-policy-version` | P-02 |
| `price-version-missing` | E-03 |
| `tax-breakdown-inconsistent` | D-03 |
| `return-quantity-exceeded` | R-01 |
| `return-amount-inconsistent` | R-02 |

A matriz não acrescenta razões: os casos fechados na SM-1-D-R2-E (tipo em `parse` e `fromDto`, peso e `K` que não sejam `bigint`, peso acima de `INT64_MAX`, identificadores vazios e `tenantId` inválido) usam `invalid-instance`, `out-of-range` e `invalid-reference`, que já existiam. I-09 cobre a protecção da classe e do protótipo: a falha esperada é o `TypeError` da linguagem, não uma razão de `CommerceDomainError`.

**Exclusão justificada.** A verificação de moeda na etapa 0.4 de `calculateDocument` não é alcançável enquanto `AOA` for a única moeda: nenhum valor noutra moeda pode ser criado. Fica como defesa para quando houver mais moedas, e a razão `currency-mismatch` é testada nas fábricas (I-07, E-07).

## 10. Riscos e mitigação

| Risco | Mitigação proposta |
| --- | --- |
| Perda silenciosa acima de `2^53 - 1` | `bigint` de fronteira a fronteira; `safeIntegers` por *statement* no adaptador futuro; N-01 a N-04 |
| *Overflow* ao multiplicar preço, quantidade ou taxa | operandos limitados, intermédios exactos e verificação ao materializar cada resultado público |
| `bigint` não serializável em JSON | DTO decimal canónico em texto; proibição de números JSON no núcleo |
| Instâncias inválidas que contornem as fábricas, incluindo `new` directo e subclasses em JavaScript | símbolo de criação não exportado, `new.target`, fábricas com a classe original, marca privada e congelamento (§4.1); I-01 a I-07 |
| Classe ou protótipo adulterados (fábrica, acessor ou verificação de marca substituídos) | classe e protótipo congelados; verificação de marca privada do módulo (§4.1); I-09 |
| Conversão implícita ou `toString` instável em `parse`/`fromDto`, ou tipos errados em pesos, `K` e identificadores | `typeof` antes da gramática; nenhuma conversão implícita (§4.2); identificadores pelas funções de `shared-types` (§4.3); I-08, DTO-02, A-03, R-04, E-08, T-03 |
| Objectos do chamador alterados depois do cálculo, ou *getters* instáveis | cópia prévia, validação e cálculo sobre a cópia, resultado congelado em profundidade; P-01 |
| Razão de erro ambígua ou sem teste | ordem estrutural/funcional fixa (§4.2); matriz razão → vector (§9.4) |
| Unidade incompatível multiplicada pelo preço | `CommercialUnit` sem `G`; preço com `perUnit`; escala derivada da unidade; `unit-mismatch`; U-04 e U-05 |
| Maior resto implementado pela parte truncada ou por *binary64* | ordenar fracções como restos inteiros e desempatar por `originalPosition`; V-04 e V-16 distinguem a leitura truncada; V-03, V-05 a V-07, V-11 e MR-01 testam conservação e desempate |
| Reordenação visual ou posições inválidas mudam cêntimos | posição original validada, única e separada do índice de apresentação; POS-01 a POS-03 |
| Desconto de documento calculado depois do imposto, ou linha a linha | operação de documento em etapas; V-16 |
| Mistura de tenants num documento | `tenant-mismatch`; T-01 e T-02 |
| Mudança de preço ou política altera uma venda em curso, ou documento com versões misturadas | `PriceSnapshot` e referências fixados na linha; instâncias congeladas; P-01 a P-03 |
| A demonstração ser apresentada como regra fiscal | nomes `DEMONSTRATION`, `ARIT-DEMO-1` e `TAX-DEMO-A`; classificação fechada; `fiscal` sem alteração; PI-07 e alternativas B/C preservadas |
| Resumo por taxa divergir das linhas | resumo exclusivamente por soma; V-10 e V-18 |
| Devoluções sucessivas criarem ou perderem cêntimos | acumulados persistidos, fórmula incremental e verificação de `R`; V-12, R-01 e R-02 |
| Devolução da SM-1 produzir decomposição tributária inconsistente | a SM-1 não decompõe devoluções: a primitiva devolve só o montante final; a reconciliação fica para a SM-3, com decisão (§7.4) |
| Conversão ambígua entre unidades | só `G → KG` exacta no recorte; restantes conversões recusadas sem configuração aprovada |
| Dependência circular ou acoplamento entre sectores | porta de decomposição e política demonstrativa em `commerce`; pacotes sectoriais só dependem de `commerce`; teste arquitectural |
| Entrada decimal enorme causar consumo excessivo | comprimento e gramática validados antes de `BigInt`; máximo de 19 algarismos brutos |

## 11. Critérios de aceitação da futura SM-1

A futura SM-1 só fica pronta para revisão quando cumprir todos os pontos seguintes:

1. as DP-SM0-02, 05, 06 (parte demonstrativa), 08 (parte demonstrativa) e 09 estão ratificadas numa nova entrada de `docs/decisions.md`, e existe autorização expressa para implementar a SM-1;
2. existe `commerce` (SM-1a) e, quando o mandato incluir a SM-1b, `retail-supermarket`, com as responsabilidades e a direcção de dependências da §5, verificadas pelo teste arquitectural; `fiscal` não é alterado;
3. TypeScript `strict`, sem `any`, coerções inseguras ou `number` nas APIs exactas; tipos exactos opacos com as oito regras da §4.1 (símbolo de criação não exportado, `new.target`, fábricas com a classe original, marca privada, congelamento) e com a protecção da classe e do protótipo (classe e protótipo congelados, verificação de marca privada do módulo); I-01 a I-09 passam em JavaScript compilado, não só na compilação; nenhuma dependência nova, salvo nova decisão fundamentada;
4. preço, unidade do preço, políticas, tenant e posição original ficam fixados nos resultados de linha como cópias próprias congeladas (P-01); dados empresariais não existem sem `tenantId` validado;
5. os passos 1 a 6 são executados pela operação de documento em etapas, com o rateio antes do resultado tributário e sem arredondamentos implícitos;
6. V-01 a V-12 e V-15 a V-19 passam no âmbito puro definido na §9.1. Há três restrições: V-12 só cobre o montante final; V-01 e V-08 só cobrem a parte aritmética na SM-1a; a fusão efectiva só se declara validada na SM-1b. V-13 e V-14 permanecem explicitamente pendentes da SM-3;
7. todos os vectores da §9.2 passam, além dos testes de propriedade da §9.3, e **cada razão da §4.6 tem pelo menos um teste negativo** conforme a matriz da §9.4;
8. mutações dirigidas distinguem *half-up* de *half-even*, maior parte fraccionária de maior quota truncada (por V-04 e V-16), imposto por linha de imposto no total, rateio antes e depois do imposto, e `bigint` de `number`. Quanto à protecção das instâncias:
   - é **obrigatório** detectar a mutação que remova a verificação do símbolo de criação (por I-02 ou I-03);
   - a remoção **isolada** da verificação de `new.target` é uma **mutação equivalente** nos testes externos enquanto o símbolo permanecer secreto: a verificação do símbolo recusa antes a subclasse e o `Reflect.construct`, por isso I-04 passa com ou sem ela;
   - `new.target` mantém-se como defesa adicional (§4.1, regra 5), e não se exige a detecção de mutações equivalentes;
9. nenhuma tabela, migração, persistência, *endpoint*, regra de autorização, integração de equipamento, regra fiscal real ou alteração a `apps/desktop` é incluída;
10. `git diff --check` e `pnpm.cmd check` são executados com Node da `.node-version`; falhas e repetições são registadas, sem declarar aprovado o que não correu;
11. a branch é publicada, revista por agente independente e só é integrada depois do GO expresso do responsável.

## 12. Decisões que ainda exigem aprovação do responsável

Esta tarefa recomenda, mas não aprova:

- **DP-SM0-02:** `commerce` com contratos, aritmética e `ARIT-DEMO-1`; `retail-supermarket` com regras sectoriais; `shared-types` com identidade e isolamento; `fiscal` sem alteração; grafo e verificação mecânica. A ratificação inclui a **restrição expressa do âmbito da D-019** (§3.1), numa nova entrada que cite expressamente a **D-010** e a **D-019** e preserve as duas entradas históricas. A delimitação da D-019 só tem efeito normativo depois dessa ratificação pelo responsável;
- **DP-SM0-05:** concretização da **D-010** (representação decimal segura) por cêntimos, `bigint`, escalas, intervalo `int64`, tipos opacos com as oito regras e a protecção da classe da §4.1, gramática com verificação de tipo prévia, ordem de validação estrutural e funcional, texto canónico, DTO em texto com `toDto`/`fromDto`, erros e `safeIntegers` por *statement* na persistência futura;
- **DP-SM0-06 demonstrativa:** `ARIT-DEMO-1` versão 1, ordem, operação de documento em etapas sobre cópias congeladas, *half-up*, maior fracção, desempate por posição validada e devolução acumulada só do montante final;
- **DP-SM0-08 demonstrativa:** preço com IVA incluído, instantâneo na linha com unidade do preço, variante A (`TAX-DEMO-A`) e resumo por soma;
- **DP-SM0-09:** catálogo e precisões; `UN`, `KG` e `L` como unidades comerciais; `G` só de entrada, com conversão exacta para `KG`; conversões de embalagem fora da primeira implementação, sem saírem do produto planeado.

Continuam fora destas cinco ratificações:

- PI-07 e a política fiscal real de arredondamento, extracção, validação e resumo;
- DP-SM0-07, taxas, códigos, isenções e vigências;
- variantes B e C, que não são eliminadas;
- reconciliação de montante, base e imposto nas devoluções, pagamentos e troco operacionais (V-13/V-14), estados de devolução e documentos rectificativos (SM-3);
- persistência, localização das interfaces de repositório comerciais à luz da D-019, limites de linhas por documento, contratos de transporte externo e adaptação AGT;
- **SM1-PEND-01:** desconto de documento percentual exigido pela SM-RQ-PRD-11 (Aprovado, D1); regra de conversão em valor e arredondamento pendentes de especificação e decisão (§4.3);
- o recorte da implementação (SM-1a `commerce`, SM-1b `retail-supermarket`, recomendado pelas revisões) e a autorização da própria SM-1.

## 13. Entrega, validação e pedido de integração

### 13.1 Ficheiros no âmbito

- `docs/tasks/SM-1-D.md`: esta proposta, corrigida pela SM-1-D-R1 e pela SM-1-D-R2, com o fecho editorial SM-1-D-R2-E;
- `docs/tasks/SM-1-D-R1.md`: matriz de correcções C-01 a C-06 e validação da correcção;
- `docs/tasks/SM-1-D-R2.md`: matriz dos achados SM1DR1M-01 a 08, provas e validação da segunda correcção; nota de fecho da SM-1-D-R2-E (§11);
- `docs/tasks/SM-0.md`: correcção textual de «maior parte truncada» (commit `623c286`) e, na SM-1-D-R1, delimitação da devolução ao montante final;
- `docs/tasks/SM-0-flows.md` e `docs/tasks/SM-0-decisions.md`: na SM-1-D-R1, F-17 (C-06) e delimitação da devolução (C-05);
- `docs/project-status.md`: registo conciso da preparação, da correcção e do estado não ratificado.

`docs/decisions.md` fica inalterado.

### 13.2 Validação desta entrega

Executada em 2026-12-12, na branch `docs/sm-1-domain-decisions` (proposta inicial, commit `623c286`). As validações das correcções estão na [SM-1-D-R1](SM-1-D-R1.md) e na [SM-1-D-R2](SM-1-D-R2.md), incluindo a nota de fecho da SM-1-D-R2-E (§11 desse registo).

| Verificação | Resultado |
| --- | --- |
| Runtime obrigatório | Node `v24.22.3`, igual a `.node-version`, activado apenas no processo a partir do runtime isolado já documentado; pnpm `9.15.9` |
| Conferência aritmética inteira independente | V-02 = 98 149 cêntimos; V-04 = 167/334/500; V-05 = 1/0/0; MR-01 = 1/1/0; V-09 = imposto 4 299 + base 30 701; V-12 (0,03/5) = 1/0/1/0/1; máximo monetário = `92233720368547758.07` |
| `pnpm.cmd check` | saída 0 na primeira execução válida: lint, typecheck, 38 ficheiros de teste, 2 177 aprovados + 2 falhas esperadas, 13 *builds* |
| Limpeza dos testes | 39 eventos `[kil-test-cleanup]`: 6 desistências em 5 caminhos lógicos; os 9 caminhos citados foram verificados depois e estavam ausentes |
| `docs/decisions.md` | sem alterações |
| `git diff --check` e `git diff --cached --check` | saída 0; a segunda conferência inclui o ficheiro novo no índice |

**Falha e repetição registadas.** A primeira tentativa do pequeno oráculo aritmético usou inadvertidamente o `node` do sistema (`v20.16.0`) e terminou com erro de sintaxe no comando em linha. Não conta como validação. Sem alterar o PATH global, a tentativa foi repetida com o runtime isolado `v24.22.3` e produziu todos os resultados da tabela. O `pnpm.cmd check` só foi iniciado depois de confirmar `v24.22.3` e passou; não precisou de repetição.

**Não executado:** implementação, testes de implementação e merge.

### 13.3 Descrição preparada para o pedido de integração

```text
docs: preparar decisões técnicas do núcleo comercial (SM-1-D, R1, R2, R2-E)

Formaliza para ratificação as recomendações das DP-SM0-02, 05, 06
(parte demonstrativa), 08 (parte demonstrativa) e 09:
- commerce com contratos, aritmética exacta e ARIT-DEMO-1; retail-supermarket
  com regras sectoriais; fiscal sem alteração; restrição proposta do âmbito
  da D-019, a ratificar numa entrada que cite a D-010 e a D-019;
- tipos opacos protegidos também em JavaScript (símbolo de criação não
  exportado, new.target, fábricas com a classe original, marca privada,
  congelamento das instâncias, da classe e do protótipo); gramática com
  verificação de tipo prévia, ordem de validação estrutural e funcional,
  limites, DTO em texto com toDto/fromDto e erros; identificadores e
  tenantId validados pelas funções de shared-types;
- documento demonstrativo calculado em etapas sobre cópias congeladas, com
  promoções, descontos de linha e de documento por valor, tenant, moeda,
  posições e versões de política validados;
- unidade comercial separada da unidade de entrada; preço com unidade;
- devolução acumulada só do montante final na SM-1;
- matriz V-01 a V-19 (V-01/V-08: aritmética na SM-1a, fusão na SM-1b),
  vectores complementares e matriz razão de erro -> vector negativo.

A SM-1-D-R1 corrige C-01 a C-06 da revisão SM-1-D-M; a SM-1-D-R2 corrige
SM1DR1M-01 a 08 da revisão SM-1-D-R1-M; a SM-1-D-R2-E fecha SM1DR2M-01 a 04
da revisão SM-1-D-R2-M. Pendência registada: SM1-PEND-01
(desconto de documento percentual, SM-RQ-PRD-11). Actualiza na SM-0 o maior
resto (F-17) e a delimitação da devolução. Não ratifica decisões, não
autoriza a SM-1 e não inclui código, testes de implementação, dependências,
persistência, endpoints ou alterações ao desktop.

Gate seguinte: verificação dirigida de SM1DR2M-01 a 04 e ratificação
expressa do responsável. Sem merge automático.
```
