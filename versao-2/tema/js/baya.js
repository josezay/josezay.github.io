/* ==========================================================================
   Bay.ya - Labirinto. Comportamentos do tema (sem dependencias).
   Arquivo em ASCII puro: a loja serve ISO-8859-1 e acentos aqui quebrariam.
   ========================================================================== */
(function () {
  'use strict';
  var html = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* ---------------- menu (telas menores) ---------------- */
  function menu() {
    var b = $('[data-b-menu]'), folha = $('[data-b-folha]');
    if (!b || !folha) return;
    function por(aberto) {
      html.classList.toggle('b-menu-aberto', aberto);
      b.setAttribute('aria-expanded', aberto ? 'true' : 'false');
      b.textContent = b.getAttribute(aberto ? 'data-fechar' : 'data-abrir');
    }
    b.addEventListener('click', function () { por(!html.classList.contains('b-menu-aberto')); });
    folha.addEventListener('click', function (e) { if (e.target.closest('a')) por(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && html.classList.contains('b-menu-aberto')) { por(false); b.focus(); } });
    matchMedia('(min-width: 1100px)').addEventListener('change', function () { por(false); });
  }

  /* ---------------- dunas ----------------
     O desenho segue a estampa da caixa "novo comeco": cristas de um lado nitidas, do outro
     se desfazendo. A semente e o dia: amanha o vento ja mudou a paisagem. */
  function dunas(tela) {
    var c = tela.getContext('2d'); if (!c) return;
    var cor = getComputedStyle(tela).getPropertyValue('--duna').trim() || '#C6B78F';
    var hoje = new Date(), semente = Math.floor((hoje.getTime() - hoje.getTimezoneOffset() * 60000) / 864e5);
    var acaso = (function (s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })((semente * 7919) % 2147483646 + 1);
    var CR = [], n = 15;
    for (var i = 0; i < n; i++) CR.push({ f1: acaso() * 6.28, f2: acaso() * 6.28, a1: .5 + acaso() * .7, a2: .2 + acaso() * .4, l: .55 + acaso() * .75 });
    var w = 0, h = 0;
    function medir() {
      var r = tela.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = r.width; h = r.height; tela.width = Math.round(w * dpr); tela.height = Math.round(h * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); desenhar();
    }
    function altura(k, x) { // x de 0 a 1 ao longo da crista
      var z = CR[k];
      return Math.sin(x * 5.2 + z.f1) * z.a1 + Math.sin(x * 11 + z.f2) * z.a2;
    }
    function desenhar() {
      if (!w) return;
      c.clearRect(0, 0, w, h); c.fillStyle = cor;
      var lado = Math.hypot(w, h), vao = lado / (n - 3), camadas = 9, passos = 44;
      c.save(); c.translate(w / 2, h / 2); c.rotate(.6); c.translate(-lado / 2, -lado / 2);
      for (var k = 0; k < n; k++) {
        var base = (k - 1) * vao, larg = vao * CR[k].l;
        for (var m = 0; m < camadas; m++) { // a crista e nitida em cima e se dissolve para baixo
          c.globalAlpha = .1; c.beginPath();
          for (var s = 0; s <= passos; s++) { var x = s / passos, y = base + altura(k, x) * vao * .42; if (s) c.lineTo(x * lado, y); else c.moveTo(0, y); }
          for (s = passos; s >= 0; s--) { x = s / passos; y = base + altura(k, x) * vao * .42 + larg * (1 - m / camadas) * (.55 + .45 * Math.sin(x * 3.1 + CR[k].f2)); c.lineTo(x * lado, y); }
          c.closePath(); c.fill();
        }
      }
      c.restore();
    }
    medir();
    if ('ResizeObserver' in window) new ResizeObserver(medir).observe(tela);
  }

  /* ---------------- as notas da descricao ----------------
     Le "Notas de saida: ...", "Notas de coracao: ...", "Notas de fundo: ..." (ou Topo/Coracao/Base) e
     "Familia olfativa: ..." do texto cadastrado e separa os tres tempos. */
  function limpa(s) { return String(s || '').replace(/^[^0-9A-Za-z\u00c0-\u024f]+/, '').replace(/\s+/g, ' ').trim(); }
  function base(s) { return limpa(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function historia() {
    var caixa = $('[data-b-historia]'), saida = $('[data-b-tempos]');
    if (!caixa) return;
    // texto colado costuma vir dentro de section/div: desembrulha para tratar os paragrafos
    $$('section, article, div', caixa).forEach(function (capa) {
      if (!capa.querySelector('p, h2, h3, h4, ul, ol')) return;
      while (capa.firstChild) capa.parentNode.insertBefore(capa.firstChild, capa);
      capa.parentNode.removeChild(capa);
    });

    var achado = { saida: '', coracao: '', fundo: '', familia: '' }, espera = null;
    var REGRAS = [['saida', /^(notas? de )?(saida|topo|cabeca)\b/], ['coracao', /^(notas? de )?(coracao|corpo)\b/], ['fundo', /^(notas? de )?(fundo|base)\b/], ['familia', /^familia olfativa( sugerida)?\b/]];
    function le(linha) { // devolve true quando a linha foi aproveitada
      var txt = limpa(linha.textContent), b = base(txt);
      if (!txt) return false;
      var i = txt.indexOf(':');
      for (var k = 0; k < REGRAS.length; k++) {
        if (REGRAS[k][1].test(b) && i > 0 && i < 34) {
          var v = limpa(txt.slice(i + 1));
          if (v) { achado[REGRAS[k][0]] = v; espera = null; } else espera = REGRAS[k][0];
          return true;
        }
      }
      if (espera) { achado[espera] = txt; espera = null; return true; }
      return /^(piramide olfativa|notas olfativas)$/.test(b);
    }
    var blocos = $$('p, li, h2, h3, h4, h5, h6', caixa);
    if (!blocos.length) blocos = [caixa];
    var temNotas = /(notas? de (sa|co|fu|to)|topo\s*:|base\s*:)/i.test(caixa.textContent);
    if (temNotas) blocos.forEach(function (p) {
      var linhas = [[]];
      Array.prototype.slice.call(p.childNodes).forEach(function (n) { if (n.nodeName === 'BR') linhas.push([]); else linhas[linhas.length - 1].push(n); });
      var sobra = [], usou = false;
      linhas.forEach(function (ns) {
        var d = document.createElement('div'); ns.forEach(function (n) { d.appendChild(n.cloneNode(true)); });
        if (le(d)) usou = true; else if (limpa(d.textContent) || d.querySelector('img, a, iframe')) sobra.push(d.innerHTML);
      });
      if (usou) { if (sobra.length) p.innerHTML = sobra.join('<br>'); else p.remove(); }
    });
    // paragrafos vazios de colagem e emojis
    $$('p', caixa).forEach(function (p) { if (!p.textContent.replace(/[\s\u00a0]/g, '') && !p.querySelector('img, iframe, video')) p.remove(); });
    try {
      var emoji = new RegExp('\\p{Extended_Pictographic}\\uFE0F?\\s*', 'gu');
      var anda = document.createTreeWalker(caixa, NodeFilter.SHOW_TEXT), no;
      while ((no = anda.nextNode())) if (emoji.test(no.nodeValue)) no.nodeValue = no.nodeValue.replace(emoji, '');
    } catch (e) {}
    // atributos e estilos colados do editor nao mandam no desenho
    $$('[style]', caixa).forEach(function (n) { if (!n.closest('iframe, img')) n.removeAttribute('style'); });

    // uma das primeiras frases abre a historia em letra maior, se tiver tamanho de abertura
    $$('p', caixa).slice(0, 3).some(function (p) {
      var n = p.textContent.trim().length;
      if (n < 60 || n > 420 || p.querySelector('br')) return false;
      p.classList.add('b-abre'); return true;
    });

    if (saida && achado.saida && (achado.coracao || achado.fundo)) {
      var h = '';
      if (achado.familia) h += '<p class="b-tempos__familia"><span>Fam\u00edlia olfativa</span></p>';
      h += '<div class="b-tempos__tres">';
      var nomes = [['saida', 'Notas de sa\u00edda'], ['coracao', 'Notas de cora\u00e7\u00e3o'], ['fundo', 'Notas de fundo']].filter(function (x) { return achado[x[0]]; });
      nomes.forEach(function (x) { h += '<div class="b-tempos__nota"><h3>' + x[1] + '</h3><p></p></div>'; });
      saida.innerHTML = h + '</div>';
      if (achado.familia) $('.b-tempos__familia', saida).appendChild(document.createTextNode(achado.familia));
      $$('.b-tempos__nota p', saida).forEach(function (p, i) { p.textContent = achado[nomes[i][0]]; });
      saida.hidden = false;
    }
  }

  /* ---------------- texto do botao de compra ---------------- */
  function comprar() {
    var caixa = $('[data-b-comprar]'); if (!caixa) return;
    var texto = caixa.getAttribute('data-b-comprar');
    function por() {
      var b = $('#button-buy', caixa) || $('button[type="submit"]', caixa) || $('.botao-commerce', caixa);
      if (!b) return;
      if (b.tagName === 'INPUT') { if (b.value !== texto) b.value = texto; }
      else if (b.textContent.trim() !== texto && !b.querySelector('img, svg')) b.textContent = texto;
    }
    por();
    if ('MutationObserver' in window) { var mo = new MutationObserver(por); mo.observe(caixa, { childList: true, subtree: true }); setTimeout(function () { mo.disconnect(); }, 15000); }
  }

  function inicio() {
    menu(); historia(); comprar();
    $$('[data-b-dunas]').forEach(dunas);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicio); else inicio();
})();
