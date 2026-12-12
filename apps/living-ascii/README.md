# Living ASCII

yusen-dev/living-ascii in the browser: a still image rebuilt as ~160k swaying three.js shader strands, with every 5×7 cell drawing one of 32 stroke glyphs that turns with the strand beneath it. A 调参台 to drop in your own image and tune density, wind, drift, lean, sun and glyph size/weight, and a 展屏待机 screen that loops sample-data 展厅 / 草地 / 文字 images in 16:9 and 9:16 frames with WebM recording.

## Run
    bun install && bun run dev   # http://localhost:5173/living-ascii/

## Credit
The renderer and shaders in `src/living/*.js` are vendored from [living-ascii](https://github.com/yusen-dev/living-ascii) by Yusen (MIT, see `THIRD_PARTY_LICENSE`), modified where marked "xbm:" (Drift/Lean/Weight uniforms, paper mode for the light theme, dispose()). Sample images are drawn procedurally at runtime (`src/living/samples.ts`); no upstream images are shipped. Uploaded images never leave the browser.
