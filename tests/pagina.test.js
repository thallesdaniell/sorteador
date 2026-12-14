'use strict';
/*
 * Contrato da página: ids e classes que app.js e o teste ponta a ponta do QA
 * (tests/e2e/qa_e2e.py) usam. Se o visual mudar e quebrar um deles, este
 * teste avisa antes do push.
 */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(raiz, 'style.css'), 'utf8');
const app = fs.readFileSync(path.join(raiz, 'app.js'), 'utf8');

const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));

test('página: ids usados pelo app.js existem no HTML', () => {
  const usados = [...app.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]);
  assert.ok(usados.length > 5);
  for (const id of usados) assert.ok(ids.has(id), 'falta #' + id);
});

test('página: ids e seletores do teste ponta a ponta continuam lá', () => {
  for (const id of ['aba-lista', 'aba-numero', 'painel-lista', 'painel-numero', 'lista', 'qtd-lista',
    'limite', 'qtd-numero', 'contagem-lista', 'aviso-lista', 'resultado']) {
    assert.ok(ids.has(id), 'falta #' + id);
  }
  // Um botão .sortear dentro de cada painel.
  for (const painel of ['painel-lista', 'painel-numero']) {
    const ini = html.indexOf('id="' + painel + '"');
    const fim = html.indexOf('</form>', ini);
    assert.match(html.slice(ini, fim), /class="sortear"/, painel + ' sem .sortear');
  }
  assert.match(html, /placeholder="Ex\.:/);
  assert.match(html, /O resultado aparece aqui\./);
  assert.match(app, /'resultado erro'/, 'erro precisa marcar #resultado com a classe erro');
  assert.match(app, /className = 'valor'/);
});

test('página: um nome de campo por controle e rótulo para cada um', () => {
  for (const id of ['lista', 'qtd-lista', 'limite', 'qtd-numero']) {
    assert.match(html, new RegExp('<label for="' + id + '"'), 'sem label para #' + id);
    assert.match(html, new RegExp('id="' + id + '" name="'), 'sem name em #' + id);
  }
});

test('página: sem zoom bloqueado, foco visível e movimento reduzido respeitado', () => {
  assert.doesNotMatch(html, /user-scalable=no|maximum-scale=1/);
  assert.match(css, /:focus-visible\s*\{\s*outline: 3px solid/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(css, /transition:\s*all/);
  // Uma fonte só, servida pelo próprio site: nada de outro domínio.
  assert.doesNotMatch(html + css, /fonts\.googleapis|fonts\.gstatic|https?:\/\/[^"')\s]+\.woff2?/i, 'sem fonte externa');
});

test('página: fonte dos títulos local, leve, com swap e fallback do sistema', () => {
  const faces = [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]);
  assert.equal(faces.length, 1, 'uma família só');
  assert.match(faces[0], /font-display:\s*swap/);
  const arq = faces[0].match(/url\("([^"]+\.woff2)"\)/)[1];
  const tamanho = fs.statSync(path.join(raiz, arq)).size;
  assert.ok(tamanho < 40 * 1024, arq + ' tem ' + tamanho + ' bytes');
  assert.ok(fs.existsSync(path.join(raiz, 'fontes', 'OFL.txt')), 'licença da fonte junto');
  assert.match(css, /--fonte:\s*system-ui/, 'corpo com a fonte do sistema');
  assert.match(css, /--fonte-titulo:\s*"Outfit",[^;]*var\(--fonte\)/, 'fallback do sistema nos títulos');
});

test('página: trocar só o #hash troca a aba (hashchange)', () => {
  assert.match(app, /addEventListener\('hashchange',/);
  assert.match(app, /S\.abaDoHash\(location\.hash\)/);
});

// Paleta e escala: variáveis obrigatórias e contraste AA medido a partir do CSS.
// Variáveis com cor direta (#rrggbb) ou apontando para outra (var(--x)).
const brutas = Object.fromEntries([...css.matchAll(/(--[a-z0-9-]+):\s*(#[0-9a-f]{6}\b|var\(--[a-z0-9-]+\))/gi)].map((m) => [m[1], m[2]]));
function resolver(nome, n = 0) {
  const v = brutas[nome];
  if (!v || n > 5) return undefined;
  const ref = v.match(/^var\((--[a-z0-9-]+)\)$/);
  return ref ? resolver(ref[1], n + 1) : v.toLowerCase();
}
const vars = Object.fromEntries(Object.keys(brutas).map((k) => [k, resolver(k)]));

function luminancia(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contraste(a, b) {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('estilo: variáveis de cor, tipografia e espaço existem', () => {
  for (const v of ['--cor-menta', '--cor-meia-noite', '--cor-coral', '--cor-primaria', '--cor-destaque', '--cor-fundo',
    '--cor-cartao', '--cor-texto', '--cor-erro', '--cor-aviso', '--cor-palco', '--cor-borda']) {
    assert.ok(vars[v], 'falta ' + v);
  }
  for (const v of ['--tipo-12', '--tipo-14', '--tipo-16', '--tipo-24', '--tipo-48', '--tipo-72', '--esp-1', '--esp-4', '--esp-8',
    '--fonte', '--fonte-titulo', '--raio-3', '--vao']) {
    assert.match(css, new RegExp(v + ':'), 'falta ' + v);
  }
  assert.match(css, /button:disabled/, 'sem estado desabilitado');
});

test('estilo: paleta 60/30/10 da referência', () => {
  assert.equal(vars['--cor-menta'], '#cfe8e1');
  assert.equal(vars['--cor-meia-noite'], '#002742');
  assert.equal(vars['--cor-coral'], '#fd6e6e');
  assert.equal(vars['--cor-cartao'], vars['--cor-menta'], 'cartões em menta');
  assert.equal(vars['--cor-texto'], vars['--cor-meia-noite'], 'texto em meia-noite');
  assert.equal(vars['--cor-palco'], vars['--cor-meia-noite'], 'cartão escuro em meia-noite');
  assert.equal(vars['--cor-primaria'], vars['--cor-coral'], 'Sortear em coral');
  assert.equal(vars['--cor-destaque'], vars['--cor-coral'], 'vencedores em coral');
  // Por que o texto do botão não é branco:
  assert.ok(contraste('#ffffff', vars['--cor-coral']) < 4.5, 'branco sobre coral não passa AA');
  assert.equal(vars['--cor-primaria-texto'], vars['--cor-meia-noite']);
});

test('estilo: contraste AA nos pares de texto e de controle', () => {
  const pares = [
    // texto normal: 4,5:1
    ['--cor-texto', '--cor-fundo', 4.5], ['--cor-texto', '--cor-cartao', 4.5], ['--cor-texto', '--cor-superficie', 4.5],
    ['--cor-texto-suave', '--cor-cartao', 4.5], ['--cor-texto-suave', '--cor-trilho', 4.5],
    ['--cor-texto-suave', '--cor-fundo', 4.5], ['--cor-placeholder', '--cor-superficie', 4.5],
    ['--cor-primaria-texto', '--cor-primaria', 4.5], ['--cor-primaria-texto', '--cor-primaria-hover', 4.5],
    ['--cor-menta', '--cor-meia-noite', 4.5], // aba ativa, botão +, chip de posição
    ['--cor-palco-texto', '--cor-palco', 4.5], ['--cor-palco-suave', '--cor-palco', 4.5],
    ['--cor-destaque', '--cor-palco', 4.5], // vencedores em coral no cartão escuro
    ['--cor-aviso-fundo', '--cor-palco', 4.5], // aviso de repetidos dentro do resultado
    ['--cor-erro', '--cor-erro-fundo', 4.5], ['--cor-aviso', '--cor-aviso-fundo', 4.5],
    // contornos e foco: 3:1
    ['--cor-borda', '--cor-superficie', 3], ['--cor-borda', '--cor-cartao', 3],
    ['--cor-foco', '--cor-cartao', 3], ['--cor-foco', '--cor-fundo', 3], ['--cor-foco-palco', '--cor-palco', 3],
    ['--cor-primaria-sombra', '--cor-cartao', 1]
  ];
  for (const [a, b, min] of pares) {
    assert.ok(vars[a] && vars[b], 'falta ' + (vars[a] ? b : a));
    const r = contraste(vars[a], vars[b]);
    assert.ok(r >= min, `${a} sobre ${b}: ${r.toFixed(2)} < ${min}`);
  }
});
