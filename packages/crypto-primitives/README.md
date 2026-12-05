# `@kil/crypto-primitives`

Biblioteca pura e isolada de primitivas criptográficas do perfil E1. A superfície
pública está limitada à exportação `.` do manifesto; submódulos e auxiliares não
são API pública.

No checkpoint P1-S3 o pacote exporta Base64url estrito, instantes E1 canónicos,
parsing JSON estrito, cópia/validação I-JSON e canonicalização JCS RFC 8785. O
parser opera sobre bytes, detecta duplicados antes de construir objectos e aplica
limites explícitos de tamanho e profundidade. `canonicalize` é usado apenas em
testes diferenciais; não integra o grafo de produção.

O pacote não acede a aplicações, serviços, persistência, Electron, rede, sistema
de ficheiros, relógio, ambiente, autenticação, autorização ou contexto empresarial.
