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
  assert.doesNotMatch(html, /fonts\.googleapis|<link[^>]+font/i, 'sem fonte externa');
});
