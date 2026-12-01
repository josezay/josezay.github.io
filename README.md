# Coven 1692 — site

Site da [Coven 1692](https://www.thecoven1692.com/), perfumaria artesanal e apothecary da Galeria do Rock, em São Paulo.

Site estático: `index.html` + `assets/`. O catálogo (perfumes, linhas do apothecary, obras e fotos das lojas) fica em `assets/js/data.js`.

## Páginas e endereços

Cada `<section>` de `<main>` é uma página com endereço próprio, que o Google indexa:

| Endereço | Página |
| --- | --- |
| `/` | capa |
| `/quem-somos/`, `/lojas/`, `/vendas-online/`, `/hoodoo/`, `/fine-art/` | a seção de mesmo nome |
| `/perfumaria/` | Perfumaria |
| `/perfumaria/<slug>/` | Perfumaria com o painel do perfume aberto |
| `/apothecary/`, `/apothecary/<linha>/` | Apothecary, todas as linhas ou uma só |

No navegador, o `main.js` troca de página sem recarregar. Os endereços antigos com `#` (`#lojas`, `#frasco/matinta`, `#ap-sprays`) continuam funcionando e passam para o endereço novo.

Título e descrição de cada página (no Google e ao compartilhar o link) ficam em `data-title` e `data-desc` da sua `<section>`.

## Depois de mudar o `data.js` ou o `index.html`

```
node tools/gerar-paginas.mjs
```

O script não tem dependências (Node 18+) e gera:

- uma pasta com `index.html` para cada endereço, com título, descrição, endereço canônico, imagem de compartilhamento e dados estruturados (schema.org: loja, produto com preço, trilha de navegação);
- `sitemap.xml`, com as imagens de cada página e a data da última mudança (guardada em `tools/sitemap-datas.json`);
- `robots.txt`;
- `_redirects`: os endereços do site antigo (Site123) levam aos novos com 301. O mapa fica em `tools/urls-antigas.json`.

As pastas geradas vão para o repositório junto com o resto. Se um perfume sair do `data.js`, a página dele é apagada.

`_headers` deixa o endereço provisório do Cloudflare (`*.pages.dev`) fora do Google. `404.html` é a página de endereço inexistente.

## Ver localmente

Os caminhos começam na raiz (`/assets/…`), então abrir o arquivo direto no navegador não funciona. Use um servidor:

```
python -m http.server 8000
```

e abra http://localhost:8000/. Fora de `www.thecoven1692.com`, as páginas pedem para não ser indexadas.
