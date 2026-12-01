import { useMemo, useState } from "react"
import {
  Combobox,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  createComboboxController,
} from "@ui-sdk/react/combobox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@ui-sdk/react/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select"

type GroupId = "docs" | "export" | "theme"

const GROUPS: { id: GroupId; label: string }[] = [
  { id: "docs", label: "文档" },
  { id: "export", label: "导出" },
  { id: "theme", label: "主题" },
]

const COMMANDS: { id: string; group: GroupId; label: string }[] = [
  { id: "open-catalog", group: "docs", label: "打开目录" },
  { id: "open-spec", group: "docs", label: "打开规范" },
  { id: "open-draft", group: "docs", label: "打开草稿" },
  { id: "copy-image", group: "export", label: "复制图片" },
  { id: "export-pdf", group: "export", label: "导出 PDF" },
  { id: "export-html", group: "export", label: "导出 HTML" },
  { id: "theme-light", group: "theme", label: "浅色" },
  { id: "theme-dark", group: "theme", label: "深色" },
  { id: "theme-system", group: "theme", label: "系统" },
]

export function CommandPalette() {
  const controller = useMemo(() => createComboboxController<string>(), [])
  const [open, setOpen] = useState(false)
  const [group, setGroup] = useState<GroupId>("export")
  const [chosen, setChosen] = useState<string | null>(null)
  const items = COMMANDS.filter((item) => item.group === group)

  function highlightFirst(list: typeof items) {
    const first = list[0]?.id
    if (!first) return
    queueMicrotask(() => {
      controller.highlight(first)
    })
  }

  function onGroupChange(next: GroupId) {
    setGroup(next)
    highlightFirst(COMMANDS.filter((item) => item.group === next))
  }

  return (
    <section className="palette" aria-labelledby="palette-title">
      <div className="lab-bar">
        <h2 id="palette-title">命令面板</h2>
        <span className="muted">示例数据</span>
      </div>
      <div className="palette-frame">
        <Dialog
          modal="trap-focus"
          open={open}
          onOpenChange={(next) => {
            setOpen(next)
            if (next) highlightFirst(items)
          }}
        >
          <DialogTrigger className="palette-open" type="button">
            打开命令面板
          </DialogTrigger>
          <DialogContent inline className="palette-dialog">
            <div className="palette-head">
              <DialogTitle className="palette-name">命令</DialogTitle>
              <DialogClose className="text" type="button">
                关闭
              </DialogClose>
            </div>
            <Select
              value={group}
              onValueChange={(value) => {
                if (value) onGroupChange(value as GroupId)
              }}
              virtualFocus
            >
              <SelectTrigger className="palette-select" type="button" aria-label="分组">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="palette-select-list">
                {GROUPS.map((item) => (
                  <SelectItem key={item.id} className="palette-item" value={item.id}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Combobox
              controller={controller}
              value={chosen ?? undefined}
              onValueChange={(value) => setChosen(value ?? null)}
              open
            >
              <ComboboxInput className="palette-query" aria-label="筛选命令" />
              <ComboboxList className="palette-list">
                {items.map((item) => (
                  <ComboboxItem key={item.id} className="palette-item" value={item.id}>
                    {item.label}
                  </ComboboxItem>
                ))}
              </ComboboxList>
            </Combobox>
          </DialogContent>
        </Dialog>
        {chosen ? (
          <p className="palette-chosen">{COMMANDS.find((item) => item.id === chosen)?.label}</p>
        ) : null}
      </div>
    </section>
  )
}
