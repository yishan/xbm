import { useEffect, useRef, useState } from 'react'
import { Columns2, ExternalLink, FileText, Moon, Sun } from 'lucide-react'
import { PageCard } from '@/components/PageCard'
import { PageViewer } from '@/components/PageViewer'
import { Benchmark } from '@/components/Benchmark'
import { Button } from '@/components/ui/button'
import { CATALOG_THEMES, PAGES, THEMES, UPSTREAM } from '@/data/pages'
import type { ModeId, ThemeId } from '@/data/pages'

export default function App() {
  const [activeId, setActiveId] = useState(() => PAGES.find((p) => `#${p.id}` === location.hash)?.id ?? PAGES[0].id)
  const [theme, setTheme] = useState<ThemeId>('blueprint')
  const [catalogTheme, setCatalogTheme] = useState<ThemeId>('comic')
  const [mode, setMode] = useState<ModeId>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  )
  const [view, setView] = useState<'page' | 'split'>('split')
  const viewerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', mode === 'dark')
  }, [mode])

  const activePage = PAGES.find((page) => page.id === activeId) ?? PAGES[0]
  const isCatalog = !!activePage.catalogThemes

  function open(id: string) {
    setActiveId(id)
    viewerRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-8">
      <header className="space-y-3">
        <h1 className="text-2xl sm:text-3xl font-semibold text-foreground">
          Answer me with HTML
        </h1>
        <p className="text-sm text-muted-foreground break-words">
          Agent 只写一份短 Markdown
          草稿，上游 am CLI 把它渲染成带时序图、对比表、时间线、ER、标注、图表、状态步骤和 explorer
          层级的离线单页 HTML。这里用 am CLI v0.6.6 渲染了 10 页：5 页关于 xbm 自己的说明，v0.5 的 er 和「标注」两页示例，v0.5.5
          chart 代码块的「周报数字」页（示例数据，可切换 comic / manga / pop 主题，页面工具栏 A− / A+
          调字号），v0.6 的 state + steps 讲解「一个 PR 从提交到合并」（示例数据），以及
          main@735ae1a 引入的 explorer 讲解「一个功能从需求到上线」（示例数据，到期提醒）。渲染后的页面（用「仅页面」或新窗口打开）可以拖内容区左右边缘，或用工具栏的 Page width 菜单调整宽度并复位。
        </p>
        <p className="text-xs text-muted-foreground">
          上游：
          <a
            href={UPSTREAM}
            target="_blank"
            rel="noreferrer"
            className="text-primary underline-offset-4 hover:underline"
          >
            QingYunA/answer-me-with-html
          </a>
          （MIT）
        </p>
      </header>

      <div className="sticky top-0 z-10 bg-background/90 backdrop-blur py-2 border-b border-border flex flex-wrap gap-2 items-center">
        <span className="text-xs text-muted-foreground select-none">{isCatalog ? '主题（catalog）' : '主题'}</span>
        {(isCatalog ? CATALOG_THEMES : THEMES).map((t) => {
          const active = isCatalog ? catalogTheme === t.id : theme === t.id
          return (
            <Button
              key={t.id}
              variant={active ? 'default' : 'outline'}
              size="sm"
              aria-pressed={active}
              data-testid={`theme-${t.id}`}
              onClick={() => (isCatalog ? setCatalogTheme(t.id) : setTheme(t.id))}
            >
              {t.label}
            </Button>
          )
        })}

        <Button
          variant="outline"
          size="sm"
          data-testid="mode-toggle"
          onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
        >
          {mode === 'dark' ? <Moon /> : <Sun />}
          {mode === 'dark' ? '深色' : '浅色'}
        </Button>

        <Button
          variant={view === 'page' ? 'default' : 'outline'}
          size="sm"
          data-testid="view-page"
          onClick={() => setView('page')}
        >
          <FileText />
          仅页面
        </Button>
        <Button
          variant={view === 'split' ? 'default' : 'outline'}
          size="sm"
          data-testid="view-split"
          onClick={() => setView('split')}
        >
          <Columns2 />
          草稿 vs 页面
        </Button>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PAGES.map((page, i) => (
          <PageCard
            key={page.id}
            page={page}
            index={i}
            active={page.id === activeId}
            onOpen={() => open(page.id)}
          />
        ))}
      </section>

      <section ref={viewerRef} className="scroll-mt-16 space-y-3">
        <h2 className="text-xl font-semibold text-foreground break-words">
          {activePage.title}
        </h2>
        <PageViewer
          page={activePage}
          theme={isCatalog ? catalogTheme : theme}
          mode={mode}
          view={view}
        />
      </section>

      <Benchmark />

      <footer className="text-xs text-muted-foreground space-y-1">
        <p className="break-words">
          页面由上游 am CLI（MIT License, Copyright (c) 2026 Answer me with HTML
          contributors）在提交时渲染，HTML 已提交到 public/pages/。未使用 am
          video / ElevenLabs。xbm demo 流程示例。
        </p>
        <p>
          <a
            href={UPSTREAM}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
          >
            <ExternalLink className="size-3" />
            QingYunA/answer-me-with-html
          </a>
        </p>
      </footer>
    </div>
  )
}
