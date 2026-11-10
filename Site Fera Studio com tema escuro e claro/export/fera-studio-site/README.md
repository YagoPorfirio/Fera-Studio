# Fera Studio — site

Site estático (HTML, CSS e JS), sem etapa de build. O `index.html` fica na raiz.

## Rodar localmente

Abra um servidor na pasta do projeto (abrir o arquivo direto no navegador não carrega os scripts):

```bash
npm run dev
# ou: npx serve . -l 3000
# ou: python3 -m http.server 3000
```

Acesse http://localhost:3000.

## Deploy na Vercel

1. Suba esta pasta para um repositório no GitHub.
2. Na Vercel: **Add New → Project** e importe o repositório.
3. Configure:
   - Framework Preset: **Other**
   - Build Command: *(vazio)*
   - Output Directory: *(vazio — raiz do projeto)*
   - Install Command: *(vazio)*
4. Clique em **Deploy**.

## Antes de publicar

No `<head>` do `index.html`, substitua `SEU-DOMINIO` pelo domínio definitivo em:
- `og:url`
- `og:image`
- `twitter:image`

Depois do deploy, valide o card de compartilhamento no [Sharing Debugger](https://developers.facebook.com/tools/debug/) e no [Post Inspector do LinkedIn](https://www.linkedin.com/post-inspector/).

## Estrutura

- `index.html` — página, textos em PT/EN/ES e lógica.
- `support.js` — runtime que renderiza o template.
- `vendor/` — React 18 (local, sem CDN).
- `fonts/` — General Sans (Fontshare).
- `covers/` — capas dos projetos (`<id>.webp`, 4:3).
- `assets/` — fundo do contato e arquivos-fonte de logos, marcas e ícones.
- Raiz — favicons, `site.webmanifest` e `og-image.png`.

## Onde editar

- E-mail: `static EMAIL` no `index.html`.
- Redes sociais: `static SOCIAL`.
- Projetos: `static PROJECTS` (link) e `DICT.<idioma>.projects.items` (textos).
- Traduções: `static DICT` (`pt`, `en`, `es`). O campo `path` está reservado para futuras URLs por idioma.
