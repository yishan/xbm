export type ThemeId = 'blueprint' | 'shadcn' | 'paper' | 'comic' | 'manga' | 'pop'
export type ModeId = 'light' | 'dark'

export const THEMES: { id: ThemeId; label: string }[] = [
  { id: 'blueprint', label: 'Blueprint' },
  { id: 'shadcn', label: 'Card (shadcn)' },
  { id: 'paper', label: 'Long-read (paper)' },
]

export const CATALOG_THEMES: { id: ThemeId; label: string }[] = [
  { id: 'comic', label: 'Comic' },
  { id: 'manga', label: 'Manga' },
  { id: 'pop', label: 'Pop' },
]

export type DemoPage = {
  id: string // file stem: public/pages/<id>.html and public/drafts/<id>.md
  title: string
  summary: string
  components: string[] // am components used
  source: string // where the facts come from
  exampleData?: boolean
  catalogThemes?: boolean
}

export const PAGES: DemoPage[] = [
  {
    id: '01-nightly-pipeline',
    title: 'xbm demo pipeline',
    summary: '挑选 → 审批 → 构建 → 开 PR, plus the manual start when approval is late.',
    components: ['sequence', 'flow', 'callout', 'table'],
    source: 'xbm AGENTS.md (generic flow)',
  },
  {
    id: '02-vercel-vs-worker',
    title: 'Vercel frontend vs Cloudflare Worker backend',
    summary: 'The standing backend rule from AGENTS.md as one comparison table and a decision flow.',
    components: ['table', 'flow', 'kv', 'callout'],
    source: 'xbm AGENTS.md (Backends standing rule)',
  },
  {
    id: '03-gallery-timeline',
    title: 'xbm gallery timeline',
    summary: '11 demos live since 2026-09-24, from the first-parent merge log.',
    components: ['timeline', 'table', 'kv', 'callout'],
    source: 'git log --merges --first-parent origin/main (ce5fd1d)',
  },
  {
    id: '04-tcp-reference',
    title: 'TCP three-way handshake (upstream example)',
    summary: 'Upstream examples/tcp.en.md, unchanged, as the reference rendering.',
    components: ['sequence', 'flow', 'callout', 'table'],
    source: 'QingYunA/answer-me-with-html examples/tcp.en.md (RFC 9293)',
  },
  {
    id: '05-ste100-nightly',
    title: 'Demo build procedure (ASD-STE100)',
    summary: 'The build steps written in STE100 style and rendered with style: strict.',
    components: ['list', 'callout', 'table'],
    source: 'xbm AGENTS.md, STE rules from upstream',
  },
  {
    id: '06-er-requirement-change',
    title: '需求变更的数据模型（er · v0.5）',
    summary: 'A product-requirement schema change drawn with the new er component; switch Before / Changes / After under the diagram.',
    components: ['er', 'callout', 'table', 'ask'],
    source: '示例数据 (a made-up task app)',
    exampleData: true,
  },
  {
    id: '07-remark-feedback',
    title: '用「标注」把意见发回给 Agent（Remark · v0.5）',
    summary: 'Turn on 标注, mark blocks as 建议 / 保留 / 疑问 / 关注, add a note, and copy them back to the agent in the Reply.',
    components: ['remark', 'callout', 'table', 'list'],
    source: '示例数据 (a made-up release note draft)',
    exampleData: true,
  },
  {
    id: '08-weekly-numbers',
    title: '周报数字（chart · v0.5.5）',
    summary:
      '柱状图、折线图、环形图都由 chart 代码块从表格画出；用上方按钮切换 comic / manga / pop 主题，页面里的 A− / A+ 调字号。',
    components: ['chart bar', 'chart line', 'chart pie', 'list'],
    source: '示例数据（虚构的一周画廊运营数字）',
    exampleData: true,
    catalogThemes: true,
  },
  {
    id: '09-pr-merge',
    title: '一个 PR 从提交到合并（state + steps · v0.6）',
    summary: '用 state 状态图和 steps 逐步讲解一条虚构 PR 从提交到合并；点状态或步骤会互相同步高亮。',
    components: ['state', 'steps'],
    source: '示例数据（虚构的登录页深色模式 PR）',
    exampleData: true,
  },
  {
    id: '10-feature-to-launch',
    title: '一个功能从需求到上线（explorer · main@735ae1a）',
    summary: '用一个虚构功能「到期提醒」演示 explorer 层级浏览；B 开发、C 评审、D 上线，C 层 diff 带改词标记，节点副标题和双向边。',
    components: ['explorer', 'diff', 'flow'],
    source: '示例数据（虚构任务应用的「到期提醒」功能）',
    exampleData: true,
  },
]

export const pageUrl = (id: string, theme?: ThemeId) =>
  theme === 'manga' || theme === 'pop'
    ? `${import.meta.env.BASE_URL}pages/${id}--${theme}.html`
    : `${import.meta.env.BASE_URL}pages/${id}.html`
export const draftUrl = (id: string) => `${import.meta.env.BASE_URL}drafts/${id}.md`

export const UPSTREAM = 'https://github.com/QingYunA/answer-me-with-html'
export const BENCH_URL = 'https://github.com/QingYunA/answer-me-with-html#why-not-just-ask-for-html'
