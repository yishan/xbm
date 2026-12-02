# UI Perspective Shots

A live shot stage for product UI: a sample-data 需求收件看板 or another gallery demo filmed on a tilted plane with depth of field, light falloff, grain and constant-speed camera drifts, using the camera and look numbers from [pritamux/ui-perspective-shots](https://github.com/pritamux/ui-perspective-shots) (MIT).

## Run

```sh
bun install && bun run dev   # http://localhost:5173/ui-perspective-shots/
```

`Copy shot` copies the current frame as a `STILLS` entry for the upstream kit's `project.js`, so the same framing can be rendered at 3840×2160 with `SCALE=2 node kit/render.cjs stills 1`.
