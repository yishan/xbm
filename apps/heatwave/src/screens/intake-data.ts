import type { Theme } from "../heatwave/params";

export type Category = "设施" | "行政" | "信息化" | "宣传";
export type Item = { id: number; title: string; category: Category; channel: "表单" | "邮件" | "电话"; minute: number };
export type Batch = { no: number; size: number; minute: number };
export type Board = {
  minute: number;
  received: number;
  pending: Item[];
  recent: Item[];
  batches: Batch[];
  nextId: number;
  seed: number;
  times: number[];
};

export const BATCH_SIZE = 8;

export const TITLES: readonly { title: string; category: Category }[] = [
  { title: "会议室投屏故障", category: "信息化" },
  { title: "访客车位预约", category: "行政" },
  { title: "三楼照明更换", category: "设施" },
  { title: "宣传海报印制", category: "宣传" },
  { title: "打印机卡纸", category: "设施" },
  { title: "新员工账号开通", category: "信息化" },
  { title: "工位调整", category: "行政" },
  { title: "年会物料清单", category: "宣传" },
  { title: "茶水间净水滤芯", category: "设施" },
  { title: "会议视频调试", category: "信息化" },
  { title: "门禁权限变更", category: "行政" },
  { title: "活动易拉宝设计", category: "宣传" },
  { title: "空调出风异响", category: "设施" },
  { title: "投影遥控失灵", category: "信息化" },
  { title: "名片批量印制", category: "行政" },
  { title: "宣传册页排版", category: "宣传" },
  { title: "工位电源插座", category: "设施" },
  { title: "访客系统报错", category: "信息化" },
  { title: "办公用品补充", category: "行政" },
  { title: "节日装饰布置", category: "宣传" },
  { title: "门牌标识更新", category: "设施" },
  { title: "邮箱群组建立", category: "信息化" },
  { title: "会议室排期", category: "行政" },
  { title: "文化墙照片墙", category: "宣传" },
];

export const PALETTE: Record<Theme, string[]> = {
  dark: ["#4a1424", "#b3302c", "#ef7a35", "#ffcf75", "#fff4dc"],
  light: ["#f8dcd2", "#f09a6c", "#dd5530", "#a32432", "#f0b13a"],
};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const round2 = (value: number) => Math.round(value * 100) / 100;

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pickTitle = (rng: () => number) =>
  TITLES[Math.floor(rng() * TITLES.length)] ?? TITLES[0]!;

const pickChannel = (rng: () => number): Item["channel"] => {
  const channels: Item["channel"][] = ["表单", "邮件", "电话"];
  return channels[Math.floor(rng() * channels.length)] ?? "表单";
};

export function initialBoard(): Board {
  const seed = 20240517;
  const itemRng = createRng(seed ^ 0xdeadbeef);

  const total = 46;
  const gaps = Array.from({ length: total - 1 }, () => 1 + Math.floor(itemRng() * 2));
  const minutes: number[] = new Array(total);
  minutes[total - 1] = 100;

  for (let i = total - 2; i >= 0; i--) {
    minutes[i] = minutes[i + 1] - gaps[i]!;
  }

  const items: Item[] = [];
  for (let i = 0; i < total; i++) {
    const titleRecord = pickTitle(itemRng);
    items.push({
      id: i + 1,
      title: titleRecord.title,
      category: titleRecord.category,
      channel: pickChannel(itemRng),
      minute: minutes[i]!,
    });
  }

  const pending = items.slice(-5);
  const recent = items.slice(-6).reverse();

  const batches: Batch[] = [
    { no: 1, size: 8, minute: items[7]!.minute },
    { no: 2, size: 8, minute: items[15]!.minute },
    { no: 3, size: 8, minute: items[23]!.minute },
    { no: 4, size: 8, minute: items[31]!.minute },
    { no: 5, size: 9, minute: items[40]!.minute },
  ];

  return {
    minute: 100,
    received: 46,
    pending,
    recent,
    batches,
    nextId: 47,
    seed,
    times: minutes,
  };
}

export function arrive(b: Board, flow = 3): Board {
  const rng = createRng(b.seed);
  const minuteDelta = Math.max(1, Math.round((1 + rng() * 3) * 3 / flow));
  const newMinute = b.minute + minuteDelta;

  const newestRecentTitle = b.recent[0]?.title;
  let titleRecord = pickTitle(rng);

  if (newestRecentTitle !== undefined && titleRecord.title === newestRecentTitle) {
    titleRecord = pickTitle(rng);
  }

  if (newestRecentTitle !== undefined && titleRecord.title === newestRecentTitle) {
    const index = TITLES.findIndex((item) => item.title === titleRecord.title);
    const fallbackIndex = index === -1 ? 0 : (index + 1) % TITLES.length;
    titleRecord = TITLES[fallbackIndex]!;
  }

  const newItem: Item = {
    id: b.nextId,
    title: titleRecord.title,
    category: titleRecord.category,
    channel: pickChannel(rng),
    minute: newMinute,
  };

  const next: Board = {
    ...b,
    minute: newMinute,
    received: b.received + 1,
    pending: [...b.pending, newItem],
    recent: [newItem, ...b.recent].slice(0, 6),
    times: [...b.times, newMinute].filter((time) => time > newMinute - 120),
    nextId: b.nextId + 1,
    seed: (b.seed + 0x9e3779b9) >>> 0,
  };

  if (next.pending.length >= BATCH_SIZE) {
    return batch(next);
  }

  return next;
}

export function batch(b: Board): Board {
  if (b.pending.length === 0) return b;

  const lastNo = b.batches.length > 0 ? b.batches[b.batches.length - 1]!.no : 0;

  return {
    ...b,
    pending: [],
    batches: [...b.batches, { no: lastNo + 1, size: b.pending.length, minute: b.minute }],
  };
}

export function ratePerHour(b: Board, windowMin = 60): number {
  const cutoff = b.minute - windowMin;
  const count = b.times.reduce((sum, time) => (time > cutoff ? sum + 1 : sum), 0);
  return Math.round((count / windowMin) * 60);
}

export function clock(minute: number): string {
  const total = 8 * 60 + minute;
  const hours = Math.floor(total / 60) % 24;
  const mins = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function heatFor(rate: number, pending: number): { heat: number; haze: number; speed: number } {
  return {
    heat: round2(clamp(0.55 + rate / 40, 0.55, 2)),
    haze: round2(clamp(0.12 + rate / 120 + pending * 0.02, 0, 0.8)),
    speed: round2(clamp(0.5 + rate / 60, 0.5, 1.6)),
  };
}
