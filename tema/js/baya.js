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
     "Familia olfativa: ..." do texto cadastrado e separa os tres tempos. Tambem le as sensacoes, numa linha
     "Sensacoes: ..." (ou Emocao, Memoria) ou no meio do texto, como em "Aerun traduz tres sensacoes: ...". */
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

    var achado = { saida: '', coracao: '', fundo: '', familia: '', sensacao: '' }, espera = null;
    var REGRAS = [['saida', /^(notas? de )?(saida|topo|cabeca)\b/], ['coracao', /^(notas? de )?(coracao|corpo)\b/], ['fundo', /^(notas? de )?(fundo|base)\b/], ['familia', /^familia olfativa( sugerida)?\b/], ['sensacao', /^(sensacao|sensacoes|emocao|emocoes|memorias?)\s*:/]];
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
    var temNotas = /(notas? de (sa|co|fu|to)|topo\s*:|base\s*:|(sensa\S+|emo\S+|mem\S+)\s*:)/i.test(caixa.textContent);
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

    var abre = '';
    if (!achado.sensacao) $$('p', caixa).some(function (p) {
      var m = /^(.*?)\s*(?:sensa\u00e7\u00f5es|emo\u00e7\u00f5es|mem\u00f3rias)\s*:\s*([^.:]{4,90})\.?$/i.exec(limpa(p.textContent)); if (!m) return false;
      achado.sensacao = m[2]; m = /^(.{12,120}?),\s*\S+\s+traduz\b/i.exec(m[1]); if (m) abre = m[1];
      return true;
    });
    quadros(achado, abre);
  }

  /* ---------------- a piramide e as sensacoes, no carrossel do produto ---------------- */
  function no(tag, classe, texto) { var n = document.createElement(tag); if (classe) n.className = classe; if (texto) n.textContent = texto; return n; }
  function quadros(achado, abre) {
    var fita = $('.b-produto .b-carrossel__fita'); if (!fita) return;
    var cartoes = $$('[data-b-cartao]', fita), antes = cartoes[0] || null; // o cartao da fragrancia fecha o carrossel
    if (achado.saida && achado.coracao && achado.fundo) {
      var q = no('figure', 'b-quadro b-quadro--piramide'), pir = no('div', 'b-piramide');
      q.setAttribute('data-nome', 'Pir\u00e2mide olfativa');
      q.appendChild(no('p', 'b-piramide__familia', achado.familia || 'Pir\u00e2mide olfativa'));
      [['Sa\u00edda', achado.saida], ['Cora\u00e7\u00e3o', achado.coracao], ['Fundo', achado.fundo]].forEach(function (x) {
        var d = no('div', 'b-piramide__nivel'); d.appendChild(no('h3', '', x[0])); d.appendChild(no('p', '', x[1])); pir.appendChild(d);
      });
      q.appendChild(pir); fita.insertBefore(q, antes);
    }
    if (achado.sensacao && cartoes.length === 1) { // as sensacoes vao escritas ao lado da aquarela
      var dito = $('.b-cartao__palavras', antes); dito.textContent = achado.sensacao.replace(/\.$/, '');
      if (dito.textContent.length > 34) dito.className += ' b-cartao__palavras--frase';
    } else if (achado.sensacao) {
      var s = no('figure', 'b-quadro b-quadro--sensacao'), txt = achado.sensacao.replace(/\.$/, '');
      var partes = txt.split(/\s*,\s*|\s+e\s+/), maior = Math.max.apply(null, partes.map(function (x) { return x.length; }));
      var frase = partes.length > 3 || maior > 16, p = no('p', 'b-sensacao__palavras' + (frase ? ' b-sensacao__palavras--frase' : maior > 10 ? ' b-sensacao__palavras--longas' : ''), frase ? txt : '');
      s.setAttribute('data-nome', 'Sensa\u00e7\u00f5es');
      var estampa = no('span', 'b-rotulo__estampa'); estampa.setAttribute('aria-hidden', 'true'); s.appendChild(estampa);
      if (abre) s.appendChild(no('p', 'b-sensacao__abre', abre));
      if (!frase) partes.forEach(function (x, i) { // "frescor, / liberdade / e aconchego"
        p.appendChild(no('span', '', (i && i === partes.length - 1 ? 'e ' : '') + x + (i < partes.length - 2 ? ',' : ''))); p.appendChild(document.createTextNode(' '));
      });
      s.appendChild(p); fita.insertBefore(s, antes);
    }
  }

  /* ---------------- carrossel ----------------
     A rolagem e a do navegador; aqui entram as miniaturas, o clique na foto e as paradas. As paradas sao
     elementos a parte porque os quadros sao "sticky", e cada navegador mede de um jeito onde um sticky para.
     Com data-b-sozinho="segundos" (abertura da home) as fotos passam sozinhas, em volta continua: uma copia da
     primeira entra no fim e, com ela no lugar, a rolagem volta ao comeco sem que se veja. */
  function carrossel(caixa) {
    var trilho = $('.b-carrossel__trilho', caixa), fita = $('.b-carrossel__fita', caixa), qs = $$('.b-quadro', fita), n = qs.length;
    if (n < 2) return;
    var nome = caixa.getAttribute('data-b-carrossel'), minis = no('div', 'b-minis'), alvo = 0, parou;
    var segundos = +caixa.getAttribute('data-b-sozinho') || 0, total = segundos ? n + 1 : n, calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    var anda = 0, ate = 0, relogio, tocando = false, tocou = 0;
    function parada(i) { var x = no('span', 'b-carrossel__parada'); x.style.setProperty('--i', i); x.setAttribute('aria-hidden', 'true'); fita.appendChild(x); }
    fita.style.setProperty('--n', total); caixa.classList.add('is-carrossel');
    trilho.tabIndex = 0; trilho.setAttribute('role', 'group'); trilho.setAttribute('aria-label', 'Imagens de ' + nome);
    minis.setAttribute('role', 'group'); minis.setAttribute('aria-label', 'Escolher imagem');
    var fotos = qs.filter(function (q) { return $('img', q) && !q.hasAttribute('data-nome'); }).length;
    qs.forEach(function (q, i) {
      q.style.setProperty('--i', i);
      parada(i);
      var b = no('button', 'b-mini'), dentro = no('span', 'b-mini__foto'), img = $('img', q); b.type = 'button';
      b.setAttribute('aria-label', q.getAttribute('data-nome') || 'Foto ' + (i + 1) + ' de ' + fotos);
      if (img) { var m = no('img'); m.src = img.getAttribute('data-mini') || img.getAttribute('src'); m.alt = ''; m.decoding = 'async'; dentro.appendChild(m); }
      else if (q.classList.contains('b-quadro--piramide')) dentro.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.1" aria-hidden="true"><path d="M10 2.5L18.5 17.5H1.5ZM7.2 7.5h5.6M4.4 12.5h11.2"/></svg>';
      else { dentro.className += ' b-mini__foto--cor'; var marca = $('.b-lombada svg'); if (marca) dentro.appendChild(marca.cloneNode(true)); }
      b.appendChild(dentro); b.addEventListener('click', function () { larga(); ir(i); }); minis.appendChild(b);
    });
    caixa.appendChild(minis);
    if (total > n) {
      var copia = qs[0].cloneNode(true); copia.style.setProperty('--i', n); copia.setAttribute('aria-hidden', 'true');
      $$('img', copia).forEach(function (x) { x.alt = ''; x.removeAttribute('fetchpriority'); });
      fita.appendChild(copia); parada(n);
    }
    function passo() { return fita.getBoundingClientRect().width / total || 1; }
    function onde(i) { return i * passo() + (i ? 1 : 0); } // o mesmo lugar das paradas, no CSS
    function atual() { return Math.max(0, Math.min(total - 1, Math.round(trilho.scrollLeft / passo()))); }
    function marcar(i) { $$('.b-mini', minis).forEach(function (b, k) { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); }
    // scroll, e nao scrollTo: a Tray carrega o Prototype.js, que troca o scrollTo dos elementos por outro metodo
    function ir(i) { alvo = Math.max(0, Math.min(total - 1, i)); trilho.scroll({ left: onde(alvo), behavior: calmo ? 'auto' : 'smooth' }); }
    function assenta() { alvo = atual(); if (alvo === n && !tocando) { trilho.scrollLeft = 0; alvo = 0; } }
    function volta(e) { var r = trilho.getBoundingClientRect(); return alvo > 0 && e.clientX - r.left < r.width / 3; }
    trilho.addEventListener('scroll', function () {
      marcar(atual() % n); clearTimeout(parou);
      if (tocando && Math.abs(trilho.scrollLeft - tocou) > 12) larga();
      if (!anda) parou = setTimeout(assenta, 140);
    }, { passive: true });
    trilho.addEventListener('click', function (e) { larga(); ir(volta(e) ? alvo - 1 : (alvo + 1) % total); });
    trilho.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault(); larga(); ir(alvo + (e.key === 'ArrowRight' ? 1 : -1));
    });
    marcar(0);

    /* sozinho: devagar, so com a foto a vista, e ate a pessoa escolher uma foto; dai em diante quem manda e ela */
    function chega() { cancelAnimationFrame(anda); anda = 0; trilho.scrollLeft = ate; trilho.style.scrollSnapType = ''; assenta(); }
    function larga() { clearTimeout(relogio); relogio = 0; if (anda) chega(); }
    function desliza() {
      var de = trilho.scrollLeft, t0 = 0; ate = onde(alvo + 1); trilho.style.scrollSnapType = 'none';
      anda = requestAnimationFrame(function quadro(t) {
        t0 = t0 || t; var x = Math.min(1, (t - t0) / 1300);
        trilho.scrollLeft = de + (ate - de) * (x < .5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2);
        if (x < 1) anda = requestAnimationFrame(quadro); else chega();
      });
    }
    if (!segundos || calmo) return;
    var aVista = true;
    if ('IntersectionObserver' in window) new IntersectionObserver(function (v) { aVista = v[v.length - 1].isIntersecting; }, { threshold: .3 }).observe(caixa);
    trilho.addEventListener('touchstart', function () { if (anda) chega(); tocando = true; tocou = trilho.scrollLeft; }, { passive: true });
    ['touchend', 'touchcancel'].forEach(function (x) {
      trilho.addEventListener(x, function () { tocando = false; clearTimeout(parou); parou = setTimeout(assenta, 140); }, { passive: true });
    });
    trilho.addEventListener('wheel', function (e) { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) larga(); }, { passive: true });
    (function agenda() {
      relogio = setTimeout(function () {
        if (aVista && !document.hidden && !tocando && !anda && !caixa.contains(document.activeElement)) desliza();
        agenda();
      }, segundos * 1000);
    })();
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
    $$('[data-b-carrossel]').forEach(carrossel);
    $$('[data-b-dunas]').forEach(dunas);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicio); else inicio();
})();
