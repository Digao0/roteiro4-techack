# Privacy Monitor (Firefox)

Extensao WebExtension para detectar vetores de rastreamento e riscos de privacidade durante a navegacao.

## Objetivo

A extensao monitora:
- Conexoes a dominios de terceira parte (com tipo de recurso).
- Cookies de primeira/terceira parte, sessao/persistentes, e indicadores de supercookies (HSTS e ETag).
- Armazenamento no cliente via localStorage, sessionStorage e IndexedDB.
- Tecnicas de fingerprinting via Canvas, WebGL e AudioContext.
- Indicadores de hijacking/hooking (redirecionamentos entre dominios e scripts suspeitos).
- Privacy Score com metodologia documentada abaixo.

## Instalacao (Firefox)

1. Abra `about:debugging` no Firefox.
2. Clique em "This Firefox".
3. Clique em "Load Temporary Add-on".
4. Selecione o arquivo [manifest.json](manifest.json).

## Uso

- Navegue para qualquer pagina.
- Clique no icone da extensao para visualizar o painel com os indicadores.

## Metodologia do Privacy Score

Pontuacao base 100, com penalidades:
- Terceira parte: -4 por dominio (max 40).
- Cookies de terceira parte: -2 por cookie (max 20).
- Cookies persistentes: -1 por cookie (max 10).
- Fingerprinting: -2 por chamada (Canvas/WebGL/AudioContext), max 20.
- Supercookies (HSTS/ETag): -10.
- Indicadores de hijacking/hooking (redirecionamentos ou scripts suspeitos): -10.

Pontuacao final limitada a 0.

## Limitacoes conhecidas

- O calculo de dominio registravel usa heuristica simples (ultimos dois labels), sem Public Suffix List.
- A detecao de hijacking/hooking e heuristica e pode gerar falsos positivos.
- A API `indexedDB.databases()` depende do suporte do Firefox na versao utilizada.

## Estrutura

- [manifest.json](manifest.json)
- [background.js](background.js)
- [content.js](content.js)
- [injected.js](injected.js)
- [popup/popup.html](popup/popup.html)
- [popup/popup.js](popup/popup.js)
- [popup/popup.css](popup/popup.css)
