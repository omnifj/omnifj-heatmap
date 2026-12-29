# Third-Party Notices

This project builds on the ideas and code of open-source projects and bundles
open-source fonts. Their licenses are reproduced or referenced below. These
notices do not alter the MIT license of this project's original code.

## jasonlong/isometric-contributions

The Canvas 2D isometric pixel renderer in `src/lib/terrain-renderer.js`, and the
interaction model in `src/terrain.js`, are adapted from:

- Repository: https://github.com/jasonlong/isometric-contributions
- Relevant files: `src/renderer.js`, `src/chart.js`, `src/utils.js`
- License: MIT
- Copyright: Copyright (c) 2014 Jason Long

The original MIT license text:

```text
The MIT License (MIT)

Copyright (c) 2014 Jason Long

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

In particular, this project reuses and adapts the per-pixel isometric
projection, vertical span intersection, painter ordering, hover hit-testing and
the fade-on-hover concept. It adds responsive high-DPI canvases, a transparent
compositing stage, a shared count-based colour scale, the active-bar-last paint
order, pinning, keyboard navigation, a view toolbar, motion preferences and a
new visual/data layer around the chart. See `src/lib/terrain-renderer.js` and
`src/terrain.js` for the specific implementation.

## Fonts

The bundled WOFF2 files under `src/assets/fonts/` were downloaded from Google
Fonts and subset with the `text=` API by `scripts/fetch-fonts.mjs`. Each family
is licensed under the **SIL Open Font License, Version 1.1**:
https://openfontlicense.org/

| Family | Used for | Copyright / project |
| --- | --- | --- |
| Instrument Serif (Regular, Italic) | Display numerals, English editorial accents | The Instrument Serif Project Authors — https://github.com/Instrument/instrument-serif |
| Noto Serif SC (900) | Chinese display headings | The Noto Project Authors (Adobe / Google) — https://github.com/notofonts/noto-cjk |
| Noto Sans SC (400, 500, 600) | Chinese UI and body text | The Noto Project Authors (Adobe / Google) — https://github.com/notofonts/noto-cjk |
| Space Grotesk (variable) | Latin repo names, UI labels, wordmark | The Space Grotesk Project Authors — https://github.com/floriankarsten/space-grotesk |
| JetBrains Mono (variable) | Micro-labels, dates, data captions | The JetBrains Mono Project Authors — https://github.com/JetBrains/JetBrainsMono |

The font files are redistributed under the SIL Open Font License 1.1. The full
license text is available at https://openfontlicense.org/open-font-license-official-text/.
The subsetting process preserves the original outlines and metadata.

## Data and profile assets

- Contribution calendar and repository metadata: GitHub public pages and REST
  API for https://github.com/omnifj. Data belongs to its respective author;
  GitHub's terms of service apply.
- Avatar: the public GitHub avatar for `omnifj`, downloaded by
  `scripts/sync-contributions.mjs` and shown only to identify the profile
  owner.
- Repository names, descriptions and language labels are shown as returned by
  the public GitHub REST API.

## Build tooling

- [Vite](https://vite.dev/) — MIT License.
- Node.js built-in test runner and APIs — used only at development/build time.
