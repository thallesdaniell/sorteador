/* Interface do sorteador. A lógica fica em sorteio.js (window.Sorteio). */
(function () {
  'use strict';

  var S = window.Sorteio;
  var abas = [document.getElementById('aba-lista'), document.getElementById('aba-numero')];
  var paineis = {
    'aba-lista': document.getElementById('painel-lista'),
    'aba-numero': document.getElementById('painel-numero')
  };
  var lista = document.getElementById('lista');
  var totalLista = document.getElementById('total-lista');
  var avisoLista = document.getElementById('aviso-lista');
  var resultado = document.getElementById('resultado');

  // Campo numérico com texto que o navegador não entende (ex.: "abc" no
  // Firefox) devolve value === ''. Nesse caso mandamos um valor inválido
  // para a validação mostrar "não é inteiro" em vez de "vazio".
  function valorDoCampo(el) {
    return el.validity && el.validity.badInput ? '?' : el.value;
  }

  function limparResultado() {
    resultado.className = 'resultado';
    resultado.innerHTML = '<p class="vazio">O resultado aparece aqui.</p>';
  }

  function mostrarErro(msg, campo) {
    resultado.className = 'resultado erro';
    resultado.innerHTML = '';
    var p = document.createElement('p');
    p.className = 'mensagem-erro';
    p.setAttribute('role', 'alert');
    p.textContent = msg;
    resultado.appendChild(p);
    if (campo) campo.setAttribute('aria-invalid', 'true');
  }

  function mostrarVencedores(itens, tipo, aviso) {
    resultado.className = 'resultado ok ' + tipo;
    resultado.innerHTML = '';
    var titulo = document.createElement('h2');
    titulo.textContent = itens.length === 1
      ? (tipo === 'numeros' ? 'Número sorteado' : 'Vencedor')
      : (tipo === 'numeros' ? 'Números sorteados' : 'Vencedores');
    resultado.appendChild(titulo);

    var ol = document.createElement('ol');
    ol.className = 'vencedores';
    itens.forEach(function (item, i) {
      var li = document.createElement('li');
      li.style.setProperty('--i', i);
      if (itens.length > 1) {
        var pos = document.createElement('span');
        pos.className = 'pos';
        pos.textContent = (i + 1) + 'º';
        li.appendChild(pos);
      }
      var v = document.createElement('span');
      v.className = 'valor';
      v.textContent = String(item);
      li.appendChild(v);
      ol.appendChild(li);
    });
    resultado.appendChild(ol);

    if (aviso) {
      var nota = document.createElement('p');
      nota.className = 'aviso';
      nota.textContent = aviso + '.';
      resultado.appendChild(nota);
    }

    // Leva o resultado para a tela em celulares, onde ele fica abaixo do botão.
    if (resultado.getBoundingClientRect().bottom > window.innerHeight) {
      var reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      resultado.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'nearest' });
    }
  }

  function limparInvalidos(form) {
    Array.prototype.forEach.call(form.querySelectorAll('[aria-invalid]'), function (el) {
      el.removeAttribute('aria-invalid');
    });
  }

  function campoDoErro(msg, campos) {
    var M = S.MENSAGENS;
    if (msg === M.listaVazia) return campos.lista;
    if (msg === M.limiteVazio || msg === M.limiteNaoInteiro || msg === M.limiteForaDaFaixa) return campos.limite;
    return campos.qtd;
  }

  function atualizarContagem() {
    var a = S.analisarLista(lista.value);
    var n = a.itens.length;
    totalLista.textContent = n === 0 ? 'Nenhum item ainda.'
      : (n === 1 ? '1 item' : n + ' itens') + (a.aviso ? ' diferentes.' : '.');
    avisoLista.textContent = a.aviso ? a.aviso + '.' : '';
    avisoLista.hidden = !a.aviso;
  }

  function selecionarAba(aba, focar) {
    abas.forEach(function (a) {
      var ativa = a === aba;
      a.setAttribute('aria-selected', String(ativa));
      a.tabIndex = ativa ? 0 : -1;
      paineis[a.id].hidden = !ativa;
    });
    if (focar) aba.focus();
    limparResultado();
  }

  abas.forEach(function (aba, i) {
    aba.addEventListener('click', function () { selecionarAba(aba, false); });
    aba.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        selecionarAba(abas[(i + 1) % abas.length], true);
      }
    });
  });

  lista.addEventListener('input', atualizarContagem);

  paineis['aba-lista'].addEventListener('submit', function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var qtd = document.getElementById('qtd-lista');
    limparInvalidos(form);
    var r = S.sortearDaLista(lista.value, valorDoCampo(qtd));
    if (!r.ok) return mostrarErro(r.erro, campoDoErro(r.erro, { lista: lista, qtd: qtd }));
    mostrarVencedores(r.resultado, 'nomes', r.aviso);
  });

  paineis['aba-numero'].addEventListener('submit', function (e) {
    e.preventDefault();
    var form = e.currentTarget;
    var limite = document.getElementById('limite');
    var qtd = document.getElementById('qtd-numero');
    limparInvalidos(form);
    var r = S.sortearNumeros(valorDoCampo(limite), valorDoCampo(qtd));
    if (!r.ok) return mostrarErro(r.erro, campoDoErro(r.erro, { limite: limite, qtd: qtd }));
    mostrarVencedores(r.resultado, 'numeros');
  });

  atualizarContagem();
})();
