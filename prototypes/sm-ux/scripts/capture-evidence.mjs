/*
 * SM-UX — captura da evidência visual com o Microsoft Edge sem interface (Windows).
 *
 *   node prototypes/sm-ux/scripts/capture-evidence.mjs [pasta-de-saída]
 *
 * - Abre index.html a partir do disco (file://) com cada pré-definição «ev-*».
 * - Usa um perfil temporário próprio, com nome identificável, criado em os.tmpdir() e
 *   removido no fim só depois de confirmar o caminho literal (AGENTS.md, D-128).
 * - Não usa rede: a página tem connect-src 'none'.
 * - EDGE_PATH pode indicar outro executável Chromium.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(process.argv[2] || join(ROOT, 'evidence'));

const candidates = [
  process.env.EDGE_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
].filter(Boolean);
const edge = candidates.find((p) => existsSync(p));
if (!edge) {
  console.error('Microsoft Edge não encontrado. Defina EDGE_PATH.');
  process.exit(1);
}

/** [ficheiro, pré-definição, largura, altura] */
const SHOTS = [
  ['01-visao-geral', 'ev-painel', 1440, 900],
  ['02-empresa-cliente', 'ev-empresa', 1440, 1000],
  ['03-empresa-loja02-telefone', 'ev-empresa-loja02', 1440, 1000],
  ['04-produtos-lista', 'ev-produtos', 1440, 900],
  ['05-produtos-estado-vazio', 'ev-produtos-vazio', 1440, 700],
  ['06-produto-por-peso', 'ev-produto-banana', 1440, 900],
  ['07-balanca-etiqueta', 'ev-balanca', 1440, 1100],
  ['08-balanca-instavel', 'ev-balanca-instavel', 1440, 900],
  ['09-pos-autenticacao-erro', 'ev-pos-login-erro', 1440, 900],
  ['10-pos-abertura-fundo', 'ev-pos-fundo', 1440, 900],
  ['11-pos-carrinho-vazio', 'ev-pos-vazio', 1440, 900],
  ['12-pos-venda-f07', 'ev-pos-carrinho', 1440, 900],
  ['13-pos-etiqueta-invalida', 'ev-pos-erro', 1440, 900],
  ['14-pos-f18-sem-saldo', 'ev-pos-f18', 1440, 900],
  ['15-pos-pesquisa', 'ev-pesquisa', 1440, 900],
  ['16-supervisor-credencial-no-posto', 'ev-supervisor', 1440, 900],
  ['17-supervisor-outro-posto', 'ev-supervisor-remoto', 1440, 900],
  ['18-descontos-f17', 'ev-desconto-final', 1440, 900],
  ['19-pagamento-numerario-troco', 'ev-troco', 1440, 900],
  ['20-pagamento-misto', 'ev-pagamento-misto', 1440, 900],
  ['21-pagamento-tpa-incerto', 'ev-pagamento-incerto', 1440, 900],
  ['22-varios-pagadores', 'ev-varios-pagadores', 1440, 900],
  ['23-divisao-por-artigos', 'ev-dividir', 1440, 900],
  ['24-divisao-por-valores-inactiva', 'ev-dividir-valores', 1440, 900],
  ['25-documento-f07', 'ev-documento', 1440, 1100],
  ['26-documento-f17-descontos', 'ev-documento-f17', 1440, 1200],
  ['27-fecho-divergencia', 'ev-fecho', 1440, 900],
  ['28-relatorio-fecho', 'ev-relatorio', 1440, 1300],
  ['29-f16-outra-empresa', 'ev-f16', 1440, 900],
  ['30-f16-documento-nao-encontrado', 'ev-f16-doc', 1440, 800],
  ['31-stock-f18-saldo-inicial', 'ev-stock-f18', 1440, 900],
  ['32-cenarios', 'ev-cenarios', 1440, 1700],
  ['33-guia-visual', 'ev-guia', 1440, 1500],
  ['34-sobre-licenca', 'ev-sobre', 1440, 800],
  ['35-pos-venda-1280x720', 'ev-pos-carrinho', 1280, 720],
  // SM-UX-R1 (UXM-03, UXM-02, UXM-06): faixa do cenário no POS, recolhida e aberta, com o total
  // e o «Pagar» visíveis; diálogo do supervisor com controlos de 44 px.
  ['36-cenario-f06-guia-recolhido-1366x768', 'ev-cenario-f06', 1366, 768],
  ['37-cenario-f07-guia-aberto-1366x768', 'ev-cenario-f07-guia', 1366, 768],
  ['38-cenario-f17-guia-aberto-1280x720', 'ev-cenario-f17-guia', 1280, 720],
  ['39-cenario-f07-guia-aberto-1920x1080', 'ev-cenario-f07-guia', 1920, 1080],
  ['40-supervisor-dialogo-1280x720', 'ev-supervisor', 1280, 720],
];

mkdirSync(OUT, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'kil-smux-evidence-'));
console.log('Perfil temporário criado: ' + profile);
const page = pathToFileURL(join(ROOT, 'index.html')).href;
let failures = 0;

try {
  for (const [name, preset, width, height] of SHOTS) {
    const file = join(OUT, name + '.png');
    try {
      execFileSync(
        edge,
        [
          '--headless=new',
          '--disable-gpu',
          '--hide-scrollbars',
          '--no-first-run',
          '--no-default-browser-check',
          '--disable-extensions',
          '--user-data-dir=' + profile,
          '--window-size=' + width + ',' + height,
          '--virtual-time-budget=3000',
          '--screenshot=' + file,
          page + '#/painel?preset=' + preset,
        ],
        { stdio: 'ignore', timeout: 60000 },
      );
      console.log(name + '.png ' + statSync(file).size + ' bytes');
    } catch (e) {
      failures += 1;
      console.error('Falhou ' + name + ': ' + e.message);
    }
  }
} finally {
  const base = tmpdir();
  if (profile.startsWith(join(base, 'kil-smux-evidence-')) && existsSync(profile)) {
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
    console.log(existsSync(profile) ? 'AVISO: perfil temporário não removido: ' + profile : 'Perfil temporário removido: ' + profile);
  }
}
process.exitCode = failures ? 1 : 0;
