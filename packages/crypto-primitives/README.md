# `@kil/crypto-primitives`

Biblioteca pura e isolada de primitivas criptográficas do perfil E1. A superfície
pública está limitada à exportação `.` do manifesto; submódulos e auxiliares não
são API pública.

Desde a CRYPTO-P1 (S1–S6, integrada na `main` e ratificada pela D-280) o pacote exporta Base64url estrito, instantes E1 canónicos,
parsing JSON estrito, cópia/validação I-JSON, canonicalização JCS RFC 8785,
SHA-256, os digests separados nos domínios S, T e V e verificação Ed25519
destacada. O
parser opera sobre bytes, detecta duplicados antes de construir objectos e aplica
limites explícitos de tamanho e profundidade. `canonicalize` é usado apenas em
testes diferenciais; não integra o grafo de produção. SHA-256 usa apenas a
primitiva nativa `node:crypto` e recebe sempre bytes explícitos.

`verifyEd25519({ publicKey, message, signature })` recebe `Uint8Array` com chave
de 32 bytes, mensagem original e assinatura de 64 bytes. Devolve `true` apenas
para Ed25519 puro com A e R canónicos, não identidade e no subgrupo primo,
S inferior à ordem e a equação directa satisfeita. O chamador define o limite
da mensagem e fornece a chave pública e os bytes exactos a verificar.

`libsodium-wrappers-sumo` é dependência de desenvolvimento e serve apenas de
oráculo independente nos testes diferenciais Ed25519. Não integra o grafo de
produção nem a API.

O pacote não acede a aplicações, serviços, persistência, Electron, rede, sistema
de ficheiros, relógio, ambiente, autenticação, autorização ou contexto empresarial.

Estado (D-280): sem consumidores; uso operacional e homologação criptográfica
externa continuam bloqueados. Não há garantia de tempo constante. A política
numérica do parser ainda não está ratificada.

Política numérica (D-283, 2026-12-06, PD-109-I; substitui a frase anterior a
partir do merge): `parseStrictJson` aceita um número só se o seu valor decimal
exacto for o do texto que o JCS escreve para o binary64 resultante. Grafias do
mesmo decimal (`1E21`, `1e+21`, `10e20`, `4.50`) dão os mesmos bytes JCS.
Recusa com `JSON_NOT_IJSON` o *overflow*, o *underflow*, o zero negativo textual
e qualquer arredondamento silencioso, incluindo grafias exactas de um binary64
que o JCS reescreveria (`18446744073709551616`, a expansão exacta de `0.1`). O
parser é **de perfil**, mais estrito que o I-JSON: os emissores devem usar a
forma numérica mais curta (ECMAScript/JCS, Ryu, `repr`), e `%.17g` não serve.
Contadores, identificadores e valores monetários são strings nos contratos
(D-1 a D-3 da PD-109). O canonicalizador e `assertIJsonValue` não mudam: o
`-0` em memória continua aceite e é serializado como `0`.
