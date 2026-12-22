/* ==========================================================================
   Bay.ya - Labirinto. Comportamentos do tema (sem dependencias).
   Arquivo em ASCII puro: a loja serve ISO-8859-1 e acentos aqui quebrariam.
   ========================================================================== */
(function () {
  'use strict';
  var html = document.documentElement;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var SVG = 'http://www.w3.org/2000/svg';
  var parado = html.getAttribute('data-movimento') === 'parado' || matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  /* ---------------- surgir ao rolar ---------------- */
  function surgir() {
    var alvos = $$('[data-b-surge], [data-b-labirinto], [data-b-tempos]:not([hidden])');
    if (parado || !('IntersectionObserver' in window)) { alvos.forEach(function (a) { a.classList.add('is-dentro'); }); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-dentro'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -14% 0px' });
    alvos.forEach(function (a) { io.observe(a); });
  }

  /* ---------------- o fio ----------------
     Uma linha so, com a geometria do simbolo da marca: retas, 45 graus e cantos redondos.
     Sai do ponto do titulo, passa por tras de cada rotulo e segue ate o ultimo.
     O ponto anda na ponta do fio conforme a rolagem. */
  function fio(area) {
    var nos = $$('[data-b-no]', area).filter(function (n) { return n.offsetParent !== null; });
    if (nos.length < 2) return;
    var svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', 'b-fio'); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<defs><linearGradient id="b-fio-ouro" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0"><stop offset="0" stop-color="#B48F48"/><stop offset=".55" stop-color="#C9A969"/><stop offset="1" stop-color="#E0C38A"/></linearGradient></defs><path/><circle r="4.5"/>';
    area.insertBefore(svg, area.firstChild);
    var path = $('path', svg), bola = $('circle', svg), grad = $('linearGradient', svg);
    var total = 0, tabela = [], alvo = 0, atual = 0, rodando = false, topoArea = 0;

    function pontos() {
      var a = area.getBoundingClientRect(), pts = [];
      nos.forEach(function (n) {
        var r = n.getBoundingClientRect(), x, y1, y2, tipo = n.getAttribute('data-b-no');
        if (tipo === 'texto') { x = r.right - a.left + 26; if (x > a.width - 14) x = Math.max(8, r.left - a.left - 26); }
        else x = r.left - a.left + r.width / 2;
        y1 = r.top - a.top; y2 = r.bottom - a.top;
        if (tipo === 'inicio') y1 = y2 = (y1 + y2) / 2;
        pts.push({ x: x, a: y1, b: y2 });
      });
      return pts;
    }
    // vertices de um trecho entre dois rotulos: desce, vira a 45 graus, desce
    function trecho(p, q, v) {
      var dx = q.x - p.x, d = Math.abs(dx), s = dx < 0 ? -1 : 1, dy = q.a - p.b;
      if (dy < 24) { // o proximo comeca ao lado: atravessa por tras, na altura do rotulo anterior
        var y0 = Math.min(p.b, q.b) - 60, m = Math.min(d / 2, 90);
        v.push([p.x, y0 - m], [p.x + s * m, y0], [q.x - s * m, y0], [q.x, y0 + m]);
        return;
      }
      if (d < 4) return;
      if (d <= dy - 20) { v.push([p.x, q.a - 10 - d], [q.x, q.a - 10]); return; }
      var h = (dy - 10) / 2, ym = p.b + 5 + h;
      v.push([p.x, ym - h], [p.x + s * h, ym], [q.x - s * h, ym], [q.x, ym + h]);
    }
    function tracado(v) {
      var d = 'M' + v[0][0].toFixed(1) + ' ' + v[0][1].toFixed(1);
      for (var i = 1; i < v.length - 1; i++) {
        var a = v[i - 1], b = v[i], c = v[i + 1];
        var l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
        var r = Math.min(38, l1 / 2, l2 / 2);
        if (r < 1) { d += 'L' + b[0].toFixed(1) + ' ' + b[1].toFixed(1); continue; }
        d += 'L' + (b[0] - (b[0] - a[0]) / l1 * r).toFixed(1) + ' ' + (b[1] - (b[1] - a[1]) / l1 * r).toFixed(1);
        d += 'Q' + b[0].toFixed(1) + ' ' + b[1].toFixed(1) + ' ' + (b[0] + (c[0] - b[0]) / l2 * r).toFixed(1) + ' ' + (b[1] + (c[1] - b[1]) / l2 * r).toFixed(1);
      }
      var u = v[v.length - 1];
      return d + 'L' + u[0].toFixed(1) + ' ' + u[1].toFixed(1);
    }
    function montar() {
      var p = pontos(), v = [[p[0].x, p[0].b]];
      for (var i = 1; i < p.length; i++) trecho(p[i - 1], p[i], v);
      var fim = p[p.length - 1];
      v.push([fim.x, fim.a + (fim.b - fim.a) / 2]);
      var w = area.clientWidth, h = area.scrollHeight;
      svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      grad.setAttribute('x2', w);
      path.setAttribute('d', tracado(v));
      total = path.getTotalLength(); tabela = [];
      var maior = 0, passos = Math.ceil(total / 24);
      for (var k = 0; k <= passos; k++) { // altura alcancada -> comprimento do fio
        var l = total * k / passos; maior = Math.max(maior, path.getPointAtLength(l).y); tabela.push([maior, l]);
      }
      path.style.strokeDasharray = total;
      topoArea = area.getBoundingClientRect().top + window.pageYOffset;
      rolar(true);
    }
    function comprimento(y) {
      var i = 0, f = tabela.length - 1;
      if (y <= tabela[0][0]) return 0; if (y >= tabela[f][0]) return total;
      while (f - i > 1) { var m = (i + f) >> 1; if (tabela[m][0] < y) i = m; else f = m; }
      return tabela[f][1];
    }
    function pintar() {
      path.style.strokeDashoffset = (total - atual).toFixed(1);
      var p = path.getPointAtLength(atual);
      bola.setAttribute('cx', p.x.toFixed(1)); bola.setAttribute('cy', p.y.toFixed(1));
    }
    function quadro() {
      atual += (alvo - atual) * .11;
      if (Math.abs(alvo - atual) < .5) { atual = alvo; rodando = false; } else requestAnimationFrame(quadro);
      pintar();
    }
    function rolar(jafoi) {
      if (!tabela.length) return;
      alvo = parado ? total : comprimento(window.pageYOffset - topoArea + window.innerHeight * .66);
      if (jafoi === true && (parado || atual === 0)) { atual = parado ? total : alvo; pintar(); return; }
      if (!rodando) { rodando = true; requestAnimationFrame(quadro); }
    }
    window.addEventListener('scroll', rolar, { passive: true });
    var espera;
    var refaz = function () { clearTimeout(espera); espera = setTimeout(montar, 120); };
    if ('ResizeObserver' in window) new ResizeObserver(refaz).observe(area); else window.addEventListener('resize', refaz);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refaz);
    montar();
  }

  /* ---------------- faixas: uma aberta por vez ---------------- */
  function faixas() {
    $$('[data-b-faixas]').forEach(function (caixa) {
      var fs = $$('[data-b-faixa]', caixa);
      function abre(f) { fs.forEach(function (x) { x.classList.toggle('is-aberta', x === f); }); }
      var toque = matchMedia('(hover: none)').matches;
      fs.forEach(function (f) {
        f.addEventListener('focus', function () { abre(f); });
        if (!toque) f.addEventListener('mouseenter', function () { abre(f); });
        // no toque, o primeiro abre e o segundo entra
        else f.addEventListener('click', function (e) { if (!f.classList.contains('is-aberta')) { e.preventDefault(); abre(f); } });
      });
    });
  }

  /* ---------------- a fotografia acompanha o texto ---------------- */
  function materia() {
    $$('[data-b-materia]').forEach(function (sec) {
      var fotos = $$('.b-materia__parede img', sec), passos = $$('[data-b-passo]', sec);
      if (!fotos.length || !('IntersectionObserver' in window)) return;
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (!e.isIntersecting) return;
          var i = Math.min(passos.indexOf(e.target), fotos.length - 1);
          fotos.forEach(function (f, k) { f.classList.toggle('is-visivel', k === i); });
        });
      }, { rootMargin: '-48% 0px -48% 0px' });
      passos.forEach(function (p) { io.observe(p); });
    });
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
    for (var i = 0; i < n; i++) CR.push({ f1: acaso() * 6.28, f2: acaso() * 6.28, a1: .5 + acaso() * .7, a2: .2 + acaso() * .4, l: .55 + acaso() * .75, v: .6 + acaso() * .8 });
    var w = 0, h = 0, visivel = false, t0 = 0, ultimo = 0, dentro = 0;
    function medir() {
      var r = tela.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = r.width; h = r.height; tela.width = Math.round(w * dpr); tela.height = Math.round(h * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); desenhar(dentro);
    }
    function altura(k, x, t) { // x de 0 a 1 ao longo da crista
      var z = CR[k];
      return Math.sin(x * 5.2 + z.f1 + t * .05 * z.v) * z.a1 + Math.sin(x * 11 + z.f2 - t * .035 * z.v) * z.a2;
    }
    function desenhar(t) {
      if (!w) return;
      c.clearRect(0, 0, w, h); c.fillStyle = cor;
      var lado = Math.hypot(w, h), vao = lado / (n - 3), camadas = 9, passos = 44;
      c.save(); c.translate(w / 2, h / 2); c.rotate(.6); c.translate(-lado / 2, -lado / 2);
      for (var k = 0; k < n; k++) {
        var base = (k - 1) * vao, larg = vao * CR[k].l;
        for (var m = 0; m < camadas; m++) { // a crista e nitida em cima e se dissolve para baixo
          c.globalAlpha = .1; c.beginPath();
          for (var s = 0; s <= passos; s++) { var x = s / passos, y = base + altura(k, x, t) * vao * .42; if (s) c.lineTo(x * lado, y); else c.moveTo(0, y); }
          for (s = passos; s >= 0; s--) { x = s / passos; y = base + altura(k, x, t) * vao * .42 + larg * (1 - m / camadas) * (.55 + .45 * Math.sin(x * 3.1 + CR[k].f2)); c.lineTo(x * lado, y); }
          c.closePath(); c.fill();
        }
      }
      c.restore();
    }
    function quadro(agora) {
      if (!visivel) return;
      if (agora - ultimo > 48) { if (t0) dentro += Math.min(agora - t0, 100) / 1000; t0 = agora; ultimo = agora; desenhar(dentro); }
      requestAnimationFrame(quadro);
    }
    medir();
    if ('ResizeObserver' in window) new ResizeObserver(medir).observe(tela);
    if (parado || !('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (es) {
      var v = es[es.length - 1].isIntersecting;
      if (v && !visivel) { visivel = true; t0 = 0; requestAnimationFrame(quadro); } else visivel = v;
    }).observe(tela);
  }

  /* ---------------- as notas da descricao ----------------
     Le "Notas de saida: ...", "Notas de coracao: ...", "Notas de fundo: ..." (ou Topo/Coracao/Base) e
     "Familia olfativa: ..." do texto cadastrado e desenha os tres tempos no fio. */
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
      h += '<div class="b-tempos__fio">';
      var nomes = [['saida', 'Notas de sa\u00edda'], ['coracao', 'Notas de cora\u00e7\u00e3o'], ['fundo', 'Notas de fundo']].filter(function (x) { return achado[x[0]]; });
      nomes.forEach(function (x, i) { h += '<div class="b-tempos__nota" style="--i:' + i + '"><h3>' + x[1] + '</h3><p></p></div>'; });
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
    menu(); historia(); comprar(); faixas(); materia(); surgir();
    $$('[data-b-dunas]').forEach(dunas);
    $$('[data-b-percurso]').forEach(fio);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicio); else inicio();
})();
