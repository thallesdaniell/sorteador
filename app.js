/* Interface do sorteador. A lógica fica em sorteio.js (window.Sorteio). */
(function () {
  'use strict';

  var S = window.Sorteio;
  var abas = [document.getElementById('aba-lista'), document.getElementById('aba-numero')];
  var paineis = {
    'aba-lista': document.getElementById('painel-lista'),
    'aba-numero': document.getElementById('painel-numero')
  };
  var hashDaAba = { 'aba-lista': '', 'aba-numero': '#numeros' };
  var lista = document.getElementById('lista');
  var totalLista = document.getElementById('total-lista');
  var avisoLista = document.getElementById('aviso-lista');
  var resultado = document.getElementById('resultado');
  var formatar = new Intl.NumberFormat('pt-BR');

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

  /*
   * O erro aparece no lugar do resultado (onde o olho já está depois de
   * apertar Sortear). O campo com problema fica marcado, aponta para a
   * mensagem e, com mouse/teclado, recebe o foco. No toque o foco não muda,
   * para o teclado virtual não cobrir a mensagem.
   */
  function limparErro(campo) {
    campo.removeAttribute('aria-invalid');
    var desc = (campo.getAttribute('aria-describedby') || '').split(' ').filter(function (id) {
      return id && id !== 'mensagem-erro';
    });
    if (desc.length) campo.setAttribute('aria-describedby', desc.join(' '));
    else campo.removeAttribute('aria-describedby');
  }

  function mostrarErro(msg, campo) {
    resultado.className = 'resultado erro';
    resultado.innerHTML = '';
    var p = document.createElement('p');
    p.className = 'mensagem-erro';
    p.id = 'mensagem-erro';
    p.setAttribute('role', 'alert');
    p.textContent = msg;
    resultado.appendChild(p);
    if (!campo) return;
    campo.setAttribute('aria-invalid', 'true');
    var desc = campo.getAttribute('aria-describedby');
    campo.setAttribute('aria-describedby', desc ? desc + ' mensagem-erro' : 'mensagem-erro');
    if (window.matchMedia('(pointer: fine)').matches) campo.focus({ preventScroll: true });
    garantirVisivel();
  }

  // Garante o resultado na tela (no celular ele pode ter saído dela).
  function garantirVisivel() {
    var caixa = resultado.getBoundingClientRect();
    if (caixa.top < 0 || caixa.bottom > window.innerHeight) {
      var reduzir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      resultado.scrollIntoView({ behavior: reduzir ? 'auto' : 'smooth', block: 'start' });
    }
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
      if (typeof item === 'number' && item >= 1000) v.classList.add('longo');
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

    garantirVisivel();
  }

  function limparInvalidos(form) {
    Array.prototype.forEach.call(form.querySelectorAll('[aria-invalid]'), limparErro);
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
      : (n === 1 ? '1 item' : formatar.format(n) + ' itens') + (a.aviso ? ' diferentes.' : '.');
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
    if (window.history && history.replaceState) {
      history.replaceState(null, '', location.pathname + location.search + hashDaAba[aba.id]);
    }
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

  // Botões − e + da quantidade (de 1 a 5). Ficam desabilitados no limite.
  var botoesPasso = Array.prototype.slice.call(document.querySelectorAll('.passo-btn'));

  function atualizarPassos(campo) {
    var atual = parseInt(campo.value, 10);
    botoesPasso.forEach(function (btn) {
      if (btn.getAttribute('data-alvo') !== campo.id) return;
      var passo = Number(btn.getAttribute('data-passo'));
      btn.disabled = Number.isFinite(atual) && (passo < 0 ? atual <= 1 : atual >= 5);
    });
  }

  botoesPasso.forEach(function (btn) {
    var campo = document.getElementById(btn.getAttribute('data-alvo'));
    btn.addEventListener('click', function () {
      var atual = parseInt(campo.value, 10);
      if (!Number.isFinite(atual)) atual = 1;
      var novo = Math.min(5, Math.max(1, atual + Number(btn.getAttribute('data-passo'))));
      campo.value = String(novo);
      limparErro(campo);
      atualizarPassos(campo);
      // Se o botão acabou de ficar desabilitado, o foco não se perde.
      if (btn.disabled) campo.focus();
    });
    campo.addEventListener('input', function () { atualizarPassos(campo); });
    atualizarPassos(campo);
  });

  // Ao corrigir um campo, a mensagem de erro dele some.
  Array.prototype.forEach.call(document.querySelectorAll('textarea, input'), function (campo) {
    campo.addEventListener('input', function () {
      if (campo.getAttribute('aria-invalid') === 'true') limparErro(campo);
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

  if (location.hash === '#numeros') selecionarAba(abas[1], false);
  atualizarContagem();
})();
