import { useState, useMemo, useRef } from "react"
import { REQUIREMENTS } from "../board"
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox"
import { Toolbar, ToolbarButton } from "@ui-sdk/react/toolbar"
import { Toggle } from "@ui-sdk/react/toggle"
import { Menu, MenuTrigger, MenuContent, MenuItem, MenuArrow } from "@ui-sdk/react/menu"
import {
  createToaster,
  ToastRegion,
  Toast,
  ToastTitle,
  ToastDescription,
  ToastProgress,
  ToastAction,
  ToastClose,
} from "@ui-sdk/react/toast"
import {
  TriggerMenu,
  TriggerMenuInput,
  TriggerMenuContent,
  TriggerMenuList,
  TriggerMenuItem,
  TriggerMenuEmpty,
} from "@ui-sdk/react/trigger-menu"
import {
  Slider,
  SliderControl,
  SliderTrack,
  SliderIndicator,
  SliderThumb,
  SliderValue,
} from "@ui-sdk/react/slider"
import {
  Calendar,
  CalendarPrevious,
  CalendarHeading,
  CalendarNext,
  CalendarGrid,
  CalendarWeekdays,
  CalendarWeekday,
  CalendarWeeks,
  CalendarDay,
  type CalendarValue,
} from "@ui-sdk/react/calendar"
import {
  Dialog,
  DialogTrigger,
  DialogBackdrop,
  DialogViewport,
  DialogContent,
  DialogTitle,
  DialogClose,
} from "@ui-sdk/react/dialog"
import {
  Carousel,
  CarouselViewport,
  CarouselContent,
  CarouselItem,
  CarouselPrevious,
  CarouselNext,
} from "@ui-sdk/react/carousel"

const ROW_HEIGHT = 32
const VIEWPORT_HEIGHT = 224

const WEEKDAY_CHARS = ["一", "二", "三", "四", "五", "六", "日"]

const MEMBERS = Array.from({ length: 1200 }, (_, i) => {
  const n = String(i + 1).padStart(4, "0")
  return { value: `m-${n}`, label: `示例成员 ${n}` }
})

const ARCHIVE_ENTRIES = Array.from({ length: 30 }, (_, i) => {
  const day = String(i + 1).padStart(2, "0")
  const title = REQUIREMENTS[i % REQUIREMENTS.length].title
  return `归档 · ${title} · 2026-11-${day}`
})

function visibleRows(scrollTop: number, height: number, count: number, row: number) {
  const start = Math.max(0, Math.floor(scrollTop / row) - 4)
  const end = Math.min(count, Math.ceil((scrollTop + height) / row) + 4)
  return { start, end }
}

function scrollForRow(index: number, scrollTop: number, height: number, row: number) {
  const top = index * row
  if (top < scrollTop) return top
  if (top + row > scrollTop + height) return top + row - height
  return scrollTop
}

type TriggerRow = { value: string; label: string }

export function BatchPanel() {
  const [present, setPresent] = useState<Set<string>>(
    () => new Set(REQUIREMENTS.map((r) => r.id))
  )
  const [selected, setSelected] = useState<Set<string>>(() => new Set(["entry", "filter"]))
  const [bold, setBold] = useState<Set<string>>(() => new Set(["entry"]))
  const [durationSeconds, setDurationSeconds] = useState(6)
  const [date, setDate] = useState<string | undefined>(undefined)
  const [scrollTop, setScrollTop] = useState(0)
  const scrollerRef = useRef<HTMLDivElement>(null)

  const rows = useMemo(
    () => REQUIREMENTS.filter((item) => present.has(item.id)),
    [present]
  )

  const toaster = useMemo(() => createToaster(), [])

  const triggers = useMemo(
    () => [{ char: "@", items: MEMBERS, maxVisible: 1200 }],
    []
  )

  const selectedBoldCount = [...selected].filter((id) => bold.has(id)).length
  const boldPressed: boolean | "mixed" =
    selected.size === 0
      ? false
      : selectedBoldCount === 0
        ? false
        : selectedBoldCount === selected.size
          ? true
          : "mixed"

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function handleBoldChange(next: boolean) {
    setBold((prev) => {
      const nextSet = new Set(prev)
      for (const id of selected) {
        if (next) nextSet.add(id)
        else nextSet.delete(id)
      }
      return nextSet
    })
  }

  function clearSelection() {
    setSelected(new Set())
  }

  function handleArchive() {
    if (selected.size === 0) return
    const archivedIds = [...selected]
    const count = archivedIds.length

    setPresent((prev) => {
      const next = new Set(prev)
      for (const id of archivedIds) next.delete(id)
      return next
    })
    setSelected(new Set())
    toaster(`已归档 ${count} 项`, {
      duration: durationSeconds * 1000,
      action: {
        label: "撤销",
        onAction: () => {
          setPresent((prev) => {
            const next = new Set(prev)
            for (const id of archivedIds) next.add(id)
            return next
          })
        },
      },
    })
  }

  function handleMarkComplete() {
    if (selected.size === 0) return
    const count = selected.size
    setSelected(new Set())
    toaster(`已标记 ${count} 项完成`, {
      duration: durationSeconds * 1000,
    })
  }

  function sendNotification() {
    const selectedRows = rows.filter((item) => selected.has(item.id))
    const description =
      selectedRows.length === 0
        ? "0 项"
        : selectedRows.map((item) => item.title).join("、")
    toaster("已通知负责人", {
      description,
      duration: durationSeconds * 1000,
    })
  }

  function handleHighlight(_value: string | null, meta: { index: number }) {
    if (meta.index < 0) return
    const scroller = scrollerRef.current
    if (!scroller) return
    const nextScrollTop = scrollForRow(
      meta.index,
      scroller.scrollTop,
      VIEWPORT_HEIGHT,
      ROW_HEIGHT
    )
    scroller.scrollTop = nextScrollTop
    setScrollTop(nextScrollTop)
  }

  function handleOpenChange(open: boolean) {
    if (open) {
      setScrollTop(0)
      if (scrollerRef.current) {
        scrollerRef.current.scrollTop = 0
      }
    }
  }

  function handleDateChange(value: CalendarValue) {
    if (typeof value === "string") {
      setDate(value)
      const display = new Date(`${value}T00:00:00`).toLocaleDateString("zh-CN")
      toaster(`已排期 ${display}`, {
        duration: durationSeconds * 1000,
      })
    } else {
      setDate(undefined)
    }
  }

  return (
    <section className="batch" aria-labelledby="batch-title">
      <div className="lab-bar">
        <h2 id="batch-title">通知与批量操作</h2>
        <span className="muted">示例数据</span>
      </div>

      <div className="batch-grid">
        <div className="batch-left">
          <Toolbar className="batch-toolbar">
            <Toggle
              aria-label="粗体"
              pressed={boldPressed}
              disabled={selected.size === 0}
              onPressedChange={handleBoldChange}
            >
              B
            </Toggle>

            <Menu>
              <MenuTrigger className="batch-menu-trigger">批量操作</MenuTrigger>
              <MenuContent className="batch-menu-content">
                <MenuArrow />
                <MenuItem
                  disabled={selected.size === 0}
                  onSelect={handleArchive}
                >
                  归档
                </MenuItem>
                <MenuItem
                  disabled={selected.size === 0}
                  onSelect={handleMarkComplete}
                >
                  标记完成
                </MenuItem>
                <MenuItem
                  disabled={selected.size === 0}
                  onSelect={clearSelection}
                >
                  取消选择
                </MenuItem>
              </MenuContent>
            </Menu>

            <ToolbarButton onClick={sendNotification}>发送通知</ToolbarButton>
          </Toolbar>

          <ul className="batch-list">
            {rows.map((item) => (
              <li
                key={item.id}
                className={selected.has(item.id) ? "selected" : ""}
                onClick={(event) => {
                  const target = event.target as HTMLElement
                  if (target.closest('[data-slot="checkbox"]')) return
                  toggleSelected(item.id)
                }}
              >
                <Checkbox
                  checked={selected.has(item.id)}
                  onCheckedChange={() => toggleSelected(item.id)}
                  aria-label={item.title}
                >
                  <CheckboxIndicator />
                </Checkbox>
                <span
                  style={{ fontWeight: bold.has(item.id) ? 600 : undefined }}
                >
                  {item.title}
                </span>
              </li>
            ))}
          </ul>

          <TriggerMenu
            triggers={triggers}
            onHighlight={handleHighlight}
            onOpenChange={handleOpenChange}
          >
            <TriggerMenuInput
              className="batch-comment"
              aria-label="评论"
              placeholder="输入 @ 提及"
              rows={3}
            />
            <TriggerMenuContent className="batch-mentions">
              <TriggerMenuList>
                {(state) => {
                  const items = state.items as Array<
                    string | { value: unknown; label?: string } | null
                  >

                  const mentionRows: TriggerRow[] = items
                    .map((it): TriggerRow | null => {
                      if (typeof it === "string") {
                        return { value: it, label: it }
                      }
                      if (it && "value" in it) {
                        return {
                          value: String(it.value),
                          label: it.label ?? String(it.value),
                        }
                      }
                      return null
                    })
                    .filter((it): it is TriggerRow => it !== null)

                  const { start, end } = visibleRows(
                    scrollTop,
                    VIEWPORT_HEIGHT,
                    mentionRows.length,
                    ROW_HEIGHT
                  )

                  return (
                    <div
                      ref={scrollerRef}
                      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
                      style={{ overflowY: "auto", maxHeight: VIEWPORT_HEIGHT }}
                    >
                      <div
                        style={{
                          position: "relative",
                          height: mentionRows.length * ROW_HEIGHT,
                        }}
                      >
                        {mentionRows.slice(start, end).map((item, offset) => (
                          <TriggerMenuItem
                            key={item.value}
                            value={item.value}
                            label={item.label}
                            index={start + offset}
                            style={{
                              position: "absolute",
                              left: 0,
                              right: 0,
                              top: (start + offset) * ROW_HEIGHT,
                              height: ROW_HEIGHT,
                            }}
                          >
                            {item.label}
                          </TriggerMenuItem>
                        ))}
                      </div>
                    </div>
                  )
                }}
              </TriggerMenuList>
              <TriggerMenuEmpty>无匹配</TriggerMenuEmpty>
            </TriggerMenuContent>
          </TriggerMenu>
        </div>

        <div className="batch-right">
          <Slider
            aria-label="通知时长"
            min={2}
            max={12}
            step={1}
            value={durationSeconds}
            onValueChange={(value) => {
              if (Array.isArray(value)) setDurationSeconds(value[0])
              else setDurationSeconds(value)
            }}
            thumbAlignment="edge"
          >
            <SliderControl>
              <SliderTrack>
                <SliderIndicator />
              </SliderTrack>
              <SliderThumb />
            </SliderControl>
            <SliderValue />
          </Slider>

          <Calendar
            locale="zh-CN"
            weekdayFormat="two-letter"
            weekStartsOn={1}
            value={date}
            onValueChange={handleDateChange}
          >
            <div className="batch-cal-head">
              <CalendarPrevious aria-label="上个月" />
              <CalendarHeading />
              <CalendarNext aria-label="下个月" />
            </div>
            <CalendarGrid>
              <CalendarWeekdays>
                {(index) => (
                  <CalendarWeekday index={index}>
                    {WEEKDAY_CHARS[index]}
                  </CalendarWeekday>
                )}
              </CalendarWeekdays>
              <CalendarWeeks>
                {(cell) => <CalendarDay value={cell.date} />}
              </CalendarWeeks>
            </CalendarGrid>
          </Calendar>

          <Dialog>
            <DialogTrigger className="batch-dialog-trigger">
              查看归档记录
            </DialogTrigger>
            <DialogBackdrop />
            <DialogViewport style={{ overflowY: "auto" }}>
              <DialogContent>
                <div className="batch-dialog-head">
                  <DialogTitle>归档记录</DialogTitle>
                  <DialogClose>关闭</DialogClose>
                </div>
                <ul className="batch-archive-list">
                  {ARCHIVE_ENTRIES.map((entry, index) => (
                    <li key={index}>{entry}</li>
                  ))}
                </ul>
              </DialogContent>
            </DialogViewport>
          </Dialog>

          <Carousel className="batch-carousel">
            <CarouselViewport>
              <CarouselContent>
                {REQUIREMENTS.map((item) => (
                  <CarouselItem key={item.id} className="batch-carousel-item">
                    <div className="batch-card">
                      <strong>{item.title}</strong>
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
            </CarouselViewport>
            <CarouselPrevious aria-label="上一页">‹</CarouselPrevious>
            <CarouselNext aria-label="下一页">›</CarouselNext>
          </Carousel>
        </div>
      </div>

      <ToastRegion toaster={toaster} className="batch-toasts">
        {(toast) => (
          <Toast key={toast.id}>
            <ToastTitle />
            <ToastDescription />
            <ToastProgress />
            <ToastAction />
            <ToastClose aria-label="关闭">×</ToastClose>
          </Toast>
        )}
      </ToastRegion>
    </section>
  )
}
