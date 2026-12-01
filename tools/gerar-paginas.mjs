/* COVEN 1692 — gera o que o Google precisa para indexar o site.

   Cada endereço do site ganha uma pasta com index.html (/lojas/, /perfumaria/, /perfumaria/matinta/, /apothecary/sprays/…),
   feita a partir do index.html da raiz, com título, descrição, endereço canônico, imagem de compartilhamento e dados
   estruturados (schema.org) próprios. Gera também:
     sitemap.xml   todos os endereços, com as imagens de cada um e a data da última mudança (tools/sitemap-datas.json)
     robots.txt    libera tudo e aponta o sitemap
     _redirects    endereços do site antigo (Site123) → site novo, 301 no Cloudflare (tools/urls-antigas.json)

   Rode depois de mudar o data.js ou o index.html:   node tools/gerar-paginas.mjs
   Sem dependências (Node 18+). Pode rodar quantas vezes quiser: o resultado só muda quando o conteúdo muda. */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SITE = 'https://www.thecoven1692.com'; // domínio oficial: endereço canônico, sitemap e o único onde a página pode ser indexada

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wr = (f, s) => {
  const p = path.join(ROOT, f);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== s) fs.writeFileSync(p, s);
};
const hoje = new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso do computador

/* ------------------------------------------------------------ utilitários */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const unesc = s => String(s).replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[e]));
const pad = n => String(n).padStart(2, '0');
const abs = p => (/^https?:/.test(p) ? p : SITE + '/' + String(p).replace(/^\//, '')); // arquivo do site → URL absoluta
const local = p => String(p).replace(/^\//, ''); // arquivo do site → caminho no disco
const raiz = p => (/^https?:/.test(p) ? p : '/' + local(p)); // arquivo do site → caminho a partir da raiz (vale em qualquer pasta)
const wa = msg => 'https://wa.me/5511913213269?text=' + encodeURIComponent(msg);
const juntar = l => (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l.join(''));
// corta na última palavra inteira que cabe
const cortar = (s, n) => {
  s = String(s).replace(/\s+/g, ' ').trim();
  if (s.length <= n) return s;
  const t = s.slice(0, n - 1);
  return t.slice(0, t.lastIndexOf(' ')).replace(/[\s,;:.—–-]+$/, '') + '…';
};
const valor = s => { // "R$ 1.190,50" → "1190.50"
  const m = String(s).replace(/\./g, '').replace(',', '.').match(/\d+(\.\d+)?/);
  return m ? Number(m[0]).toFixed(2) : null;
};
const hash = o => crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 16);

// largura e altura de um .webp (para og:image:width/height), lidas do cabeçalho do arquivo
function medidas(p) {
  try {
    const b = fs.readFileSync(path.join(ROOT, local(p)));
    if (b.toString('ascii', 8, 12) !== 'WEBP') return null;
    const t = b.toString('ascii', 12, 16);
    if (t === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (t === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (t === 'VP8L') { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
  } catch { /* arquivo ausente: sem medidas */ }
  return null;
}
const tamanho = p => { try { return fs.statSync(path.join(ROOT, local(p))).size; } catch { return Infinity; } };

/* ------------------------------------------------------------ dados e modelo */
const w = {};
new Function('window', rd('assets/js/data.js'))(w);
const C = w.COVEN;
const F = C.fragrancias;
const LINHAS = C.linhas.filter(l => !l.oculta); // as mesmas que o site mostra
const PARC = C.parcerias || {};

const SEO_RE = /<!-- seo[\s\S]*?<!-- \/seo -->/;
const SEC_RE = /<section\b([^>]*\sid="[^"]+"[^>]*)>/g;
let tpl = rd('index.html');
if (!SEO_RE.test(tpl)) throw new Error('index.html sem o bloco <!-- seo --> … <!-- /seo --> no <head>');
// o index.html da raiz é ao mesmo tempo o modelo e a página da capa: volta as seções ao normal antes de usar
tpl = tpl.replace(/(<section\b[^>]*?) hidden>/g, '$1>');

const attr = (a, n) => { const m = a.match(new RegExp(`(?:^|\\s)${n}="([^"]*)"`)); return m ? unesc(m[1]) : ''; };
const SECS = [...tpl.matchAll(SEC_RE)].map(m => {
  const html = tpl.slice(m.index, tpl.indexOf('</section>', m.index) + 10);
  const label = html.match(/class="sec-k"><span>[^<]*<\/span><span>([^<]*)</);
  return { id: attr(m[1], 'id'), title: attr(m[1], 'data-title'), desc: attr(m[1], 'data-desc'), html, label: label ? unesc(label[1]) : '' };
});
SECS.forEach(s => { if (!s.title || !s.desc) throw new Error(`seção #${s.id} sem data-title ou data-desc no index.html`); });
const HOME = SECS[0].id;

// endereços e títulos: os mesmos do main.js (pagePath, fragPath, linhaPath, fragTitle, linhaTitle)
const pagePath = id => (id === HOME ? '/' : id === 'fragrancias' ? '/perfumaria/' : `/${id}/`);
const fragPath = slug => `/perfumaria/${slug}/`;
const linhaPath = id => `/apothecary/${id}/`;
const fragTitle = f => `Perfume ${f.nome} — Coven 1692`;
const linhaTitle = l => `${l.titulo} — Apothecary — Coven 1692`;

/* ------------------------------------------------------------ dados estruturados (schema.org) */
const ORG_ID = SITE + '/#org';
const TEL = '+55-11-91321-3269';
const MAPA = 'https://www.google.com/maps/search/?api=1&query=Galeria%20do%20Rock%2C%20Av.%20S%C3%A3o%20Jo%C3%A3o%2C%20439%2C%20S%C3%A3o%20Paulo';
const ORG = {
  '@type': 'Organization', '@id': ORG_ID, name: 'Coven 1692', alternateName: 'Coven 1692 — House of Witchcraft & Hoodoo',
  url: SITE + '/', logo: abs('assets/img/brand/logo.webp'), image: abs('assets/img/brand/capa.webp'),
  description: SECS[0].desc, foundingDate: '2020', email: 'covencoven1692@gmail.com', telephone: TEL,
  sameAs: ['https://www.instagram.com/coven.1692/'],
  contactPoint: { '@type': 'ContactPoint', telephone: TEL, contactType: 'customer service', areaServed: 'BR', availableLanguage: 'Portuguese' },
};
const SITEWEB = { '@type': 'WebSite', '@id': SITE + '/#site', name: 'Coven 1692', url: SITE + '/', inLanguage: 'pt-BR', publisher: { '@id': ORG_ID } };
// as duas lojas, com os dados da página Lojas físicas do index.html
const endereco = loja => ({
  '@type': 'PostalAddress', streetAddress: `Av. São João, 439 — Galeria do Rock, 3º andar, loja ${loja}`,
  addressLocality: 'São Paulo', addressRegion: 'SP', addressCountry: 'BR',
});
const fotosLoja = k => (C[k] || []).map(f => abs(typeof f === 'string' ? f : f.img));
const LOJAS = [
  {
    '@type': 'Store', '@id': SITE + '/lojas/#loja-446', name: 'Coven 1692 — Witchcraft House',
    description: 'Loja 446 da Galeria do Rock: perfumaria artesanal, apothecary e witchcraft. Welcome to Salem.',
    address: endereco(446), telephone: TEL, url: SITE + '/lojas/', hasMap: MAPA, image: fotosLoja('loja446').slice(0, 3),
    openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '10:00', closes: '18:00' }],
    parentOrganization: { '@id': ORG_ID },
  },
  {
    '@type': 'Store', '@id': SITE + '/lojas/#loja-469', name: 'Coven 1692 — Hoodoo House',
    description: 'Loja 469 da Galeria do Rock: suprimentos ritualísticos e atendimento a magistas, com hora marcada. Welcome to New Orleans.',
    address: endereco(469), telephone: TEL, url: SITE + '/lojas/', hasMap: MAPA, image: fotosLoja('loja469').slice(0, 3),
    parentOrganization: { '@id': ORG_ID },
  },
];
const trilha = itens => ({
  '@type': 'BreadcrumbList',
  itemListElement: itens.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })),
});

/* ------------------------------------------------------------ perfume: textos, produto e painel */
const tipoCurto = f => f.colab || (f.tipo === 'criacao' ? 'Criação' : 'Releitura');
const lista = s => String(s || '').split(/,|;|\s+e\s+/).map(x => x.trim()).filter(Boolean);
const notasDe = f => {
  const p = f.piramide;
  const n = p ? [p.topo, p.coracao, p.fundo].flatMap(s => lista(s).slice(0, 2)) : lista(f.notas).slice(0, 6);
  return [...new Set(n.map(x => x.toLowerCase()))];
};
function fragDesc(f) {
  const quem = f.tipo === 'criacao' ? 'criação autoral da Coven 1692' : f.inspiracao ? `releitura inspirada em ${f.inspiracao}` : 'releitura da Coven 1692';
  const notas = notasDe(f);
  return cortar(`${f.nome}: ${quem}${f.colab ? `, em parceria com ${f.colab}` : ''}. ${f.formato} ${f.volume}, ${f.esgotado ? 'esgotado' : f.preco}.` +
    `${notas.length ? ` Notas: ${juntar(notas)}.` : ''} Vegan & cruelty free.`, 158);
}
function produto(f) {
  const p = valor(f.preco);
  const quem = f.tipo === 'criacao' ? 'Criação autoral Coven 1692.' : f.inspiracao ? `Releitura inspirada em ${f.inspiracao}.` : 'Releitura.';
  return {
    '@type': 'Product', '@id': SITE + fragPath(f.slug) + '#produto', name: `Perfume ${f.nome}`, sku: f.slug,
    image: [f.img, ...(f.fotos || [])].map(abs),
    description: [f.frase, ...(f.texto || []), quem, notasDe(f).length ? `Notas: ${juntar(notasDe(f))}.` : ''].filter(Boolean).join(' '),
    brand: { '@type': 'Brand', name: 'Coven 1692' }, category: 'Perfume', size: f.volume,
    ...(p && {
      offers: {
        '@type': 'Offer', url: SITE + fragPath(f.slug), priceCurrency: 'BRL', price: p,
        availability: 'https://schema.org/' + (f.esgotado ? 'OutOfStock' : 'InStock'),
        itemCondition: 'https://schema.org/NewCondition', seller: { '@id': ORG_ID },
      },
    }),
  };
}

// o cartão da galeria da Perfumaria: o mesmo do main.js (grid.innerHTML)
const card = f => `<li data-slug="${f.slug}"><a class="card" href="${fragPath(f.slug)}" data-slug="${f.slug}">` +
  `<span class="card-img"><img src="${raiz(f.thumb)}" alt="" loading="lazy" decoding="async"></span>` +
  `<span class="card-n">Nº ${pad(f.n)}${f.esgotado ? ' · Esgotado' : ''}${f.video ? ' · ▶ Filme' : ''}</span>` +
  `<span class="card-t">${esc(f.nome)}</span>` +
  `<span class="card-m">${tipoCurto(f)} · ${f.volume} · ${f.preco}</span>` +
  (f.tipo === 'releitura' && f.inspiracao ? `<span class="card-i">Inspirado em ${esc(f.inspiracao)}</span>` : '') +
  `</a></li>`;

// o painel do perfume já preenchido no HTML (o mesmo texto que o main.js mostra em renderFrag): quem lê a página sem
// rodar o JS encontra nome, frase, notas e preço; com o JS, o painel é refeito igual e aberto por cima da Perfumaria
function painel(h, f) {
  const enche = (id, inner) => {
    const re = new RegExp(`(<([a-z0-9]+)\\b[^>]*\\sid="${id}"[^>]*>)(</\\2>)`);
    if (!re.test(h)) throw new Error(`painel: #${id} não está vazio no index.html`);
    h = h.replace(re, (m, open, tag, close) => open + inner + close);
  };
  const troca = (de, para) => {
    if (!h.includes(de)) throw new Error(`painel: não achei ${de} no index.html`);
    h = h.replace(de, () => para);
  };
  const p = f.piramide || {};
  const site = PARC[f.colab]?.site;
  const linhas = [
    f.tipo === 'releitura' && ['Inspiração', f.inspiracao],
    ['Família', f.familia], ['Topo', p.topo], ['Coração', p.coracao], ['Fundo', p.fundo], ['Notas', f.notas],
    ['Frasco', f.volume], ['Valor', f.esgotado ? `${f.preco} — esgotado` : f.preco, 'is-price'],
  ].filter(r => r && r[1]);
  troca('<img id="p-img" alt="">', `<img id="p-img" src="${raiz(f.img)}" alt="Frasco do perfume ${esc(f.nome)}">`);
  enche('p-n', `Nº ${pad(f.n)} / ${F.length}`);
  enche('p-k', f.tipo === 'criacao' ? 'Criação Coven 1692' : 'Releitura');
  enche('p-title', esc(f.nome));
  enche('p-sub', esc([f.sub, `${f.formato} · ${f.volume}`].filter(Boolean).join(' — ')));
  if (f.colab) {
    troca('<p class="p-colab" id="p-colab" hidden></p>', `<p class="p-colab" id="p-colab"><span class="p-colab-t"><span aria-hidden="true">✶</span> Parceria Coven 1692 &amp; ${esc(f.colab)}</span>` +
      (site ? `<a href="${esc(site)}" target="_blank" rel="noopener">${esc(site.replace(/^https?:\/\/|\/$/g, ''))} ↗</a>` : '') + '</p>');
  }
  enche('p-frase', `“${esc(f.frase)}”` + (f.fonte ? `<cite class="p-fonte">— ${esc(f.fonte)}</cite>` : ''));
  enche('p-desc', (f.texto || []).map(t => `<p>${esc(t)}</p>`).join(''));
  enche('p-spec', linhas.map(([dt, dd, cls]) => `<div><dt>${esc(dt)}</dt><dd${cls ? ` class="${cls}"` : ''}>${esc(dd)}</dd></div>`).join(''));
  enche('p-fine', esc((f.colab ? `Este frasco é parte da parceria Coven 1692 & ${f.colab}.` : 'Este frasco é parte do projeto Coven 1692.') +
    ' Álcool de cereais, matéria-prima importada, blends exclusivos e corante cosmético. Vegan & cruelty free. A reposição é contínua, mas respeita sempre o tempo de maceração.'));
  const compra = f.esgotado
    ? `Olá, Coven! Quero ser avisada(o) quando o perfume ${f.nome} voltar.`
    : `Olá, Coven! Quero comprar o perfume ${f.nome} (${f.volume} · ${f.preco}).`;
  troca('id="p-wa" href="#" target="_blank" rel="noopener">Comprar pelo WhatsApp ↗</a>',
    `id="p-wa" href="${esc(wa(compra))}" target="_blank" rel="noopener">${f.esgotado ? 'Avise-me quando voltar ↗' : 'Comprar pelo WhatsApp ↗'}</a>`);
  troca('id="p-ds" href="#"', `id="p-ds" href="${esc(wa(`Olá, Coven! Quero montar um Discovery Set (6 × 5 ml) incluindo o ${f.nome}.`))}"`);
  return h;
}

/* ------------------------------------------------------------ endereços */
const imgsDoHtml = html => [...html.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/g)].map(m => m[1]);
const rotas = [];
for (const s of SECS) {
  const base = {
    secao: s.id, path: pagePath(s.id), title: s.title, desc: s.desc, imgs: imgsDoHtml(s.html), ld: [ORG],
    trilha: s.id === HOME ? null : [['Início', '/'], [s.label || s.title, pagePath(s.id)]], dados: s.html,
  };
  if (s.id === HOME) Object.assign(base, { ld: [SITEWEB, ORG, ...LOJAS], og: 'assets/img/brand/capa-apothecary.webp' });
  if (s.id === 'quem-somos') base.og = 'assets/img/brand/quem-somos.webp';
  if (s.id === 'lojas') Object.assign(base, { ld: [ORG, ...LOJAS], imgs: [...fotosLoja('loja446'), ...fotosLoja('loja469')], dados: [s.html, C.loja446, C.loja469] });
  if (s.id === 'fine-art') {
    const obras = C.arte.map(a => a.img);
    Object.assign(base, { imgs: [...obras, ...(C.clipping || []).map(a => a.img)], og: obras[0], dados: [s.html, C.arte, C.clipping] });
  }
  if (s.id === 'fragrancias') Object.assign(base, { grade: true, og: 'assets/img/brand/capa-apothecary.webp', dados: [s.html, F.map(card)] });
  if (s.id === 'apothecary') Object.assign(base, { og: LINHAS[0]?.itens[0]?.img, dados: [s.html, LINHAS] });
  rotas.push(base);

  if (s.id === 'fragrancias') {
    for (const f of F) {
      const imgs = [f.img, ...(f.fotos || [])];
      rotas.push({
        secao: s.id, path: fragPath(f.slug), title: fragTitle(f), desc: fragDesc(f), ogDesc: cortar(`“${f.frase}”`, 200),
        og: tamanho(f.img) <= 300 * 1024 ? f.img : f.thumb, // o WhatsApp não mostra prévia de imagem acima de ~300 KB
        imgs, ld: [ORG, produto(f)], trilha: [...base.trilha, [f.nome, fragPath(f.slug)]], frag: f, dados: f,
      });
    }
  }
  if (s.id === 'apothecary') {
    for (const l of LINHAS) {
      const nomes = l.itens.map(i => i.nome);
      rotas.push({
        secao: s.id, path: linhaPath(l.id), title: linhaTitle(l),
        desc: cortar(`${l.titulo}${l.linha ? ` (${l.linha})` : ''}, ${[l.formato, l.preco].filter(Boolean).join(' por ')}. ${l.texto} Fragrâncias: ${juntar(nomes)}.`, 158),
        og: l.itens[0]?.img, imgs: [...l.itens.map(i => i.img), ...(l.fotos || [])], ld: [ORG],
        trilha: [...base.trilha, [l.titulo, linhaPath(l.id)]], dados: l,
      });
    }
  }
}

/* ------------------------------------------------------------ páginas */
const HOST = new URL(SITE).hostname;
function seo(r) {
  const canon = SITE + r.path;
  const og = r.og || r.imgs[0] || 'assets/img/brand/capa-apothecary.webp';
  const wh = medidas(og);
  const p = r.frag && !r.frag.esgotado && valor(r.frag.preco);
  const ld = { '@context': 'https://schema.org', '@graph': [...r.ld, r.trilha && trilha(r.trilha)].filter(Boolean) };
  return [
    '<!-- seo: gerado por tools/gerar-paginas.mjs, não edite aqui (título e descrição de cada página: data-title e data-desc da sua seção) -->',
    `<title>${esc(r.title)}</title>`,
    `<meta name="description" content="${esc(r.desc)}">`,
    `<link rel="canonical" href="${canon}">`,
    `<meta property="og:type" content="${r.frag ? 'product' : 'website'}">`,
    '<meta property="og:site_name" content="Coven 1692">',
    '<meta property="og:locale" content="pt_BR">',
    `<meta property="og:url" content="${canon}">`,
    `<meta property="og:title" content="${esc(r.title)}">`,
    `<meta property="og:description" content="${esc(r.ogDesc || r.desc)}">`,
    `<meta property="og:image" content="${abs(og)}">`,
    wh && `<meta property="og:image:width" content="${wh[0]}">\n<meta property="og:image:height" content="${wh[1]}">`,
    p && `<meta property="product:price:amount" content="${p}">\n<meta property="product:price:currency" content="BRL">`,
    '<meta name="twitter:card" content="summary_large_image">',
    '<!-- fora do domínio oficial (pages.dev, github.io, localhost) a página pede para ficar fora do Google -->',
    `<script>if (location.hostname !== '${HOST}') document.head.append(Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' }));</script>`,
    `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`,
    '<!-- /seo -->',
  ].filter(Boolean).join('\n');
}
function pagina(r) {
  let h = tpl.replace(SEO_RE, () => seo(r));
  // só a seção da página aparece (o JS faz o mesmo); sem JS, os links do menu levam às outras páginas
  h = h.replace(SEC_RE, (m, a) => (attr(a, 'id') === r.secao ? m : `<section${a} hidden>`));
  if (r.grade) h = h.replace(/(<ul class="grid" id="grid"[^>]*>)(<\/ul>)/, (m, open, close) => open + F.map(card).join('') + close);
  if (r.frag) h = painel(h, r.frag);
  return h;
}
const arquivo = p => (p === '/' ? 'index.html' : p.slice(1) + 'index.html');

// data da última mudança de cada endereço (para o <lastmod> do sitemap): muda só quando o conteúdo do endereço muda
const DATAS_F = 'tools/sitemap-datas.json';
const datas = fs.existsSync(path.join(ROOT, DATAS_F)) ? JSON.parse(rd(DATAS_F)) : {};
const novas = {};
for (const r of rotas) {
  const h = hash([r.title, r.desc, r.ogDesc, r.og, r.imgs, r.ld, r.dados]);
  novas[r.path] = datas[r.path]?.h === h ? datas[r.path] : { h, d: hoje };
  wr(arquivo(r.path), pagina(r));
}
// endereços que deixaram de existir (um perfume que saiu do data.js): apaga a página que este script tinha criado
for (const p of Object.keys(datas)) {
  if (novas[p] || p === '/') continue;
  const f = path.join(ROOT, arquivo(p));
  if (fs.existsSync(f)) fs.unlinkSync(f);
  for (let d = path.dirname(f); d !== ROOT && fs.existsSync(d) && !fs.readdirSync(d).length; d = path.dirname(d)) fs.rmdirSync(d);
  console.log('removida', p);
}
wr(DATAS_F, JSON.stringify(novas, null, 1) + '\n');

/* ------------------------------------------------------------ sitemap.xml + robots.txt */
const xml = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
wr('sitemap.xml', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<!-- gerado por tools/gerar-paginas.mjs -->',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ...rotas.map(r => `<url><loc>${xml(SITE + r.path)}</loc><lastmod>${novas[r.path].d}</lastmod>` +
    [...new Set(r.imgs.map(abs))].map(i => `<image:image><image:loc>${xml(i)}</image:loc></image:image>`).join('') + '</url>'),
  '</urlset>',
  '',
].join('\n'));

wr('robots.txt', `# gerado por tools/gerar-paginas.mjs
User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml
`);

/* ------------------------------------------------------------ _redirects (site antigo → site novo) */
const antigas = JSON.parse(rd('tools/urls-antigas.json'));
const existe = new Set(rotas.map(r => r.path));
const destino = p => (existe.has(p) ? p : '/');
const fixas = [], comAsterisco = [];
// endereço com acento: vale a forma que o Site123 publicou (%C3%8D…) e a forma com o acento, já que o Cloudflare não diz qual compara
const formas = p => { let d = p; try { d = decodeURIComponent(p); } catch { /* fica só a original */ } return d === p ? [p] : [p, d]; };
for (const [de, para] of Object.entries(antigas.paginas)) formas(de).forEach(x => fixas.push([x, destino(para)]));
for (const [de, slug] of Object.entries(antigas.perfumes)) formas(de).forEach(x => fixas.push([x, destino(fragPath(slug)).replace(/^\/$/, '/perfumaria/')]));
for (const [de, para] of Object.entries(antigas.pastas)) {
  fixas.push([de, destino(para)]);
  comAsterisco.push([de + '/*', destino(para)]);
}
if (fixas.length > 2000 || comAsterisco.length > 100) throw new Error('_redirects passou do limite do Cloudflare (2000 fixas, 100 com *)');
wr('_redirects', [
  '# Endereços do site antigo (Site123) → site novo, 301. Gerado por tools/gerar-paginas.mjs a partir de tools/urls-antigas.json: edite lá.',
  '# No Cloudflare vale a primeira regra que bate; as fixas vêm antes das com *.',
  ...fixas.map(([a, b]) => `${a} ${b} 301`),
  ...comAsterisco.map(([a, b]) => `${a} ${b} 301`),
  '',
].join('\n'));

console.log(`${rotas.length} páginas, sitemap.xml, robots.txt e _redirects (${fixas.length + comAsterisco.length} regras) para ${SITE}`);
