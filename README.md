# xbm

Sticky monorepo for tech demos picked from X bookmarks and GitHub stars.

- One app per pick under `apps/<slug>/`
- Plans from `skills/project-planning/`
- Dedup state in `tracking/seen-bookmarks.json`
- Bun + shadcn; cloud agents only touch `apps/`

## Live demos

All demos deploy from one Vercel project, one path per app, on **https://li.yishan.app/**:

| Demo | URL |
| --- | --- |
| Index (all demos) | https://li.yishan.app/ |

New `apps/<slug>/` directories are picked up automatically at `https://li.yishan.app/<slug>/` as long as `vite.config.ts` sets `base: "/<slug>/"` (see `AGENTS.md`).

## Build everything (what Vercel runs)

```bash
bash scripts/build-all.sh     # -> dist/index.html + dist/demos.json + dist/<slug>/
bun install && bun scripts/shoot.ts [slug…]  # -> apps/<slug>/artifacts/screenshot(-dark).png (light/dark index thumbnails)
python3 -m http.server 4391 --directory dist   # then open http://localhost:4391/
```

## Run an app

```bash
cd apps/<slug>
bun install
bun run dev   # http://localhost:5173/<slug>/
```
