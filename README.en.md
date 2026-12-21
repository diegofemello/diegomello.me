# diegomello.me

[Português](README.md)

Portfolio of Diego Mello, Tech Lead: a 3D constellation that turns into Rio de Janeiro and a living room, with case study pages, real numbers and a chat that answers questions about his career. Static site built with Astro and Three.js, in Portuguese and English.

**Live:** [diegomello.me](https://diegomello.me) · [diegomello.me/en](https://diegomello.me/en)

![Opening of the site: the 3D constellation of projects and technologies next to the name](docs/readme/capa.webp)

## What is on the site

| Chapter | What it is |
|---|---|
| Home | 3D constellation of projects and technologies, with the career highlights. |
| Firjan | Technical leadership, design system and delivery pipeline. |
| Career | From infrastructure support to Tech Lead. |
| Bit | A personal project I built and run on my own: bot on WhatsApp and Discord, API, gateway, media service and website. 3D architecture diagram. |
| Harness | My working model: rules in a single source, hooks that block what must not pass, skills and subagents. Published as an MIT template. |
| Numbers | Live Bit numbers and the GitHub contribution graph, day by day. |
| Back home | The camera leaves the constellation and dives to Rio de Janeiro, over NASA textures. |
| Home | The 3D room, with 9 models; click each character to open their card. |
| Contact | Email, LinkedIn, GitHub, résumé and the chat. |

Firjan, Career, Bit and Harness also have their own pages (`/en/firjan`, `/en/trajetoria`, `/en/bit`, `/en/harness`).

![Bit chapter with the 3D architecture diagram](docs/readme/capitulo-bit.webp)

![The 3D room: work desk, sofa and cats](docs/readme/sala.webp)

## Engineering

### 3D with Three.js

- Each chapter is a module loaded on demand (`src/tres/capitulos/registro.ts`) and mounts by scroll weight: only what is near the scroll target is mounted.
- Heavy preparation starts early: the room (9 models) downloads when the reader reaches the numbers chapter, two chapters ahead.
- Three quality levels: `alto` (with bloom), `medio` (no bloom) and `estatico` (HTML only). The starting level comes from device signals; with few cores or 2 GB of memory it starts at `medio`. If the median of the last 90 frames drops below 27 fps, the level goes down. It never goes up.
- Without WebGL, with `prefers-reduced-motion` or with data saver on, the site stays at `estatico`: the full content, no canvas.
- The frame loop does not allocate: buffers and sample windows are created once.

![Dive over Rio de Janeiro, with NASA textures](docs/readme/mergulho-rio.webp)

### Scrolling with stops

- **Touch and keyboard:** the browser's native snap (`scroll-snap`), with one marker per stop, measured from the page geometry and rebuilt when the page changes size.
- **Mouse wheel and trackpad:** deterministic step. One wheel notch, or one trackpad gesture, is one stop (150 ms of silence separate gestures, 4 px of delta is noise). Chrome's native snap sent back to the start any gesture shorter than half the interval.
- **Free ranges:** where reading needs continuous scrolling (the room's list of cards, on phones and narrow windows), the wheel is native up to the edge; at the edge the step to the neighbouring stop applies. In that window the first wheel turns snap off until the next touch; without that, snap returned the page to the start of the range.
- **Room gate:** the dive holds the page at its last stop until the room finishes loading. Wheel, key and touch forward count as intent; the gate opens after about 10 s of insistence.
- **Cut under the flash:** the switch from the dive to the room happens under a flash, with no camera jump.
- **Typing mode:** on phones, with the keyboard open, section heights freeze and measuring is suspended, so the page does not jump when the window shrinks.

### Chat with Claude

The "Ask about my career" field calls `POST /portfolio/perguntas` on the Bit API (NestJS, private code), which queries Claude.

- Input up to 280 characters and 4 lines; history of at most 4 turns.
- Server limits: 3 questions per minute and 15 per day per IP, 300 per day overall and a spending cap of US$ 1 per day.
- Output guard before the answer is returned.
- The site does not store the question text, and a notice about it sits next to the field.
- Over the limit: a notice next to the field. API down or no answer in 35 s: the chat gives way to the email.
- One switch (`CHAT_LIGADO`, in `src/dados/api.ts`) turns the chat off without touching anything else.

![Chat answering (simulated answer in the capture, to avoid spending the quota)](docs/readme/chat.webp)

The answer in the capture above is simulated.

### Live numbers

`GET /portfolio/numeros` returns six fields (commands, groups, economy entries, collected items, suggestions and the date). The site reads it with a 4 s timeout; on failure it keeps the build-time values, with no error on screen. The contribution graph comes from the public GitHub profile, with a copy saved at build time (`scripts/atualizar-snapshot.mjs`) as a fallback.

### Byte budget

`scripts/check-orcamento.mjs` measures `dist/` in gzip bytes and fails the build when a ceiling is exceeded:

| Measure | Ceiling | Last build |
|---|---|---|
| First screen (HTML, CSS and fonts) | 100,000 | 96,460 |
| Initial JS | 30,000 | 12,571 |
| 3D core | 200,000 | 168,893 |
| Each 3D chapter | 40,000 | the largest, the room: 25,615 |

### Build gates

- **Brand and privacy** (`scripts/check-marca.mjs`): scans every publishable file, `dist/` included, for forbidden terms, Brazilian phone numbers, image metadata (EXIF, XMP, ICC) and text inside PDFs. The term list is not in the repository: it comes from the Actions secret `MARCA_TERMOS` and, locally, from `.marca-termos.local`, outside git.
- **Glyphs** (`scripts/check-glifos.mjs`): every visible character on the pages must exist in the subsetted fonts. The few accepted fallbacks are listed with the reason.
- Security headers and a strict CSP in `public/staticwebapp.config.json`.

### PT and EN

Portuguese by default and English under `/en`, with typed content (`src/conteudo/pt.ts`, `en.ts`) and a completeness spec that fails on text without an English pair or copied from Portuguese. Sitemap in both languages.

## Stack

Astro 7 (static, strict TypeScript), Three.js 0.187, sharp, Vitest 5. Archivo and JetBrains Mono fonts, subsetted to the characters in use. Hosted on Azure Static Web Apps; published through GitHub Actions.

## Structure

| Folder | Contents |
|---|---|
| `src/pages` | Routes in Portuguese and under `/en`: home and the four case pages. |
| `src/layouts`, `src/componentes` | Astro layouts and sections. |
| `src/content/casos` | Case study text, in Markdown, per language. |
| `src/conteudo` | Site texts and types (PT and EN). |
| `src/dados` | API contract, chat, live numbers and contributions. |
| `src/tres/nucleo` | Stage, scroll, stops, quality, mounting and the room gate. |
| `src/tres/capitulos` | One 3D scene per chapter. |
| `src/tres/particulas`, `src/tres/sala` | Particle constellation and the room. |
| `scripts` | Build gates, photo preparation and font subsetting. |
| `public` | 3D models, textures, fonts, preview images and the Azure configuration. |
| `docs` | License register and the images in this README. |

## Running locally

Needs Node 24 and npm.

```
npm ci
npm run dev
```

The site opens at `http://localhost:4321`. The chat and the live numbers depend on the Bit API, which only accepts the published origin: locally the chat stays hidden and the numbers keep the build-time values.

```
npm run typecheck   # astro check
npm run test        # vitest
npm run build       # snapshot, astro check, astro build and the gates
npm run preview     # serves dist
```

`npm run build` requires the brand gate term list (`MARCA_TERMOS` or `.marca-termos.local`) and goes online to refresh the contributions snapshot. Without the list, use `npm run dev`.

## Tests

Vitest over pure logic: stops and wheel, scrolling, mounting, quality, room gate, flash, typing mode, API contract, PT and EN content, build gates. 39 test files and about 420 cases (a count of `it` and `test` in the code). The screen is checked in the browser, not in specs.

## Publishing

`.github/workflows/publicar.yml`, on every push to `master` (or manually):

1. checkout and Node 24, with npm cache;
2. `npm ci`;
3. `npm run build`, with `MARCA_TERMOS` from the secret: contributions snapshot, `astro check`, `astro build` and the brand, budget and glyph gates;
4. upload of `dist/` to Azure Static Web Apps, with no second build.

A red gate stops the publication.

## Credits

- **Room 3D models** (`public/modelos`): generated by me in Tripo AI and optimized with glTF-Transform. The service terms allow this use and require no credit.
- **Earth textures** (`public/texturas`): NASA Earth Observatory (Blue Marble and Black Marble). Credited in the dive chapter.
- **Fonts:** Archivo and JetBrains Mono, under the SIL Open Font License (`scripts/fontes/originais`).
- **Three.js:** MIT license.

Details and source links in [`docs/licencas.md`](docs/licencas.md) (in Portuguese).

The code is MIT ([`LICENSE`](LICENSE)). The site's texts, photos and 3D models are not licensed: they belong to Diego Mello, all rights reserved.

## Author

Diego Mello, Tech Lead in Rio de Janeiro.
[diegomello.me](https://diegomello.me) · [LinkedIn](https://www.linkedin.com/in/diegofemello/) · [GitHub](https://github.com/diegofemello)

![Site on a phone, Bit chapter](docs/readme/celular-bit.webp)
