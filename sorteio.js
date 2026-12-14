/*
 * Lógica do sorteador: validação e sorteio sem repetição.
 *
 * Script clássico (não ES module) para funcionar aberto direto do disco
 * (file://) no navegador, onde vira `window.Sorteio`, e também no Node via
 * `require('./sorteio.js')`, usado pelos testes.
 *
 * Aleatoriedade: crypto.getRandomValues, com rejection sampling para não ter
 * viés de módulo e Fisher-Yates parcial para nunca repetir um vencedor.
 */
(function (raiz, fabrica) {
  var api = fabrica();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    raiz.Sorteio = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var LIMITE_MIN = 1;
  var LIMITE_MAX = 1000;
  var QTD_MIN = 1;
  var QTD_MAX = 5;
  var DOIS_A_32 = 4294967296; // 2^32

  var MENSAGENS = {
    listaVazia: 'A lista está vazia. Escreva ou cole pelo menos um item, um por linha.',
    limiteVazio: 'Informe o número máximo do sorteio (de 1 a 1000).',
    limiteNaoInteiro: 'O número máximo precisa ser um número inteiro de 1 a 1000, como 100, 1000 ou 1.000. ' +
      'Valores com casas decimais, como 1.5 ou 10,5, não valem.',
    limiteForaDaFaixa: 'O número máximo precisa estar entre 1 e 1000.',
    limiteZeroComPonto: function (texto) {
      return '“' + texto + '” parece um número decimal, não um inteiro. ' +
        'O ponto só vale como separador de milhar, como em 1.000. ' +
        'Escreva o número sem o zero e sem o ponto, por exemplo 500.';
    },
    qtdVazia: 'Informe quantos sortear (de 1 a 5).',
    qtdInvalida: 'A quantidade precisa ser um número inteiro de 1 a 5.',
    qtdMaiorQueLista: function (qtd, total, repetidos) {
      return 'Você pediu ' + qtd + ' vencedores, mas a lista tem só ' + total +
        (total === 1 ? ' item' : ' itens') +
        (repetidos > 0
          ? (total === 1 ? ' diferente' : ' diferentes') + ' (as linhas repetidas não contam)'
          : '') +
        '. Diminua a quantidade ou adicione itens.';
    },
    /*
     * Aviso de linhas repetidas removidas. `linhas` é quantas linhas saíram;
     * `nomes` são os itens que tinham repetição, na grafia mantida.
     */
    repetidosRemovidos: function (linhas, nomes) {
      var MOSTRAR = 5;
      var lista = nomes.slice(0, MOSTRAR).join(', ');
      if (nomes.length > MOSTRAR) lista += ' e mais ' + (nomes.length - MOSTRAR);
      return linhas === 1
        ? '1 linha repetida removida: ' + lista
        : linhas + ' linhas repetidas removidas: ' + lista;
    },
    qtdMaiorQueIntervalo: function (qtd, limite) {
      return 'Você pediu ' + qtd + ' números, mas de 1 a ' + limite + ' só existe' +
        (limite === 1 ? ' 1 número' : 'm ' + limite + ' números') +
        '. Diminua a quantidade ou aumente o número máximo.';
    }
  };

  function fonteCripto() {
    var c = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
    if (!c || typeof c.getRandomValues !== 'function') {
      // Node antigo sem globalThis.crypto.
      c = require('crypto').webcrypto;
    }
    var buf = new Uint32Array(1);
    return function () {
      c.getRandomValues(buf);
      return buf[0];
    };
  }

  var fontePadrao = null;

  /*
   * Inteiro uniforme em [0, n). `fonte` devolve inteiros uniformes de 32 bits;
   * por padrão, crypto.getRandomValues. Valores no "resto" final do intervalo
   * de 2^32 são descartados (rejection sampling) para que cada resultado tenha
   * exatamente a mesma chance.
   */
  function inteiroAleatorio(n, fonte) {
    if (!Number.isInteger(n) || n < 1 || n > DOIS_A_32) {
      throw new RangeError('n precisa ser inteiro entre 1 e 2^32');
    }
    if (!fonte) {
      fontePadrao = fontePadrao || fonteCripto();
      fonte = fontePadrao;
    }
    var teto = DOIS_A_32 - (DOIS_A_32 % n); // maior múltiplo de n <= 2^32
    var x;
    do {
      x = fonte();
    } while (x >= teto);
    return x % n;
  }

  /*
   * Escolhe k índices distintos de [0, n) com Fisher-Yates parcial:
   * embaralha só as k primeiras posições. A ordem do resultado é a ordem
   * do sorteio (1º, 2º, ...).
   */
  function sortearIndices(n, k, fonte) {
    var idx = new Array(n);
    for (var i = 0; i < n; i++) idx[i] = i;
    for (var j = 0; j < k; j++) {
      var r = j + inteiroAleatorio(n - j, fonte);
      var tmp = idx[j];
      idx[j] = idx[r];
      idx[r] = tmp;
    }
    return idx.slice(0, k);
  }

  /* Uma linha por item; tira espaços das pontas e ignora linhas em branco. */
  function limparLista(texto) {
    if (texto == null) return [];
    return String(texto)
      .split(/\r\n|\r|\n/)
      .map(function (linha) { return linha.trim(); })
      .filter(function (linha) { return linha.length > 0; });
  }

  /*
   * Chave para comparar itens sem diferenciar maiúsculas de minúsculas:
   * normaliza acentos para a mesma forma Unicode (NFC) e usa as regras de
   * caixa do português. "ANA", "ana" e "Ana" viram a mesma chave; "Fábio" e
   * "Fabio" continuam diferentes.
   */
  function chaveDeComparacao(item) {
    var s = String(item);
    if (typeof s.normalize === 'function') s = s.normalize('NFC');
    return s.toLocaleLowerCase('pt-BR');
  }

  /*
   * Limpa a lista e remove linhas repetidas (sem diferenciar maiúsculas de
   * minúsculas), mantendo a grafia e a posição da primeira ocorrência.
   * Devolve { itens, linhasRepetidas, nomesRepetidos, aviso }; `aviso` é null
   * quando nada foi removido.
   */
  function analisarLista(texto) {
    var vistos = new Map(); // chave -> { item: grafia mantida, repetido }
    var itens = [];
    var linhasRepetidas = 0;
    var nomesRepetidos = [];
    limparLista(texto).forEach(function (item) {
      var chave = chaveDeComparacao(item);
      var primeiro = vistos.get(chave);
      if (!primeiro) {
        vistos.set(chave, { item: item, repetido: false });
        itens.push(item);
        return;
      }
      linhasRepetidas++;
      if (!primeiro.repetido) {
        primeiro.repetido = true;
        nomesRepetidos.push(primeiro.item);
      }
    });
    return {
      itens: itens,
      linhasRepetidas: linhasRepetidas,
      nomesRepetidos: nomesRepetidos,
      aviso: linhasRepetidas > 0 ? MENSAGENS.repetidosRemovidos(linhasRepetidas, nomesRepetidos) : null
    };
  }

  /*
   * Lê um inteiro vindo de um campo de formulário (string) ou já como número.
   * Devolve { vazio: true }, { invalido: true } ou { valor: n }.
   */
  function lerInteiro(entrada) {
    if (entrada == null) return { vazio: true };
    if (typeof entrada === 'number') {
      if (!Number.isFinite(entrada)) return { invalido: true };
      return Number.isInteger(entrada) ? { valor: entrada } : { invalido: true };
    }
    var s = String(entrada).trim();
    if (s === '') return { vazio: true };
    // "0.500" ou "00.100": zero na frente do ponto lê como decimal (meio),
    // não como milhar. Não vira 500 calado: é recusado com aviso próprio.
    if (/^[+-]?0+\.\d+$/.test(s)) return { invalido: true, zeroComPonto: true, texto: s };
    // Aceita ponto como separador de milhar ("1.000", "12.345"), só em grupos
    // de três dígitos. "1.5" e "10.5" são ambíguos (parecem decimais) e
    // continuam inválidos, assim como vírgula, letras e notação científica.
    if (/^[+-]?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    else if (!/^[+-]?\d+$/.test(s)) return { invalido: true };
    var n = Number(s);
    return Number.isSafeInteger(n) ? { valor: n } : { invalido: true };
  }

  function validarQuantidade(entrada) {
    var q = lerInteiro(entrada);
    if (q.vazio) return { erro: MENSAGENS.qtdVazia };
    if (q.invalido || q.valor < QTD_MIN || q.valor > QTD_MAX) {
      return { erro: MENSAGENS.qtdInvalida };
    }
    return { valor: q.valor };
  }

  function falha(mensagem) {
    return { ok: false, erro: mensagem };
  }

  /*
   * Sorteia `quantidade` itens distintos de uma lista em texto. Linhas
   * repetidas (sem diferenciar maiúsculas) são removidas antes, então um mesmo
   * nome nunca sai duas vezes.
   * Devolve { ok: true, resultado: [...], total, aviso } ou { ok: false, erro }.
   * `total` conta só itens diferentes; `aviso` diz quais linhas repetidas
   * foram removidas (ou é null). Nunca lança erro para entrada do usuário.
   */
  function sortearDaLista(texto, quantidade, fonte) {
    var a = analisarLista(texto);
    var itens = a.itens;
    if (itens.length === 0) return falha(MENSAGENS.listaVazia);
    var q = validarQuantidade(quantidade);
    if (q.erro) return falha(q.erro);
    if (q.valor > itens.length) {
      return falha(MENSAGENS.qtdMaiorQueLista(q.valor, itens.length, a.linhasRepetidas));
    }
    var escolhidos = sortearIndices(itens.length, q.valor, fonte).map(function (i) {
      return itens[i];
    });
    return { ok: true, resultado: escolhidos, total: itens.length, aviso: a.aviso };
  }

  /*
   * Sorteia `quantidade` números distintos entre 1 e `limite` (inclusive).
   * Devolve { ok: true, resultado: [...], total } ou { ok: false, erro }.
   */
  function sortearNumeros(limite, quantidade, fonte) {
    var l = lerInteiro(limite);
    if (l.vazio) return falha(MENSAGENS.limiteVazio);
    if (l.zeroComPonto) return falha(MENSAGENS.limiteZeroComPonto(l.texto));
    if (l.invalido) return falha(MENSAGENS.limiteNaoInteiro);
    if (l.valor < LIMITE_MIN || l.valor > LIMITE_MAX) return falha(MENSAGENS.limiteForaDaFaixa);
    var q = validarQuantidade(quantidade);
    if (q.erro) return falha(q.erro);
    if (q.valor > l.valor) return falha(MENSAGENS.qtdMaiorQueIntervalo(q.valor, l.valor));
    var escolhidos = sortearIndices(l.valor, q.valor, fonte).map(function (i) {
      return i + 1;
    });
    return { ok: true, resultado: escolhidos, total: l.valor };
  }

  /* Aba que o endereço pede: #numeros abre a de números; o resto, a lista. */
  function abaDoHash(hash) {
    return String(hash || '').toLowerCase() === '#numeros' ? 'aba-numero' : 'aba-lista';
  }

  return {
    LIMITE_MIN: LIMITE_MIN,
    LIMITE_MAX: LIMITE_MAX,
    QTD_MIN: QTD_MIN,
    QTD_MAX: QTD_MAX,
    MENSAGENS: MENSAGENS,
    inteiroAleatorio: inteiroAleatorio,
    sortearIndices: sortearIndices,
    limparLista: limparLista,
    chaveDeComparacao: chaveDeComparacao,
    analisarLista: analisarLista,
    sortearDaLista: sortearDaLista,
    sortearNumeros: sortearNumeros,
    abaDoHash: abaDoHash
  };
});
