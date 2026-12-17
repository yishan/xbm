#!/usr/bin/env bun
/**
 * Build every demo under apps/<slug>/ and assemble one static site in ./dist:
 *
 *   dist/index.html        index page listing all demos (newest first)
 *   dist/demos.json        the same list as JSON, for yishan.li's "随手试验" section (fetched at its build time)
 *   dist/<slug>/           apps/<slug>/dist (each app sets vite `base: "/<slug>/"`)
 *   dist/_thumbs/<slug>.png  copied from apps/<slug>/artifacts/screenshot.png (if present)
 *   dist/_thumbs/<slug>-dark.png  copied from apps/<slug>/artifacts/screenshot-dark.png (if present)
 *   (both screenshots come from scripts/shoot.ts; the index and yishan.li pick one by color scheme)
 *
 * Every HTML file under dist/<slug>/ (recursive) with a </body> also gets a small fixed "← XG Experiments" pill
 * linking back to the index (injectHomeLink) — apps should not add their own.
 *
 * Every HTML file under dist/ (index included) also gets a vendored Skullet skeleton
 * (injectSkulletAll): styles + boot script from scripts/vendor/skullet/, copied to dist/_skullet/.
 * skullet@0.0.3, MIT, https://skullet.lochie.me/ — no runtime CDN. Idempotent.
 *
 * Update records: a tracking entry may carry `updates: [{ date, version, changes }]` (`built` stays the first
 * release date). Each top-level HTML page of that demo gets a small fixed "更新记录" panel (bottom-right,
 * injectUpdateLog), the index card shows the latest update, and dist/demos.json includes `built` + `updates`.
 *
 * Used by Cloudflare Workers deployment (via scripts/build-all.sh + `cf deploy --prebuilt`). Run locally with:
 *   bash scripts/build-all.sh            # all apps
 *   bash scripts/build-all.sh obsidian-ui  # only some apps (index still lists built ones)
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { join, relative, resolve } from "node:path"

const ROOT = resolve(import.meta.dir, "..")
const APPS = join(ROOT, "apps")
const OUT = join(ROOT, "dist")
const SITE = "https://li.yishan.app"
const SITE_NAME = "XG Experiments"
const HOME_TITLE = "XG Experiments — 开源前端与 AI 交互在线实验室 | Yishan"
const HOME_DESC = "精选 GitHub 与 X 社区优质 MIT 开源项目，提供零配置本地部署与在线交互体验。涵盖 UI 组件实验、文档排版、图像算法与 AI 交互工具，持续更新中。"
const HOME_KEYWORDS = "XG Experiments, 开源项目在线体验, MIT 开源工具, 前端交互实验室, UI 组件 Demo, AI 交互实验, GitHub 精选, Yishan"

type Update = { date: string; version?: string; changes?: string }
type Demo = { slug: string; name: string; description: string; thumb: string | null; thumbDark: string | null; date: string | null; updates: Update[] }

function run(cmd: string[], cwd: string): boolean {
  console.log(`[build-all] (${cwd.replace(ROOT + "/", "")}) $ ${cmd.join(" ")}`)
  const p = Bun.spawnSync(cmd, { cwd, stdout: "inherit", stderr: "inherit", env: process.env })
  return p.exitCode === 0
}

function stripMd(s: string): string {
  return s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/(^|\s)[*_]([^*_]+)[*_](?=\s|[.,;:!?)]|$)/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim()
}

/** Name = first "# heading"; description = first paragraph after it (falls back to the heading). */
function readMeta(dir: string, slug: string): { name: string; description: string } {
  const readme = join(dir, "README.md")
  if (!existsSync(readme)) return { name: slug, description: "" }
  const lines = readFileSync(readme, "utf8").split(/\r?\n/)
  let name = slug
  let i = 0
  for (; i < lines.length; i++) {
    const m = lines[i].match(/^#\s+(.+)/)
    if (m) { name = stripMd(m[1]); i++; break }
    if (lines[i].trim()) { i = 0; break }
  }
  const para: string[] = []
  for (; i < lines.length; i++) {
    const l = lines[i].trim()
    if (!l) { if (para.length) break; continue }
    if (/^(#|```|\||<|>|-{3,}|!\[)/.test(l)) { if (para.length) break; continue }
    para.push(l)
  }
  let description = stripMd(para.join(" "))
  if (description.length > 240) description = description.slice(0, 237).replace(/\s+\S*$/, "") + "…"
  return { name, description }
}

/** Build date per slug, from the `built` field the nightly appends to tracking/seen-bookmarks.json. */
function readBuiltDates(): Map<string, string> {
  const file = join(ROOT, "tracking", "seen-bookmarks.json")
  const dates = new Map<string, string>()
  if (!existsSync(file)) return dates
  const { built = [] } = JSON.parse(readFileSync(file, "utf8")) as { built?: { slug?: string; built?: string }[] }
  for (const b of built) if (b.slug && b.built) dates.set(b.slug, b.built)
  return dates
}

/** Update records per slug (`updates: [{ date, version, changes }]` on the tracking entry), oldest first. */
function readUpdates(): Map<string, Update[]> {
  const file = join(ROOT, "tracking", "seen-bookmarks.json")
  const out = new Map<string, Update[]>()
  if (!existsSync(file)) return out
  const { built = [] } = JSON.parse(readFileSync(file, "utf8")) as { built?: { slug?: string; updates?: Update[] }[] }
  for (const b of built) {
    if (!b.slug || !Array.isArray(b.updates)) continue
    const ups = b.updates.filter((u) => u && typeof u.date === "string").sort((x, y) => x.date.localeCompare(y.date))
    if (ups.length) out.set(b.slug, ups)
  }
  return out
}

/** Newest first; undated demos last, then by slug. */
function byDateDesc(a: Demo, b: Demo): number {
  return (b.date ?? "").localeCompare(a.date ?? "") || a.slug.localeCompare(b.slug)
}

function demosJson(demos: Demo[]): string {
  return JSON.stringify(
    {
      site: `${SITE}/`,
      count: demos.length,
      demos: demos.map((d) => ({
        slug: d.slug,
        title: d.name,
        desc: d.description,
        thumb: d.thumb ? `${SITE}${d.thumb}` : null,
        thumbDark: d.thumbDark ? `${SITE}${d.thumbDark}` : null,
        date: d.date,
        built: d.date,
        updates: d.updates,
        url: `${SITE}/${d.slug}/`,
      })),
    },
    null,
    2,
  ) + "\n"
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!)
}

function buildApp(slug: string): boolean {
  const dir = join(APPS, slug)
  if (!run(["bun", "install", "--frozen-lockfile"], dir)) {
    console.warn(`[build-all] ${slug}: frozen install failed, retrying with plain bun install`)
    if (!run(["bun", "install"], dir)) return false
  }
  if (!run(["bun", "run", "build"], dir)) return false
  const appDist = join(dir, "dist")
  if (!existsSync(join(appDist, "index.html"))) {
    console.error(`[build-all] ${slug}: no dist/index.html after build`)
    return false
  }
  const html = readFileSync(join(appDist, "index.html"), "utf8")
  if (!html.includes(`/${slug}/`)) {
    console.warn(`[build-all] ${slug}: dist/index.html has no "/${slug}/" asset paths — is vite \`base: "/${slug}/"\` set?`)
  }
  cpSync(appDist, join(OUT, slug), { recursive: true })
  return true
}

/**
 * Self-contained "← XG Experiments" pill injected before </body> of every built demo page.
 * target="_top" so it also leaves the app when a page is shown in an iframe (answer-me-with-html).
 * `all:initial` shields it from app CSS (Tailwind preflight, global `a` styles, …).
 * Note: Analytics is handled automatically by Cloudflare Web Analytics (auto-install on the yishan.app zone).
 */
const HOME_LINK_ID = "xbm-home-link"
const HOME_LINK_SNIPPET = `<style id="${HOME_LINK_ID}-style">#${HOME_LINK_ID}{all:initial;position:fixed;z-index:2147483000;left:calc(10px + env(safe-area-inset-left,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px));display:inline-flex;align-items:center;box-sizing:border-box;min-height:28px;padding:0 10px;border-radius:999px;border:1px solid #3f3f46;background:#18181b;box-shadow:0 1px 2px rgba(0,0,0,.2);color:#e4e4e7;font:500 12px/16px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:0;text-decoration:none;white-space:nowrap;cursor:pointer;touch-action:manipulation;transition:background-color .15s ease-out,color .15s ease-out,opacity .15s ease-out}#${HOME_LINK_ID}::after{content:"";position:absolute;inset:-8px -4px}#${HOME_LINK_ID}:hover,#${HOME_LINK_ID}:focus-visible{color:#fafafa;background:#27272a}#${HOME_LINK_ID}:focus-visible{outline:2px solid #a1a1aa;outline-offset:2px}#${HOME_LINK_ID} .xbm-hl-t{all:unset;margin-left:.5ch}@media (max-width:479.98px){#${HOME_LINK_ID}{width:32px;min-height:32px;padding:0;justify-content:center;opacity:.72;font-size:14px}#${HOME_LINK_ID}::after{inset:-6px}#${HOME_LINK_ID}:hover,#${HOME_LINK_ID}:focus-visible,#${HOME_LINK_ID}:active{opacity:1}#${HOME_LINK_ID} .xbm-hl-t{display:none}}@media print{#${HOME_LINK_ID}{display:none!important}}</style><a id="${HOME_LINK_ID}" href="${SITE}/" target="_top" title="All demos · li.yishan.app" aria-label="Back to XG Experiments"><span aria-hidden="true">←</span><span class="xbm-hl-t">XG Experiments</span></a>`

function htmlFiles(dir: string): string[] {
  const out: string[] = []
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) out.push(...htmlFiles(p))
    else if (/\.html?$/i.test(name)) out.push(p)
  }
  return out
}

/** Pages that already ship a Content-Security-Policy meta (am-rendered HTML in answer-me-with-html). */
function hasCspMeta(html: string): boolean {
  return /http-equiv=["']Content-Security-Policy["']/i.test(html)
}

/** Inject HOME_LINK_SNIPPET into every HTML file under dist/<slug>/ (idempotent; skips files without </body>). */
function injectHomeLink(slug: string): number {
  let n = 0
  for (const file of htmlFiles(join(OUT, slug))) {
    const html = readFileSync(file, "utf8")
    if (html.includes(`id="${HOME_LINK_ID}"`)) continue
    const i = html.toLowerCase().lastIndexOf("</body>")
    if (i < 0) {
      console.log(`[build-all] ${slug}: no </body>, skipped home link in ${relative(OUT, file)}`)
      continue
    }
    // am pages hash-lock script-src; drop the analytics scripts, keep the pill (style + anchor only).
    const snippet = hasCspMeta(html) ? HOME_LINK_SNIPPET.replace(ANALYTICS_SNIPPET, "") : HOME_LINK_SNIPPET
    writeFileSync(file, html.slice(0, i) + snippet + "\n" + html.slice(i))
    n++
  }
  return n
}

/**
 * Self-contained "更新记录" panel (a <details> pill, bottom-right) injected before </body> of each top-level HTML
 * page of a demo that has update records: first release date, then each update date, upstream version, changes.
 * Follows prefers-color-scheme; `all:initial` shields it from app CSS.
 */
const UPDATE_LOG_ID = "xbm-update-log"
function updateLogSnippet(built: string | null, updates: Update[]): string {
  const I = UPDATE_LOG_ID
  const rows = [
    ...updates.slice().reverse().map((u) => `<li><b>${esc(u.date)}</b>${u.version ? ` · <code>${esc(u.version)}</code>` : ""}${u.changes ? `<br>${esc(u.changes)}` : ""}</li>`),
    built ? `<li><b>${esc(built)}</b> · 首次发布</li>` : "",
  ].join("")
  const css = `#${I}{all:initial;position:fixed;z-index:2147482999;right:calc(10px + env(safe-area-inset-right,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px));max-width:min(360px,calc(100vw - 180px));font:12px/1.5 ui-sans-serif,system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#27272a}#${I} summary{all:unset;position:relative;display:inline-flex;align-items:center;box-sizing:border-box;min-height:28px;float:right;cursor:pointer;padding:0 10px;border-radius:999px;border:1px solid #d4d4d8;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.08);font:500 12px/16px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}#${I} summary::after{content:"";position:absolute;inset:-8px -4px}#${I} summary:focus-visible{outline:2px solid #a1a1aa;outline-offset:2px}#${I} .b{clear:both;margin-bottom:6px;padding:10px 12px;border-radius:10px;border:1px solid rgba(0,0,0,.12);background:rgba(255,255,255,.96);box-shadow:0 4px 16px rgba(0,0,0,.12);max-height:50vh;overflow:auto}#${I} ul{margin:0;padding:0 0 0 14px}#${I} li{margin:0 0 6px}#${I} b{font-weight:600}#${I} code{font:11px ui-monospace,SFMono-Regular,Menlo,monospace}#${I} h4{all:unset;display:block;font-weight:600;margin-bottom:6px}@media (prefers-color-scheme:dark){#${I}{color:#e4e4e7}#${I} summary{border-color:#3f3f46;background:#18181b}#${I} .b{border-color:rgba(255,255,255,.16);background:rgba(24,24,27,.96)}}@media print{#${I}{display:none!important}}`
  const last = updates[updates.length - 1]
  return `<style id="${I}-style">${css}</style><details id="${I}"><summary title="更新记录">更新 ${esc(last.date)}${last.version ? ` · ${esc(last.version)}` : ""}</summary><div class="b"><h4>更新记录</h4><ul>${rows}</ul></div></details>`
}

/** Inject the update panel into each top-level dist/<slug>/*.html (idempotent; nested pages are left alone). */
function injectUpdateLog(slug: string, built: string | null, updates: Update[]): number {
  if (!updates.length) return 0
  const snippet = updateLogSnippet(built, updates)
  let n = 0
  for (const name of readdirSync(join(OUT, slug))) {
    const file = join(OUT, slug, name)
    if (!/\.html?$/i.test(name) || statSync(file).isDirectory()) continue
    const html = readFileSync(file, "utf8")
    if (html.includes(`id="${UPDATE_LOG_ID}"`)) continue
    const i = html.toLowerCase().lastIndexOf("</body>")
    if (i < 0) continue
    writeFileSync(file, html.slice(0, i) + snippet + "\n" + html.slice(i))
    n++
  }
  return n
}

function jsonLdTag(data: unknown, attr = ""): string {
  const json = JSON.stringify(data).replace(/<\/script/gi, "<\\/script")
  return `<script type="application/ld+json"${attr ? ` ${attr}` : ""}>${json}</script>`
}

function demoLastMod(d: Demo): string | null {
  if (d.updates.length) return d.updates[d.updates.length - 1].date
  return d.date
}

/**
 * Inject non-destructive TDK, Open Graph, Twitter Card, canonical URL, and WebApplication JSON-LD
 * into top-level HTML files of each built demo (idempotent via data-xbm-seo).
 */
function injectDemoMeta(demo: Demo): number {
  let n = 0
  const dir = join(OUT, demo.slug)
  const fallbackDesc = `${demo.name} — 开源项目在线交互体验，来自 ${SITE_NAME}。`
  const desc = demo.description || fallbackDesc
  const imageUrl = demo.thumb ? `${SITE}${demo.thumb}` : null
  const keywords = `${demo.name}, ${demo.slug}, 在线演示, 开源工具, MIT, ${SITE_NAME}`

  for (const name of readdirSync(dir)) {
    const file = join(dir, name)
    if (!/\.html?$/i.test(name) || statSync(file).isDirectory()) continue
    let html = readFileSync(file, "utf8")
    if (html.includes("data-xbm-seo")) continue

    const headIdx = html.toLowerCase().lastIndexOf("</head>")
    if (headIdx < 0) continue

    const pagePath = name.toLowerCase() === "index.html" ? `/${demo.slug}/` : `/${demo.slug}/${name}`
    const pageUrl = `${SITE}${pagePath}`

    let fullTitle = `${demo.name} — 在线体验 | ${SITE_NAME}`
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
    if (titleMatch) {
      const existing = titleMatch[1].replace(/\s+/g, " ").trim()
      if (existing && existing.includes(SITE_NAME)) {
        fullTitle = existing
      } else {
        const base = existing && !/^(vite|vite \+ react|vite \+ react \+ ts|react app|document)$/i.test(existing)
          ? existing
          : demo.name
        fullTitle = `${base} — 在线体验 | ${SITE_NAME}`
        html = html.replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title>${esc(fullTitle)}</title>`)
      }
    }

    const tags: string[] = []
    if (!titleMatch) tags.push(`<title>${esc(fullTitle)}</title>`)
    if (!/<meta\s+[^>]*name=["']description["']/i.test(html)) {
      tags.push(`<meta name="description" content="${esc(desc)}">`)
    }
    if (!/<meta\s+[^>]*name=["']keywords["']/i.test(html)) {
      tags.push(`<meta name="keywords" content="${esc(keywords)}">`)
    }
    if (!/<link\s+[^>]*rel=["']canonical["']/i.test(html)) {
      tags.push(`<link rel="canonical" href="${esc(pageUrl)}">`)
    }
    if (!/<meta\s+[^>]*property=["']og:type["']/i.test(html)) {
      tags.push(`<meta property="og:type" content="website">`)
    }
    if (!/<meta\s+[^>]*property=["']og:site_name["']/i.test(html)) {
      tags.push(`<meta property="og:site_name" content="${esc(SITE_NAME)}">`)
    }
    if (!/<meta\s+[^>]*property=["']og:url["']/i.test(html)) {
      tags.push(`<meta property="og:url" content="${esc(pageUrl)}">`)
    }
    if (!/<meta\s+[^>]*property=["']og:title["']/i.test(html)) {
      tags.push(`<meta property="og:title" content="${esc(fullTitle)}">`)
    }
    if (!/<meta\s+[^>]*property=["']og:description["']/i.test(html)) {
      tags.push(`<meta property="og:description" content="${esc(desc)}">`)
    }
    if (imageUrl && !/<meta\s+[^>]*property=["']og:image["']/i.test(html)) {
      tags.push(`<meta property="og:image" content="${esc(imageUrl)}">`)
    }
    if (!/<meta\s+[^>]*name=["']twitter:card["']/i.test(html)) {
      tags.push(`<meta name="twitter:card" content="${imageUrl ? "summary_large_image" : "summary"}">`)
    }
    if (!/<meta\s+[^>]*name=["']twitter:title["']/i.test(html)) {
      tags.push(`<meta name="twitter:title" content="${esc(fullTitle)}">`)
    }
    if (!/<meta\s+[^>]*name=["']twitter:description["']/i.test(html)) {
      tags.push(`<meta name="twitter:description" content="${esc(desc)}">`)
    }
    if (imageUrl && !/<meta\s+[^>]*name=["']twitter:image["']/i.test(html)) {
      tags.push(`<meta name="twitter:image" content="${esc(imageUrl)}">`)
    }

    const ld: Record<string, unknown> = {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: demo.name,
      description: desc,
      url: pageUrl,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Web",
      isAccessibleForFree: true,
      author: { "@type": "Person", name: "Yishan", url: "https://yishan.li" },
    }
    if (imageUrl) ld.image = imageUrl
    if (demo.date) ld.datePublished = demo.date
    const lastMod = demoLastMod(demo)
    if (lastMod) ld.dateModified = lastMod
    tags.push(jsonLdTag(ld, 'data-xbm-seo="1"'))

    const nextHeadIdx = html.toLowerCase().lastIndexOf("</head>")
    html = html.slice(0, nextHeadIdx) + tags.join("\n") + "\n" + html.slice(nextHeadIdx)
    writeFileSync(file, html)
    n++
  }
  return n
}

function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`
}

function sitemapXml(demos: Demo[]): string {
  const latest = demos.map(demoLastMod).filter((d): d is string => Boolean(d)).sort().pop() ?? null
  const urls = [
    `  <url>\n    <loc>${SITE}/</loc>${latest ? `\n    <lastmod>${esc(latest)}</lastmod>` : ""}\n    <priority>1.0</priority>\n  </url>`,
    ...demos.map((d) => {
      const mod = demoLastMod(d)
      return `  <url>\n    <loc>${SITE}/${esc(d.slug)}/</loc>${mod ? `\n    <lastmod>${esc(mod)}</lastmod>` : ""}\n    <priority>0.8</priority>\n  </url>`
    }),
  ].join("\n")
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

function indexHtml(demos: Demo[]): string {
  const ogThumb = demos.find((d) => d.thumb)?.thumb ?? null
  const ogImage = ogThumb ? `${SITE}${ogThumb}` : null
  const homeLd = jsonLdTag({
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: HOME_TITLE,
    description: HOME_DESC,
    url: `${SITE}/`,
    inLanguage: "zh-CN",
    author: { "@type": "Person", name: "Yishan", url: "https://yishan.li" },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: demos.length,
      itemListElement: demos.map((d, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: d.name,
        url: `${SITE}/${d.slug}/`,
      })),
    },
  })
  const cards = demos
    .map((d) => {
      const img = d.thumb
        ? `<img src="${esc(d.thumb)}" alt="${esc(d.name)} screenshot" loading="lazy" decoding="async">`
        : `<div class="ph">${esc(d.slug)}</div>`
      const thumb = d.thumb && d.thumbDark
        ? `<picture><source srcset="${esc(d.thumbDark)}" media="(prefers-color-scheme: dark)">${img}</picture>`
        : img
      return `      <li>
        <a class="card" href="/${esc(d.slug)}/">
          <div class="thumb">${thumb}</div>
          <div class="body">
            <h2>${esc(d.name)}</h2>
            <p>${esc(d.description || "—")}</p>
            ${d.updates.length ? (() => { const u = d.updates[d.updates.length - 1]; return `<span class="upd" title="${esc(u.changes ?? "")}">更新 <time datetime="${esc(u.date)}">${esc(u.date)}</time>${u.version ? ` · ${esc(u.version)}` : ""}${d.updates.length > 1 ? ` · 共 ${d.updates.length} 次` : ""}</span>` })() : ""}
            <span class="url">${d.date ? `<time datetime="${esc(d.date)}">${esc(d.date)}</time> · ` : ""}li.yishan.app/${esc(d.slug)}/</span>
          </div>
        </a>
      </li>`
    })
    .join("\n")
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(HOME_TITLE)}</title>
<meta name="description" content="${esc(HOME_DESC)}">
<meta name="keywords" content="${esc(HOME_KEYWORDS)}">
<meta name="author" content="Yishan">
<meta name="theme-color" content="#fafafa" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#09090b" media="(prefers-color-scheme: dark)">
<link rel="canonical" href="${SITE}/">
<meta property="og:type" content="website">
<meta property="og:locale" content="zh_CN">
<meta property="og:site_name" content="${esc(SITE_NAME)}">
<meta property="og:url" content="${SITE}/">
<meta property="og:title" content="${esc(HOME_TITLE)}">
<meta property="og:description" content="${esc(HOME_DESC)}">
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}">` : ""}
<meta name="twitter:card" content="${ogImage ? "summary_large_image" : "summary"}">
<meta name="twitter:title" content="${esc(HOME_TITLE)}">
<meta name="twitter:description" content="${esc(HOME_DESC)}">
${ogImage ? `<meta name="twitter:image" content="${esc(ogImage)}">` : ""}
${homeLd}
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%2318181b'/%3E%3Ctext x='16' y='21' font-family='monospace' font-size='11' font-weight='700' fill='%23fafafa' text-anchor='middle'%3EXGE%3C/text%3E%3C/svg%3E">
<style>
  :root { color-scheme: light dark; --bg:#fafafa; --card:#ffffff; --line:#e4e4e7; --line-hover:#a1a1aa; --ph:#f4f4f5; --fg:#18181b; --mute:#52525b; --dim:#71717a; }
  @media (prefers-color-scheme: dark) {
    :root { --bg:#09090b; --card:#111113; --line:#27272a; --line-hover:#52525b; --ph:#18181b; --fg:#fafafa; --mute:#a1a1aa; --dim:#71717a; }
  }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--fg); font:15px/1.55 ui-sans-serif, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif; -webkit-font-smoothing:antialiased; }
  main { max-width:1120px; margin:0 auto; padding:64px 24px 80px; }
  header .top { display:flex; align-items:baseline; justify-content:space-between; gap:16px; flex-wrap:wrap; }
  header h1 { margin:0; font-size:32px; letter-spacing:-0.02em; font-weight:650; }
  header .by { color:var(--dim); font:13px ui-monospace, SFMono-Regular, Menlo, monospace; text-decoration:none; }
  header .by:hover, header .by:focus-visible { color:var(--mute); text-decoration:underline; text-underline-offset:3px; }
  header p { margin:8px 0 0; color:var(--mute); }
  header .zh { color:var(--dim); font-size:14px; margin-top:2px; }
  ul { list-style:none; margin:40px 0 0; padding:0; display:grid; gap:20px; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); }
  .card { display:flex; flex-direction:column; height:100%; color:inherit; text-decoration:none; background:var(--card); border:1px solid var(--line); border-radius:14px; overflow:hidden; transition:border-color .15s, transform .15s; }
  .card:hover, .card:focus-visible { border-color:var(--line-hover); transform:translateY(-2px); outline:none; }
  .thumb { aspect-ratio:16/10; background:var(--ph); border-bottom:1px solid var(--line); overflow:hidden; }
  .thumb picture { display:contents; }
  .thumb img { width:100%; height:100%; object-fit:cover; object-position:top; display:block; }
  .ph { height:100%; display:grid; place-items:center; color:var(--dim); font-family:ui-monospace, SFMono-Regular, Menlo, monospace; }
  .body { padding:16px 18px 18px; display:flex; flex-direction:column; gap:8px; flex:1; }
  h2 { margin:0; font-size:17px; font-weight:600; }
  .body p { margin:0; color:var(--mute); font-size:14px; flex:1; }
  .upd { align-self:flex-start; color:var(--mute); font:12px ui-monospace, SFMono-Regular, Menlo, monospace; border:1px solid var(--line); border-radius:999px; padding:1px 8px; }
  .url { color:var(--dim); font:12px ui-monospace, SFMono-Regular, Menlo, monospace; }
  footer { margin-top:48px; color:var(--dim); font-size:13px; }
  footer a { color:var(--mute); }
  @media (prefers-reduced-motion: reduce) { .card { transition:none; } .card:hover { transform:none; } }
</style>
</head>
<body>
<main>
  <header>
    <div class="top">
      <h1>XG Experiments</h1>
      <a class="by" href="https://yishan.li" title="Yishan — 产品 &amp; 用户体验设计">yishan.li</a>
    </div>
    <p>来自 X 书签和 GitHub 星标的技术 demo</p>
  </header>
  <ul data-xbm-skel="gallery">
${cards}
  </ul>
  <footer>${demos.length} demos · source: <a href="https://github.com/yishan/xbm">github.com/yishan/xbm</a> · by <a href="https://yishan.li" title="Yishan — 产品 &amp; 用户体验设计">yishan.li</a></footer>
</main>
</body>
</html>
`
}

/**
 * Skullet (skullet@0.0.3) page skeleton. Assets are vendored under scripts/vendor/skullet
 * and copied to dist/_skullet/ so production does not fetch a CDN. The boot script is
 * classic (parser-blocking) and sits after the home pill / update log so it runs before
 * deferred app modules. Head snippet hides the page until boot draws a skeleton, and
 * gives up after 12s if the script never arrives.
 */
const SKULLET_VENDOR = join(ROOT, "scripts/vendor/skullet")
const SKULLET_HEAD = `<script id="xbm-skullet-hold">document.documentElement.classList.add("xbm-hold");setTimeout(function(){document.documentElement.classList.remove("xbm-hold")},12e3)</script><style id="xbm-skullet-hold-style">html.xbm-hold body::before{content:"";position:fixed;inset:0;z-index:2147481000;background:Canvas;pointer-events:none}html.xbm-hold [data-xbm-skel]{visibility:hidden}@media(prefers-color-scheme:light){:root{--skullet-base:rgb(0 0 0 / .08);--skullet-highlight:rgb(255 255 255 / .7)}}@media(prefers-color-scheme:dark){:root{--skullet-base:rgb(255 255 255 / .1);--skullet-highlight:rgb(255 255 255 / .16)}}:root{--skullet-radius:8px}@media print{html.xbm-hold body::before{content:none!important}}</style><link rel="stylesheet" href="/_skullet/styles.css" id="xbm-skullet-css">`
const SKULLET_BOOT_TAG = `<script id="xbm-skullet-boot" src="/_skullet/boot.js"></script>`

function copySkulletAssets() {
  const dest = join(OUT, "_skullet")
  mkdirSync(dest, { recursive: true })
  for (const name of ["boot.js", "styles.css", "LICENSE"]) {
    const from = join(SKULLET_VENDOR, name)
    if (!existsSync(from)) throw new Error(`[build-all] missing vendored skullet file ${from}`)
    cpSync(from, join(dest, name))
  }
}

function injectSkullet(html: string): string {
  if (html.includes('id="xbm-skullet-boot"')) return html
  // Hash-only CSP pages (am render) cannot load /_skullet/* or extra inline scripts.
  if (hasCspMeta(html)) return html
  let out = html
  const head = out.toLowerCase().lastIndexOf("</head>")
  if (head >= 0) out = out.slice(0, head) + SKULLET_HEAD + out.slice(head)
  const body = out.toLowerCase().lastIndexOf("</body>")
  if (body < 0) return out
  return out.slice(0, body) + SKULLET_BOOT_TAG + "\n" + out.slice(body)
}

/** Inject the skeleton into every HTML file under dist/ (index included). Idempotent. */
function injectSkulletAll(): number {
  let n = 0
  for (const file of htmlFiles(OUT)) {
    const html = readFileSync(file, "utf8")
    const next = injectSkullet(html)
    if (next === html) continue
    writeFileSync(file, next)
    n++
  }
  return n
}

/**
 * Emit Cloudflare Build Output Specification (.cloudflare/output/v0/) for assets-only
 * Workers Static Assets deployment via `cf deploy --prebuilt`.
 */
function emitCloudflareOutput() {
  const cfOut = join(ROOT, ".cloudflare", "output", "v0")
  const workerDir = join(cfOut, "workers", "default")
  const assetsDir = join(workerDir, "assets")
  rmSync(join(ROOT, ".cloudflare", "output"), { recursive: true, force: true })
  mkdirSync(assetsDir, { recursive: true })
  writeFileSync(
    join(cfOut, "config.json"),
    JSON.stringify({ buildContext: { isPreview: false } }, null, 2) + "\n",
  )
  writeFileSync(
    join(workerDir, "worker.config.json"),
    JSON.stringify(
      {
        name: "xbm",
        compatibilityDate: "2026-09-25",
        domains: ["li.yishan.app"],
        assets: {
          htmlHandling: "force-trailing-slash",
        },
      },
      null,
      2,
    ) + "\n",
  )
  cpSync(OUT, assetsDir, { recursive: true })
}

function main() {
  const only = new Set(process.argv.slice(2))
  const slugs = readdirSync(APPS)
    .filter((s) => !s.startsWith(".") && statSync(join(APPS, s)).isDirectory() && existsSync(join(APPS, s, "package.json")))
    .filter((s) => only.size === 0 || only.has(s))
    .sort()
  if (slugs.length === 0) throw new Error("no apps found under apps/*/package.json")

  rmSync(OUT, { recursive: true, force: true })
  mkdirSync(join(OUT, "_thumbs"), { recursive: true })
  copySkulletAssets()

  const dates = readBuiltDates()
  const updates = readUpdates()
  const demos: Demo[] = []
  const failed: string[] = []
  for (const slug of slugs) {
    console.log(`\n[build-all] ===== ${slug} =====`)
    if (!buildApp(slug)) { failed.push(slug); continue }
    const injected = injectHomeLink(slug)
    console.log(`[build-all] ${slug}: injected home link into ${injected} html file(s)`)
    const dir = join(APPS, slug)
    const shot = join(dir, "artifacts", "screenshot.png")
    let thumb: string | null = null
    if (existsSync(shot)) {
      cpSync(shot, join(OUT, "_thumbs", `${slug}.png`))
      thumb = `/_thumbs/${slug}.png`
    }
    const shotDark = join(dir, "artifacts", "screenshot-dark.png")
    let thumbDark: string | null = null
    if (existsSync(shotDark)) {
      cpSync(shotDark, join(OUT, "_thumbs", `${slug}-dark.png`))
      thumbDark = `/_thumbs/${slug}-dark.png`
    }
    const date = dates.get(slug) ?? null
    if (!date) console.warn(`[build-all] ${slug}: no "built" date in tracking/seen-bookmarks.json — listed last, hidden on yishan.li`)
    const ups = updates.get(slug) ?? []
    if (ups.length) console.log(`[build-all] ${slug}: ${ups.length} update record(s), panel in ${injectUpdateLog(slug, date, ups)} html file(s)`)
    const demo: Demo = { slug, ...readMeta(dir, slug), thumb, thumbDark, date, updates: ups }
    const seoCount = injectDemoMeta(demo)
    console.log(`[build-all] ${slug}: injected SEO meta into ${seoCount} html file(s)`)
    demos.push(demo)
  }

  demos.sort(byDateDesc)
  writeFileSync(join(OUT, "index.html"), indexHtml(demos))
  writeFileSync(join(OUT, "demos.json"), demosJson(demos))
  writeFileSync(join(OUT, "robots.txt"), robotsTxt())
  writeFileSync(join(OUT, "sitemap.xml"), sitemapXml(demos))
  const skel = injectSkulletAll()
  console.log(`[build-all] skullet skeleton injected into ${skel} html file(s)`)
  emitCloudflareOutput()
  console.log(`[build-all] emitted .cloudflare/output/v0/ for cf deploy --prebuilt`)
  console.log(`\n[build-all] wrote dist/index.html + dist/demos.json + robots.txt + sitemap.xml with ${demos.length} demos: ${demos.map((d) => d.slug).join(", ")}`)
  if (failed.length) {
    // Fail the deploy rather than silently shipping a site with missing demos.
    console.error(`[build-all] FAILED: ${failed.join(", ")}`)
    process.exit(1)
  }
}

main()
