/* So na demonstracao estatica (tools/exportar.py): responde pelo que depende da loja da Tray.
   Fica fora do tema. ASCII puro, como os outros. */
(function () {
  'use strict';
  var aviso, some;
  function avisa(texto) {
    if (!aviso) {
      aviso = document.createElement('div');
      aviso.setAttribute('role', 'status');
      aviso.style.cssText = 'position:fixed;z-index:200;left:50%;bottom:28px;transform:translateX(-50%);box-sizing:border-box;width:max-content;max-width:calc(100vw - 40px);padding:16px 24px;background:var(--b-bordo);color:var(--b-papel);font:400 16px/1.45 var(--b-sweet);transition:opacity .4s;opacity:0;pointer-events:none';
      document.body.appendChild(aviso);
      aviso.offsetWidth;
    }
    aviso.textContent = texto; aviso.style.opacity = 1;
    clearTimeout(some); some = setTimeout(function () { aviso.style.opacity = 0; }, 4200);
  }
  function para(e) { e.preventDefault(); e.stopImmediatePropagation(); }

  // na janela e na captura: roda antes dos scripts da loja
  window.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.matches('[role="search"]')) return; // a busca funciona: vai para /busca/
    para(e);
    avisa(f.matches('.shipping-form') ? 'Demonstra\u00e7\u00e3o: o frete \u00e9 calculado quando o tema estiver na loja.' : 'Demonstra\u00e7\u00e3o: este envio funciona quando o tema estiver na loja.');
  }, true);
  window.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('#button-buy')) { para(e); avisa('Demonstra\u00e7\u00e3o: a compra funciona quando o tema estiver na loja.'); return; }
    if (e.target.closest('.b-avise button')) { para(e); avisa('Demonstra\u00e7\u00e3o: o aviso de estoque funciona quando o tema estiver na loja.'); return; }
    var a = e.target.closest('a[href]');
    if (a && /^(\/(?:versao|teste)-\d+)?\/(central|carrinho)/.test(a.getAttribute('href')) && !a.closest('.b-casa__carrinho') && !a.matches('.b-casa__carrinho')) { para(e); avisa('Demonstra\u00e7\u00e3o: esta tela \u00e9 da Tray e abre quando o tema estiver na loja.'); }
  }, true);

  // busca: a pagina traz todos os produtos e mostra so os que combinam
  function chao(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  (function () {
    if (!/^(\/(?:versao|teste)-\d+)?\/busca\/?$/.test(location.pathname)) return;
    var termo = (new URLSearchParams(location.search).get('palavra_busca') || '').trim(); if (!termo) return;
    var n = 0, partes = chao(termo).split(/\s+/);
    Array.prototype.forEach.call(document.querySelectorAll('.b-peca'), function (p) {
      var nome = chao(p.querySelector('a').getAttribute('aria-label') + ' ' + p.querySelector('a').getAttribute('href'));
      if (partes.every(function (x) { return nome.indexOf(x) >= 0; })) n++; else p.parentNode.removeChild(p);
    });
    var h = document.querySelector('.b-catalogo__cabeca h1'), l = document.createElement('p');
    h.textContent = termo; l.textContent = n + (n === 1 ? ' resultado' : ' resultados') + ' para esta busca';
    h.parentNode.appendChild(l);
    Array.prototype.forEach.call(document.querySelectorAll('[name="palavra_busca"]'), function (i) { i.value = termo; });
  })();
})();
