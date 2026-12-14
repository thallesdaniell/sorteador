'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../sorteio.js');

const M = S.MENSAGENS;

// Qui-quadrado de contagens contra a distribuição uniforme.
function quiQuadrado(contagens, esperado) {
  return contagens.reduce((soma, c) => soma + ((c - esperado) ** 2) / esperado, 0);
}

test('limparLista: tira espaços das pontas e ignora linhas em branco', () => {
  const texto = '  Ana  \n\n\tBruno\r\n   \r\nCarla Souza  \r\n\n';
  assert.deepEqual(S.limparLista(texto), ['Ana', 'Bruno', 'Carla Souza']);
});

test('limparLista: texto vazio, só espaços ou nulo vira lista vazia', () => {
  assert.deepEqual(S.limparLista(''), []);
  assert.deepEqual(S.limparLista('   \n\t\n  '), []);
  assert.deepEqual(S.limparLista(null), []);
  assert.deepEqual(S.limparLista(undefined), []);
});

test('sortearDaLista: nunca repete vencedor (muitas rodadas)', () => {
  const nomes = ['Ana', 'Bruno', 'Carla', 'Davi', 'Eva', 'Fábio', 'Gil'];
  const texto = nomes.join('\n');
  for (let i = 0; i < 20000; i++) {
    const qtd = (i % 5) + 1;
    const r = S.sortearDaLista(texto, qtd);
    assert.equal(r.ok, true);
    assert.equal(r.resultado.length, qtd);
    assert.equal(new Set(r.resultado).size, qtd, 'vencedor repetido: ' + r.resultado);
    for (const v of r.resultado) assert.ok(nomes.includes(v));
  }
});

test('sortearDaLista: sorteia só itens limpos da lista', () => {
  const r = S.sortearDaLista('  Ana \n\n  Bruno  \n', 2);
  assert.equal(r.ok, true);
  assert.deepEqual([...r.resultado].sort(), ['Ana', 'Bruno']);
  assert.equal(r.total, 2);
});

test('sortearDaLista: quantidade igual ao tamanho da lista devolve todos', () => {
  for (let i = 0; i < 1000; i++) {
    const r = S.sortearDaLista('a\nb\nc', '3');
    assert.equal(r.ok, true);
    assert.deepEqual([...r.resultado].sort(), ['a', 'b', 'c']);
  }
});

test('sortearNumeros: nunca repete e fica entre 1 e o limite (muitas rodadas)', () => {
  for (let i = 0; i < 20000; i++) {
    const limite = (i % 1000) + 1;
    const qtd = Math.min((i % 5) + 1, limite);
    const r = S.sortearNumeros(limite, qtd);
    assert.equal(r.ok, true);
    assert.equal(r.resultado.length, qtd);
    assert.equal(new Set(r.resultado).size, qtd, 'número repetido: ' + r.resultado);
    for (const n of r.resultado) {
      assert.ok(Number.isInteger(n) && n >= 1 && n <= limite, n + ' fora de 1..' + limite);
    }
  }
});

test('sortearNumeros: extremos do intervalo (limite 1 e 1000)', () => {
  assert.deepEqual(S.sortearNumeros(1, 1).resultado, [1]);
  assert.deepEqual(S.sortearNumeros('1', '1').resultado, [1]);
  const vistos = new Set();
  for (let i = 0; i < 20000; i++) vistos.add(S.sortearNumeros(1000, 5).resultado[0]);
  // 20 mil sorteios cobrem praticamente todos os 1000 números.
  assert.ok(vistos.size > 990, 'só ' + vistos.size + ' números distintos');
  for (const n of vistos) assert.ok(n >= 1 && n <= 1000);
});

test('sortearNumeros: aceita texto de campo com espaços nas pontas', () => {
  const r = S.sortearNumeros(' 10 ', ' 3 ');
  assert.equal(r.ok, true);
  assert.equal(r.resultado.length, 3);
});

test('erro: lista vazia (vazia, só espaços, nula)', () => {
  for (const texto of ['', '   ', '\n\n  \n', null, undefined]) {
    assert.deepEqual(S.sortearDaLista(texto, 1), { ok: false, erro: M.listaVazia });
  }
});

test('erro: limite vazio', () => {
  for (const limite of ['', '   ', null, undefined]) {
    assert.deepEqual(S.sortearNumeros(limite, 1), { ok: false, erro: M.limiteVazio });
  }
});

test('erro: limite não inteiro', () => {
  for (const limite of ['abc', '10.5', '10,5', '1e3', '5a', 10.5, NaN, Infinity, '0x10']) {
    assert.deepEqual(S.sortearNumeros(limite, 1), { ok: false, erro: M.limiteNaoInteiro }, String(limite));
  }
});

test('erro: limite fora de 1 a 1000', () => {
  for (const limite of [0, -1, '-5', 1001, '1001', 99999]) {
    assert.deepEqual(S.sortearNumeros(limite, 1), { ok: false, erro: M.limiteForaDaFaixa }, String(limite));
  }
});

test('erro: quantidade fora de 1 a 5 (lista e número)', () => {
  for (const qtd of [0, -1, 6, '6', '10', '2.5', 2.5, 'dois', NaN]) {
    assert.deepEqual(S.sortearDaLista('a\nb\nc\nd\ne\nf\ng', qtd), { ok: false, erro: M.qtdInvalida }, String(qtd));
    assert.deepEqual(S.sortearNumeros(100, qtd), { ok: false, erro: M.qtdInvalida }, String(qtd));
  }
  for (const qtd of ['', '  ', null, undefined]) {
    assert.deepEqual(S.sortearDaLista('a\nb', qtd), { ok: false, erro: M.qtdVazia });
    assert.deepEqual(S.sortearNumeros(100, qtd), { ok: false, erro: M.qtdVazia });
  }
});

test('erro: mais vencedores que itens na lista', () => {
  const r = S.sortearDaLista('Ana\n\n  \nBruno', 3);
  assert.equal(r.ok, false);
  assert.equal(r.erro, M.qtdMaiorQueLista(3, 2));
  assert.match(r.erro, /3 vencedores.*só 2 itens/);
  assert.match(S.sortearDaLista('Ana', 2).erro, /só 1 item\./);
});

test('erro: mais números que o intervalo', () => {
  const r = S.sortearNumeros(3, 4);
  assert.equal(r.ok, false);
  assert.equal(r.erro, M.qtdMaiorQueIntervalo(4, 3));
  assert.match(r.erro, /4 números.*de 1 a 3/);
  assert.match(S.sortearNumeros(1, 2).erro, /só existe 1 número/);
});

test('erro: nenhuma entrada inválida lança exceção', () => {
  const lixo = [undefined, null, '', ' ', 'x', {}, [], NaN, -Infinity, true, 1e400];
  for (const a of lixo) {
    for (const b of lixo) {
      assert.doesNotThrow(() => S.sortearDaLista(a, b));
      assert.doesNotThrow(() => S.sortearNumeros(a, b));
    }
  }
});

test('rejection sampling: descarta valores do resto final de 2^32', () => {
  // Para n = 3, 2^32 % 3 = 1, então só o valor 2^32 - 1 deve ser rejeitado.
  const sequencia = [4294967295, 4294967295, 7];
  let chamadas = 0;
  const fonte = () => sequencia[chamadas++];
  assert.equal(S.inteiroAleatorio(3, fonte), 7 % 3);
  assert.equal(chamadas, 3);

  // O maior valor aceito (2^32 - 2) passa direto.
  chamadas = 0;
  assert.equal(S.inteiroAleatorio(3, () => { chamadas++; return 4294967294; }), 4294967294 % 3);
  assert.equal(chamadas, 1);
});

test('inteiroAleatorio: n inválido é erro de programação', () => {
  assert.throws(() => S.inteiroAleatorio(0), RangeError);
  assert.throws(() => S.inteiroAleatorio(1.5), RangeError);
});

// Testes estatísticos. Limiares escolhidos para p < 1e-5: um teste correto
// falha por azar menos de uma vez em cem mil execuções.

test('distribuição: cada número de 1 a 10 sai com a mesma frequência', () => {
  const N = 100000;
  const contagens = new Array(10).fill(0);
  for (let i = 0; i < N; i++) contagens[S.sortearNumeros(10, 1).resultado[0] - 1]++;
  const chi2 = quiQuadrado(contagens, N / 10);
  // 9 graus de liberdade: p = 1e-5 em ~ 39,3
  assert.ok(chi2 < 39.3, 'qui-quadrado ' + chi2.toFixed(2) + ' contagens ' + contagens);
});

test('distribuição: com 3 vencedores de 7 itens, cada item ganha com a mesma frequência', () => {
  const N = 60000;
  const nomes = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
  const contagens = Object.fromEntries(nomes.map((n) => [n, 0]));
  for (let i = 0; i < N; i++) {
    for (const v of S.sortearDaLista(nomes.join('\n'), 3).resultado) contagens[v]++;
  }
  const chi2 = quiQuadrado(Object.values(contagens), (N * 3) / 7);
  // 6 graus de liberdade: p = 1e-5 em ~ 33,1 (conservador, as escolhas de uma rodada não são independentes)
  assert.ok(chi2 < 33.1, 'qui-quadrado ' + chi2.toFixed(2) + ' ' + JSON.stringify(contagens));
});

test('distribuição: as 120 ordens de 5 números de 1 a 5 saem com a mesma frequência', () => {
  const N = 120000;
  const contagens = new Map();
  for (let i = 0; i < N; i++) {
    const chave = S.sortearNumeros(5, 5).resultado.join('');
    contagens.set(chave, (contagens.get(chave) || 0) + 1);
  }
  assert.equal(contagens.size, 120);
  const chi2 = quiQuadrado([...contagens.values()], N / 120);
  // 119 graus de liberdade: p = 1e-5 em ~ 198
  assert.ok(chi2 < 198, 'qui-quadrado ' + chi2.toFixed(2));
});

test('distribuição: limite que não divide 2^32 (1000) não favorece números baixos', () => {
  const N = 200000;
  let baixos = 0;
  for (let i = 0; i < N; i++) if (S.sortearNumeros(1000, 1).resultado[0] <= 500) baixos++;
  // Esperado 50%; desvio padrão ~ 0,11%. Aceita até ~ 4,5 desvios.
  const proporcao = baixos / N;
  assert.ok(Math.abs(proporcao - 0.5) < 0.005, 'proporção de 1..500: ' + proporcao);
});
