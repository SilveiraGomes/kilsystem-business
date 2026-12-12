# SM-1-D — Formalização das decisões técnicas do Núcleo Comercial

- **Estado:** proposta técnica pronta para ratificação; não ratificada; sem autorização de implementação.
- **Base verificada:** `main` `b268b4de3e880cc1686e9c27d12852fff2ab229f`.
- **Branch de entrega:** `docs/sm-1-domain-decisions`.
- **Âmbito:** DP-SM0-02, DP-SM0-05, parte demonstrativa da DP-SM0-06, parte demonstrativa da DP-SM0-08 e DP-SM0-09.
- **Limites:** só documentação. Não cria pacotes, código comercial, testes de implementação, dependências, migrações, tabelas, *endpoints* nem alterações a `apps/desktop`.

## 1. Conclusão proposta

Recomenda-se ratificar as cinco decisões na direcção indicada pelo responsável, com os contratos e limites deste documento:

1. separar o núcleo em `packages/commerce`, as regras sectoriais em `packages/retail-supermarket` e a fronteira fiscal em `packages/fiscal`, preservando `packages/shared-types` e uma direcção de dependências sem ciclos;
2. representar montantes finais em cêntimos e todos os cálculos em `bigint`, com escalas fixas e limites explícitos, sem `number` nem *binary64* nas APIs monetárias;
3. adoptar `ARIT-DEMO-1` como política injectável e versionada, exclusivamente demonstrativa, com a ordem de oito operações da SM-0, *half-up* onde proposto, maior resto pelas maiores partes fraccionárias e conservação exacta nos rateios e devoluções;
4. usar preço público ilustrativo com IVA incluído, fixar o preço e as referências de política na linha, aplicar a variante A apenas na demonstração e construir resumos pela soma das linhas;
5. adoptar `UN`, `KG`, `G` e `L`, distinguindo unidade comercial, unidade de entrada e precisão; `G` é unidade de entrada para conversão exacta em `KG` no primeiro recorte.

Estas recomendações não alteram `docs/decisions.md`, não fecham a PI-07, não ratificam percentagens ou códigos fiscais e não autorizam a SM-1. A implementação só pode começar depois da ratificação expressa das cinco DP e de um mandato próprio.

## 2. Ponto de partida verificado

- `packages/shared-types` contém contratos de domínio, identificadores, contexto empresarial e erros, sem dependência de aplicações. `packages/database` depende de `shared-types`; as aplicações e serviços dependem dos pacotes, não o inverso.
- `packages/accounting` e `packages/fiscal` são marcadores sem regras implementadas. `packages/licensing` só expõe a porta `LicenseProvider`. Não existe `packages/commerce` nem `packages/retail-supermarket`.
- A D-285 aprovou apenas a DP-SM0-01 com alteração e a DP-SM0-29 (a). A D-286 integrou a SM-0 e manteve as outras 28 DP-SM0 por ratificar. A D-288 não autoriza a SM-1.
- A SM-0 §11 define `ARIT-DEMO-1` como proposta provisória. A sua frase «quotas com maior parte truncada» contradiz o método e os próprios exemplos V-03 a V-07 e V-11: o maior resto ordena as **partes fraccionárias** que sobraram depois da truncagem.

## 3. Alternativas e escolhas recomendadas

### 3.1 DP-SM0-02 — Organização em pacotes

| Alternativa | Avaliação | Recomendação |
| --- | --- | --- |
| Núcleo em `commerce`, sector em `retail-supermarket`, fronteira fiscal em `fiscal` | Mantém o núcleo reutilizável, isola a demonstração sectorial e impede que uma hipótese fiscal contamine os tipos monetários | **Escolher** |
| Colocar o núcleo em `shared-types` | Aumenta um pacote transversal já responsável por identidade, tenant e autorização; cria acoplamento de consumidores não comerciais | Rejeitar |
| Um pacote único `pos` | Mistura núcleo comercial, regras de supermercado e adaptação fiscal; dificulta outros sectores | Rejeitar |

Responsabilidades públicas propostas:

- `@kil-business/commerce`: dinheiro, taxas decimais, quantidades, unidades, instantâneos de preço, linhas, totais, rateios, contratos de política aritmética e de decomposição tributária;
- `@kil-business/retail-supermarket`: catálogo inicial de unidades do supermercado, regras de fusão de linhas, restrições de peso variável e futura concretização de `ARIT-DEMO-1`;
- `@kil-business/fiscal`: implementações futuras e versionadas da porta tributária, apenas quando houver fonte, versão e vigência aprovadas; nenhum valor AGT presumido nesta tarefa;
- `@kil-business/shared-types`: permanece dono de `TenantId`, `CompanyId`, `BranchId`, `TenantContext` e contratos transversais. Não recebe tipos comerciais.

### 3.2 DP-SM0-05 — Representação monetária

| Alternativa | Avaliação | Recomendação |
| --- | --- | --- |
| Inteiros de cêntimos para montantes finais; escalas próprias para preço, quantidade e taxa; `bigint` em todo o cálculo | Exacta, sem dependência, compatível com `INTEGER` SQLite e com as escalas da SM-0 | **Escolher** |
| Texto decimal como representação interna e biblioteca decimal | Exacta, mas introduz dependência antes de necessidade demonstrada e torna limites menos evidentes | Não escolher na SM-1 |
| Escala 4 única para todos os valores | Confunde montante final, preço e quantidade; permite estados inválidos e obriga a arredondamentos implícitos | Rejeitar |

As funções de domínio não aceitam nem devolvem `number` para dinheiro, preço, quantidade, percentagem, taxa ou resultados intermédios. As fronteiras recebem texto decimal canónico ou `bigint` já validado. Qualquer conversão para `number`, incluindo para JSON fiscal, fica fora do núcleo e exige um adaptador futuro com política confirmada.

### 3.3 DP-SM0-06 — Parte demonstrativa

Recomenda-se adoptar `ARIT-DEMO-1`, versão `1`, como uma concretização injectada do contrato `CommercialArithmeticPolicy`. A referência completa é `{ id: "ARIT-DEMO-1", version: 1 }`; ambas as propriedades são fixadas nas linhas e no documento demonstrativo.

- *Half-up* aplica-se apenas nos passos que a política demonstrativa identifica.
- O imposto da variante A usa arredondamento por excesso porque é a única regra encontrada em fonte oficial pela SM-0; isso não transforma a combinação demonstrativa em regra fiscal.
- Rateios usam as maiores partes fraccionárias das quotas exactas. Em empate, vence a menor `originalPosition`, fixada quando a linha, pagador ou parte entra no cálculo; ordenar uma lista para apresentação não muda o resultado.
- Devoluções aritméticas usam o arredondamento do acumulado para cada componente original. O fluxo operacional de devolução continua fora da SM-1.
- A política fiscal efectiva será outro objecto, com outro identificador e versão, criado apenas depois da PI-07 e das decisões da SM-F.

### 3.4 DP-SM0-08 — Preços e IVA

| Tema | Escolha demonstrativa recomendada | Limite |
| --- | --- | --- |
| Preço público | IVA incluído | Ilustrativo; não afirma conformidade AGT |
| Momento de captura | Preço e versão da lista fixados quando a linha é registada | Alterações posteriores não recalculam a linha |
| Política aritmética | Referência fixada na linha e no documento | Uma venda não mistura versões |
| Extracção | Variante A: imposto por excesso; base por subtracção | Só `ARIT-DEMO-1` |
| Resumo por taxa | Soma das bases e impostos das linhas com a mesma chave de taxa | Nunca recalcular no total do documento |

As variantes B e C continuam alternativas documentadas. A PI-07 continua aberta. A SM-1 não cria códigos, taxas, isenções, calendários de vigência nem validações AGT reais. A taxa de 14 % dos vectores é um dado de teste marcado `DEMONSTRATION`, não uma tabela fiscal.

### 3.5 DP-SM0-09 — Unidades

O catálogo inicial contém quatro códigos fechados:

| Unidade | Uso inicial | Precisão aceite | Conversão implícita |
| --- | --- | --- | --- |
| `UN` | comercial e entrada | escala 0; inteiro positivo numa linha | nenhuma |
| `KG` | comercial e entrada | escala 3; milésimos de kg | recebe `G` por factor exacto |
| `G` | entrada de etiqueta ou balança | escala 0; gramas inteiras | `1 G = 0,001 KG` |
| `L` | comercial e entrada | escala 3; milésimos de litro | nenhuma |

`G` não é unidade comercial no primeiro recorte. Um produto vendido por peso declara `commercialUnit: "KG"` e pode declarar `inputUnit: "G"`; a conversão preserva exactamente o inteiro de miligramas de kg: `755 G` torna-se `0.755 KG`. Não se converte massa em volume, unidade em massa, nem embalagem em unidade sem uma regra explícita aprovada. Uma entrada com mais precisão do que a unidade permite é recusada, nunca arredondada silenciosamente.

## 4. Contratos e interfaces propostos

As assinaturas seguintes definem a superfície pública esperada; não são implementação nesta tarefa. Os nomes finais podem receber ajustes editoriais na futura SM-1, mas não podem enfraquecer os invariantes.

### 4.1 Valores exactos e serialização

```ts
type CurrencyCode = 'AOA';

interface Money {
  readonly currency: CurrencyCode;
  readonly minorUnits: bigint; // escala 2; não negativo na SM-1
}

interface UnitPrice {
  readonly currency: CurrencyCode;
  readonly scaledAmount: bigint; // escala 4; não negativo
}

type UnitCode = 'UN' | 'KG' | 'G' | 'L';

interface Quantity {
  readonly unit: UnitCode;
  readonly scaledAmount: bigint;
  readonly scale: 0 | 3;
}

interface Percentage {
  readonly scaledPercent: bigint; // escala 4 em pontos percentuais
}

interface ExactRatio {
  readonly numerator: bigint;
  readonly denominator: bigint; // sempre > 0
}
```

Os construtores e *parsers* propostos são separados das operações:

```ts
parseMoney(text: string): Money;
parseUnitPrice(text: string): UnitPrice;
parseQuantity(text: string, unit: UnitCode): Quantity;
parsePercentage(text: string): Percentage;

serializeMoney(value: Money): string;
serializeUnitPrice(value: UnitPrice): string;
serializeQuantity(value: Quantity): string;
serializePercentage(value: Percentage): string;
```

Regras comuns:

- entrada ASCII, separador `.`, sem expoente, agrupadores, espaços, vírgula decimal ou sinal `+`;
- zero canónico e sem zeros à esquerda, salvo o único `0` antes do ponto;
- o *parser* aceita até à escala do tipo e normaliza internamente; o serializador emite sempre a escala completa: `350.00`, `1299.9900`, `0.755`, `14.0000`;
- valores de linhas, preços, quantidades, descontos e impostos são não negativos; valores assinados futuros exigem um tipo distinto, não um sinal escondido em `Money`;
- a formatação localizada para a interface não pertence ao núcleo e nunca é usada para reentrada automática.

Como `JSON.stringify` não serializa `bigint`, os DTO usam as cadeias canónicas, nunca números JSON:

```ts
interface MoneyDto { readonly currency: 'AOA'; readonly amount: string }
interface UnitPriceDto { readonly currency: 'AOA'; readonly amount: string }
interface QuantityDto { readonly unit: UnitCode; readonly amount: string }
interface PercentageDto { readonly percent: string }
```

### 4.2 Preço, linha e resultado

```ts
interface PolicyReference {
  readonly id: string;
  readonly version: number;
}

interface PriceSnapshot {
  readonly priceListId: string;
  readonly priceVersion: string;
  readonly unitPrice: UnitPrice;
}

interface DemonstrationTaxInput {
  readonly kind: 'DEMONSTRATION';
  readonly rate: Percentage;
}

interface CommercialLineInput {
  readonly tenantId: TenantId;
  readonly productId: string;
  readonly originalPosition: number;
  readonly quantity: Quantity;
  readonly price: PriceSnapshot;
  readonly arithmeticPolicy: PolicyReference;
  readonly tax: DemonstrationTaxInput;
}

interface CommercialLineResult {
  readonly input: CommercialLineInput;
  readonly gross: Money;
  readonly promotionDiscount: Money;
  readonly lineDiscount: Money;
  readonly documentDiscount: Money;
  readonly finalAmount: Money;
  readonly baseAmount: Money;
  readonly taxAmount: Money;
}
```

O `tenantId` é obrigatório nos dados empresariais. A futura composição obtém-o do contexto autenticado; não o aceita como autoridade por vir do cliente. A interface pura recebe um identificador já validado apenas para manter o resultado segregável. Persistência e autorização não pertencem à SM-1.

### 4.3 Portas de política

```ts
interface TaxBreakdown {
  readonly baseAmount: Money;
  readonly taxAmount: Money;
}

interface TaxBreakdownPolicy {
  readonly reference: PolicyReference;
  splitIncludedTax(finalAmount: Money, rate: Percentage): TaxBreakdown;
}

interface AllocationPart {
  readonly originalPosition: number;
  readonly weight: bigint;
}

interface AllocatedPart extends AllocationPart {
  readonly amount: Money;
}

interface AccumulatedReturnInput {
  readonly originalAmount: Money;
  readonly originalQuantity: bigint;
  readonly alreadyReturnedQuantity: bigint;
  readonly alreadyReturnedAmount: Money;
  readonly requestedQuantity: bigint;
}

interface CommercialArithmeticPolicy {
  readonly reference: PolicyReference;
  readonly taxBreakdown: TaxBreakdownPolicy;
  calculateLine(input: CommercialLineInput): CommercialLineResult;
  allocate(amount: Money, parts: readonly AllocationPart[]): readonly AllocatedPart[];
  calculateAccumulatedReturn(input: AccumulatedReturnInput): Money;
}
```

O contrato é propriedade de `commerce`. `retail-supermarket` fornecerá futuramente a política demonstrativa. `fiscal` só fornecerá políticas fiscais confirmadas. Assim, `commerce` não importa concretizações nem conhece AGT.

### 4.4 Erros de domínio

Propõe-se uma classe `CommerceDomainError` com `reason` fechado e `field` opcional. As mensagens nunca reproduzem o valor recebido. Razões mínimas:

- `invalid-decimal`, `scale-exceeded`, `out-of-range` e `arithmetic-overflow`;
- `negative-amount`, `zero-quantity`, `invalid-percentage` e `currency-mismatch`;
- `unit-not-allowed`, `precision-not-allowed`, `ambiguous-conversion` e `conversion-not-exact`;
- `empty-allocation`, `negative-weight`, `zero-total-weight` e `discount-exceeds-total`;
- `policy-mismatch`, `price-version-missing` e `mixed-policy-version`;
- `return-quantity-exceeded` e `return-amount-inconsistent`.

Erros de validação recusam a operação inteira. Não há saturação, truncagem oculta, correcção automática nem resultado parcial.

## 5. Dependências entre pacotes

Seta significa «depende de»:

```text
packages/retail-supermarket ──> packages/commerce ──> packages/shared-types
packages/fiscal ──────────────> packages/commerce

futuro packages/database ─────> packages/commerce + packages/shared-types   (SM-4)
futuro services/local-api ─────> retail-supermarket + fiscal + database     (SM-6/SM-7)
futuro packages/accounting ────> eventos/contratos de commerce              (fase própria)
```

Restrições:

- `shared-types` não depende de `commerce`;
- `commerce` não depende de `retail-supermarket`, `fiscal`, `database`, serviços ou aplicações;
- `retail-supermarket` não depende de `fiscal`; recebe uma porta de decomposição tributária;
- `fiscal` não contém UI, persistência nem regras sectoriais;
- nenhuma aplicação é importada por um pacote;
- os futuros manifestos devem usar `workspace:*` e a mesma resolução `source` já usada pelos pacotes consumidos no workspace.

## 6. Escalas e limites numéricos

### 6.1 Limites de representação

`INT64_MAX = 9 223 372 036 854 775 807`. Os limites são técnicos e não afirmam limites comerciais ou fiscais.

| Tipo | Escala | Intervalo bruto da SM-1 | Maior valor textual |
| --- | --- | --- | --- |
| `Money` | 2 | `0..INT64_MAX` cêntimos | `92233720368547758.07` AOA |
| `UnitPrice` | 4 | `0..INT64_MAX` | `922337203685477.5807` AOA/unidade |
| `Quantity(UN)` | 0 | `1..INT64_MAX` numa linha | `9223372036854775807` |
| `Quantity(KG/L)` | 3 | `1..INT64_MAX` numa linha | `9223372036854775.807` |
| `Quantity(G)` | 0 | `1..INT64_MAX` na entrada | `9223372036854775807` g |
| desconto percentual | 4 pontos percentuais | `0..1000000` | `100.0000` % |
| taxa demonstrativa | 4 pontos percentuais | `0..INT64_MAX` estrutural | restringida pela política injectada, não por hipótese legal |

Zero pode existir num resultado ou parcela, mas uma linha vendável exige quantidade e preço efectivo que produzam um montante permitido pela política. Um desconto pode levar a linha a zero; nunca a valor negativo.

### 6.2 Intermédios exactos e controlo de limites

- Preço de escala 4 por quantidade de escala 3 produz um inteiro de escala 7. O produto é calculado em `bigint` sem arredondamento.
- Percentagens e taxas são aplicadas como razões de inteiros. Nenhuma divisão inteira ocorre antes do passo de arredondamento indicado.
- Operandos públicos têm no máximo 19 algarismos brutos. Produtos e somas intermédios podem exceder 64 bits, mas são limitados pela combinação de operandos já validados; não se aceitam cadeias arbitrariamente grandes para criar `bigint`.
- O limite `int64` é verificado ao criar cada `Money`, `UnitPrice`, `Quantity` ou resultado público. Um produto exacto válido que resulte num montante final acima de `INT64_MAX` termina em `arithmetic-overflow`; nunca sofre *wrap*, saturação ou conversão para `number`.
- A soma dos totais das linhas também tem de caber em `Money`. `bigint` evita *overflow* intermédio, mas não autoriza persistir um total fora do contrato.
- Na persistência futura, `better-sqlite3` deverá ler e escrever `INTEGER` em modo de inteiros seguros, como `bigint`. A alternativa de aceitar um `number` acima de `Number.MAX_SAFE_INTEGER` fica proibida.

## 7. ARIT-DEMO-1

### 7.1 Ordem das oito operações

1. **Montante bruto da linha.** O preço efectivo é multiplicado pela quantidade de forma exacta. Se a promoção for um preço promocional, este substitui o preço unitário antes da multiplicação. O resultado é arredondado ao cêntimo por *half-up*.
2. **Promoção.** Uma promoção percentual incide no montante do passo 1 e o desconto é arredondado *half-up*. Não se acumulam preço promocional e percentagem sem uma regra sectorial explícita.
3. **Desconto de linha.** Incide no resultado do passo 2, é arredondado *half-up* e fica entre zero e o montante disponível.
4. **Desconto de documento.** É repartido pelas linhas, proporcionalmente ao resultado do passo 3, pelo maior resto. A soma das parcelas é exactamente o desconto concedido e este não pode exceder a soma dos pesos.
5. **Base e imposto por linha.** São extraídos do montante final da linha pela porta `TaxBreakdownPolicy`; `ARIT-DEMO-1` usa a variante A.
6. **Totais.** Total, base, imposto e resumo por taxa são somas dos resultados das linhas. Não há novo cálculo nem novo arredondamento ao nível do documento.
7. **Rateio por pagadores ou partes.** Usa o mesmo maior resto sobre o montante já fechado. A SM-1 testa o primitivo matemático; o fluxo de pagamento pertence a incremento posterior.
8. **Pagamento e troco.** Um pagamento não numerário não excede o valor em falta; o troco é o numerário entregue menos o valor em falta imediatamente antes desse numerário. A regra fica formalizada, mas a sua implementação operacional pertence à SM-3.

### 7.2 Arredondamento *half-up*

Para uma razão não negativa `n / d`, `d > 0`, arredondar a inteiro por *half-up* equivale a:

```text
quociente = n div d
resto = n mod d
resultado = quociente + 1, se 2 × resto >= d; caso contrário, quociente
```

Esta definição opera só sobre inteiros e distingue V-19 de *half-even*. Valores negativos não entram nos montantes da SM-1; uma futura aritmética assinada precisa de definir o sentido do empate separadamente.

### 7.3 Maior resto corrigido

Para repartir `M` cêntimos por pesos não negativos `pᵢ`, com pelo menos um peso positivo:

1. calcular a quota exacta `qᵢ = M × pᵢ / Σp`;
2. atribuir inicialmente `floor(qᵢ)` cêntimos;
3. calcular a parte fraccionária exacta `fᵢ = qᵢ - floor(qᵢ)` sem *binary64*;
4. distribuir, um por um, os cêntimos que faltam pelas **maiores partes fraccionárias**;
5. em `fᵢ` iguais, escolher a menor `originalPosition`;
6. pesos zero recebem zero e não participam no desempate.

O número de cêntimos por distribuir é menor do que o número de pesos positivos. O método conserva `Σ parcela = M`. A correcção de «maior parte truncada» para «maior parte fraccionária» é textual e não altera V-03, V-04, V-05, V-06, V-07 nem V-11; pelo contrário, torna o texto coerente com os resultados existentes.

### 7.4 Devolução pelo acumulado

Para uma componente original `L`, quantidade original `n`, quantidade antes devolvida `K`, valor antes devolvido `R` e nova quantidade `k`:

```text
novaParcela = halfUp(L × (K + k) / n) - R
```

Pré-condições: `n > 0`, `K >= 0`, `k > 0`, `K + k <= n` e `R` igual ao acumulado emitido anteriormente pela mesma política. A fórmula é aplicada separadamente ao montante final, à base e ao imposto originais. Cada componente conserva exactamente o seu total quando a linha se esgota. A aplicação deve guardar os acumulados; recalculá-los a partir de documentos incompletos é recusado.

## 8. Variante A demonstrativa e resumo por taxa

Se `L` é o montante final em cêntimos e `r` é a taxa em escala 4 de pontos percentuais, então `100 % = 1 000 000` unidades de taxa. A variante A calcula:

```text
imposto = ceil(L × r / (1 000 000 + r))
base = L - imposto
```

Para `L = 35000` e `r = 140000` (350,00 Kz; 14,0000 %), o imposto exacto antes do arredondamento é `4298,2456…` cêntimos. Por excesso, o resultado é 4 299 cêntimos (42,99 Kz), e a base é 30 701 cêntimos (307,01 Kz). A soma é exactamente 350,00 Kz.

A chave do resumo demonstrativo contém, no mínimo, a taxa exacta e a referência da política de decomposição. Para cada chave:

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
| V-01 | `3 × 0,3333`: linha fundida = 1,00; três linhas = 0,99 | Cálculo de linha e regra sectorial de fusão | — |
| V-02 | `0,755 KG × 1 299,9900 Kz/KG`: exacto 981,4924500; *half-up* = **981,49** | Obrigatória; escala 7 intermédia e arredondamento | Integração com balança na SM-2 |
| V-03 | 10,00 por três pesos iguais: 3,34 + 3,33 + 3,33 | Obrigatória; conservação e desempate | Fluxo de desconto na SM-3 |
| V-04 | 10,01 por 100,00/200,00/300,00: **1,67 + 3,34 + 5,00** | Obrigatória; ordenação pelas fracções 0,833…, 0,666…, 0,5 | Fluxo de desconto na SM-3 |
| V-05 | 0,01 por três pesos iguais: 0,01 + 0,00 + 0,00 | Obrigatória; empate pela posição original | — |
| V-06 | 100,00 por três: 33,34 + 33,33 + 33,33 | Primitivo de rateio obrigatório | Pagadores na SM-3 |
| V-07 | 100,00 por sete: 4 × 14,29 + 3 × 14,28 | Primitivo de rateio obrigatório | Pagadores na SM-3 |
| V-08 | Três linhas de 350,00: imposto 128,97; uma linha de três: 128,95 | Obrigatória; fusão e imposto por linha | — |
| V-09 | 350,00: variante A = base **307,01** + imposto **42,99** | Obrigatória; fecho exacto e proibição de 350,01 | Regra fiscal continua pendente |
| V-10 | 3 × 0,99: imposto por linha = 0,39; sobre total = 0,37 | Obrigatória; resumo por soma das linhas | — |
| V-11 | 1 590,40 por três: 530,14 + 530,13 + 530,13 | Primitivo de rateio obrigatório | Pagadores na SM-3 |
| V-12 | 1,00/3: 0,33 + 0,34 + 0,33; **0,03/5: 0,01 + 0,00 + 0,01 + 0,00 + 0,01** | Fórmula pura do acumulado, para total, base e imposto | Estado e documentos de devolução na SM-3 D2 |
| V-13 | Cartão 1 000,00 + numerário 700,00; troco 109,60 | Só contrato do passo 8; não é critério de implementação da SM-1 | Obrigatória na SM-3 |
| V-14 | Numerário 600,00 + cartão 1 000,00 recusado; 990,40 aceite | Só contrato do passo 8; não é critério de implementação da SM-1 | Obrigatória na SM-3 |
| V-15 | Varrimento 0,01…1 000,00: contagens 49 124 e 12 281 da SM-0 | Teste de propriedade da variante A e comparação com combinações proibidas | Confirmação fiscal não inferida |
| V-16 | F-17 respeita promoção → desconto de linha → desconto de documento → imposto | Núcleo numérico obrigatório, sem supervisor | Autorização e evento na SM-3/SM-6/SM-7 |
| V-17 | 1 000 × 0,10 exactos = 100,00; nunca 99,9999999999986 | Obrigatória; API não aceita `number` | — |
| V-18 | 10 × 1,99: imposto por linha = 2,50; sobre total = 2,45 | Obrigatória; resumo pela soma | — |
| V-19 | 0,125 × 1,0000 = **0,13** | Obrigatória; empate *half-up* | — |

A SM-1 pode declarar V-01 a V-12 e V-15 a V-19 aprovados quando as partes puras passarem. Não pode declarar V-13 ou V-14 aprovados antes da SM-3. Para V-06, V-07, V-11, V-12 e V-16, a aprovação na SM-1 cobre apenas o primitivo aritmético explicitado na tabela, não o fluxo operacional.

### 9.2 Vectores complementares de limites e unidades

| ID | Entrada | Resultado esperado |
| --- | --- | --- |
| N-01 | `Money` bruto `9223372036854775807n` | aceite e serializado como `92233720368547758.07`; `+1n` recusado `out-of-range` |
| N-02 | preço e quantidade no máximo; produto acima de `int64` | produto intermédio exacto em `bigint`; criação do montante final recusada `arithmetic-overflow`, sem *wrap* |
| N-03 | cadeia monetária acima de 19 algarismos brutos, expoente, vírgula, `+`, zeros à esquerda ou 3 casas | recusa determinística antes de construir um `bigint` sem limite |
| N-04 | ida e volta dos máximos por DTO e por adaptador SQLite futuro | igualdade exacta de `bigint`; nenhum `number` observado |
| U-01 | `755 G` para produto com unidade comercial `KG` | `0.755 KG`, factor exacto, mesmo inteiro bruto `755n` |
| U-02 | `0.755 KG`, `3 UN`, `1.250 L` | aceites; `3.001 UN`, `755.1 G` e precisão > 3 em `KG/L` recusadas |
| U-03 | `G → L`, `UN → KG` ou conversão sem declaração do produto | `ambiguous-conversion` ou `unit-not-allowed` |
| MR-01 | 0,02 por três pesos iguais | 0,01 + 0,01 + 0,00; dois empates resolvidos pelas posições 0 e 1 |
| P-01 | alterar preço ou política depois de criar uma linha | linha mantém `PriceSnapshot` e `PolicyReference`; nenhuma recomputação implícita |
| P-02 | linhas com versões diferentes no mesmo documento | recusa `mixed-policy-version` |

### 9.3 Testes de propriedade

- `Σ allocate(M, pesos) = M`; parcelas não negativas; peso zero recebe zero; permutar a apresentação sem mudar `originalPosition` não muda a atribuição.
- Para toda a linha demonstrativa, `baseAmount + taxAmount = finalAmount`.
- Resumos por taxa são exactamente a soma das linhas e o resumo completo soma ao documento.
- A soma das parcelas de devolução de cada componente nunca excede o original e, ao devolver toda a quantidade, é exactamente o original.
- `serialize(parse(textoNormalizado))` é canónico e `parse(serialize(valor))` preserva todos os inteiros brutos.
- Nenhuma assinatura pública monetária contém `number`; um teste de compilação deve rejeitar a passagem de `number`.

## 10. Riscos e mitigação

| Risco | Mitigação proposta |
| --- | --- |
| Perda silenciosa acima de `2^53 - 1` | `bigint` de fronteira a fronteira; modo de inteiros seguros no adaptador futuro; N-01 a N-04 |
| *Overflow* ao multiplicar preço, quantidade ou taxa | operandos limitados, intermédios exactos e verificação ao materializar cada resultado público |
| `bigint` não serializável em JSON | DTO decimal canónico em texto; proibição de números JSON no núcleo |
| Maior resto implementado pela parte truncada ou por *binary64* | ordenar fracções como razões inteiras e desempatar por `originalPosition`; V-03 a V-07, V-11 e MR-01 |
| Reordenação visual muda cêntimos | posição original imutável e separada do índice de apresentação |
| Mudança de preço ou política altera uma venda em curso | `PriceSnapshot` e `PolicyReference` fixados na linha; P-01 e P-02 |
| A demonstração ser apresentada como regra fiscal | nomes `DEMONSTRATION` e `ARIT-DEMO-1`, pacote fiscal separado, PI-07 e alternativas B/C preservadas |
| Resumo por taxa divergir das linhas | resumo exclusivamente por soma; V-10 e V-18 |
| Devoluções sucessivas criarem ou perderem cêntimos | acumulados persistidos e fórmula incremental; V-12 |
| Base, imposto e total de uma parcela de devolução terem arredondamentos individuais | conservar cada componente pelo seu próprio acumulado; a futura SM-3 deve testar também a reconciliação de cada documento de devolução e pedir decisão se a forma fiscal exigir outro rateio |
| Conversão ambígua entre unidades | só `G → KG` exacto no recorte; restantes conversões recusadas sem configuração aprovada |
| Dependência circular entre domínio e fiscalidade | porta fiscal propriedade de `commerce`; concretizações dependem do contrato, nunca o inverso |
| Entrada decimal enorme causar consumo excessivo | gramática e comprimento validados antes de `BigInt`; máximo de 19 algarismos brutos |

## 11. Critérios de aceitação da futura SM-1

A futura SM-1 só fica pronta para revisão quando cumprir todos os pontos seguintes:

1. as DP-SM0-02, 05, 06 (parte demonstrativa), 08 (parte demonstrativa) e 09 estão ratificadas numa nova entrada de `docs/decisions.md`, e existe autorização expressa para implementar a SM-1;
2. existem `commerce` e `retail-supermarket` com as responsabilidades e a direcção de dependências da §5; `fiscal` só contém a fronteira necessária, sem regra AGT presumida;
3. TypeScript `strict`, sem `any`, coerções inseguras ou `number` nas APIs exactas; nenhuma dependência nova, salvo nova decisão fundamentada;
4. preço, política, tenant e posição original ficam fixados nos resultados de linha; dados empresariais não existem sem `tenantId` validado;
5. as oito operações estão documentadas e as partes pertencentes à SM-1 estão implementadas sem arredondamentos implícitos;
6. V-01 a V-12 e V-15 a V-19 passam no âmbito puro definido na §9.1; V-13 e V-14 permanecem explicitamente pendentes da SM-3;
7. N-01 a N-04, U-01 a U-03, MR-01, P-01 e P-02 passam, além dos testes de propriedade da §9.3;
8. mutações dirigidas distinguem *half-up* de *half-even*, maior parte fraccionária de maior quota truncada, imposto por linha de imposto no total, e `bigint` de `number`;
9. nenhuma tabela, migração, persistência, *endpoint*, regra de autorização, integração de equipamento ou alteração a `apps/desktop` é incluída;
10. `git diff --check` e `pnpm.cmd check` são executados com Node da `.node-version`; falhas e repetições são registadas, sem declarar aprovado o que não correu;
11. a branch é publicada, revista por agente independente e só é integrada depois do GO expresso do responsável.

## 12. Decisões que ainda exigem aprovação do responsável

Esta tarefa recomenda, mas não aprova:

- **DP-SM0-02:** os três pacotes, as responsabilidades e o grafo de dependências;
- **DP-SM0-05:** cêntimos, `bigint`, escalas, intervalo `int64`, texto canónico, DTO em texto e erros;
- **DP-SM0-06 demonstrativa:** `ARIT-DEMO-1` versão 1, ordem, *half-up*, maior fracção, desempate e devolução pelo acumulado;
- **DP-SM0-08 demonstrativa:** preço com IVA incluído, instantâneo na linha, variante A e resumo por soma;
- **DP-SM0-09:** catálogo e precisões, incluindo `G` como unidade apenas de entrada no primeiro recorte e conversão exacta para `KG`.

Continuam fora destas cinco ratificações:

- PI-07 e a política fiscal real de arredondamento, extracção, validação e resumo;
- DP-SM0-07, taxas, códigos, isenções e vigências;
- variantes B e C, que não são eliminadas;
- pagamentos e troco operacionais (V-13/V-14), estados de devolução e documentos rectificativos;
- persistência, limites de linhas por documento, contratos de transporte externo e adaptação AGT;
- autorização da própria SM-1.

## 13. Entrega, validação e pedido de integração

### 13.1 Ficheiros no âmbito

- `docs/tasks/SM-1-D.md`: esta proposta;
- `docs/tasks/SM-0.md`: correcção textual de «maior parte truncada» para «maior parte fraccionária», sem alterar exemplos nem decisões;
- `docs/project-status.md`: registo conciso da preparação e do estado não ratificado.

`docs/decisions.md` fica inalterado.

### 13.2 Validação desta entrega

Executada em 2026-12-12, na branch `docs/sm-1-domain-decisions`:

| Verificação | Resultado |
| --- | --- |
| Runtime obrigatório | Node `v24.22.3`, igual a `.node-version`, activado apenas no processo a partir do runtime isolado já documentado; pnpm `9.15.9` |
| Conferência aritmética inteira independente | V-02 = 98 149 cêntimos; V-04 = 167/334/500; V-05 = 1/0/0; MR-01 = 1/1/0; V-09 = imposto 4 299 + base 30 701; V-12 (0,03/5) = 1/0/1/0/1; máximo monetário = `92233720368547758.07` |
| `pnpm.cmd check` | saída 0 na primeira execução válida: lint, typecheck, 38 ficheiros de teste, 2 177 aprovados + 2 falhas esperadas, 13 *builds* |
| Limpeza dos testes | 39 eventos `[kil-test-cleanup]`: 6 desistências em 5 caminhos lógicos; os 9 caminhos citados foram verificados depois e estavam ausentes |
| `docs/decisions.md` | sem alterações |
| `git diff --check` e `git diff --cached --check` | saída 0; a segunda conferência inclui o ficheiro novo no índice |

**Falha e repetição registadas.** A primeira tentativa do pequeno oráculo aritmético usou inadvertidamente o `node` do sistema (`v20.16.0`) e terminou com erro de sintaxe no comando em linha. Não conta como validação. Sem alterar o PATH global, a tentativa foi repetida com o runtime isolado `v24.22.3` e produziu todos os resultados da tabela. O `pnpm.cmd check` só foi iniciado depois de confirmar `v24.22.3` e passou; não precisou de repetição.

**Não executado:** implementação, testes de implementação, revisão independente, criação de PR e merge.

### 13.3 Descrição preparada para o pedido de integração

```text
docs: preparar decisões técnicas do núcleo comercial (SM-1-D)

Formaliza para ratificação as recomendações das DP-SM0-02, 05, 06
(parte demonstrativa), 08 (parte demonstrativa) e 09:
- contratos públicos e dependências de commerce, retail-supermarket e fiscal;
- escalas, limites, serialização e erros para aritmética exacta com bigint;
- ARIT-DEMO-1, maior resto corrigido e variante A demonstrativa;
- matriz V-01 a V-19 e vectores adicionais de limites e unidades.

Corrige na SM-0 apenas a definição textual do maior resto e actualiza o
estado do projecto. Não ratifica decisões, não autoriza a SM-1 e não inclui
código, testes de implementação, dependências, persistência, endpoints ou
alterações ao desktop.

Gate seguinte: ratificação expressa do responsável. Sem merge automático.
```
