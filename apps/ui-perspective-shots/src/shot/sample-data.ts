export type Category = "feature" | "bug" | "report" | "question";

export const CATEGORY_LABEL: Record<Category, string> = {
  feature: "功能需求",
  bug: "缺陷修复",
  report: "数据报表",
  question: "咨询答复",
};

export type Source = "表单" | "邮件" | "会议" | "工单";

export type Request = {
  title: string;
  source: Source;
  category: Category;
};

export const REQUESTS: readonly Request[] = [
  { title: "新增供应商字段", source: "表单", category: "feature" },
  { title: "登录页验证码偶发失效", source: "邮件", category: "bug" },
  { title: "月度汇总口径确认", source: "会议", category: "report" },
  { title: "如何配置自动抄送", source: "工单", category: "question" },

  { title: "审批流程支持转交", source: "会议", category: "feature" },
  { title: "列表分页跳转异常", source: "工单", category: "bug" },
  { title: "新增周报导出模板", source: "表单", category: "report" },
  { title: "系统支持哪些浏览器", source: "邮件", category: "question" },

  { title: "导出报表增加按月筛选", source: "工单", category: "feature" },
  { title: "附件上传后无法预览", source: "表单", category: "bug" },
  { title: "数据看板指标刷新慢", source: "邮件", category: "report" },
  { title: "手机端能否查看附件", source: "会议", category: "question" },

  { title: "增加批量导入功能", source: "邮件", category: "feature" },
  { title: "筛选条件重置失效", source: "会议", category: "bug" },
  { title: "报表导出权限控制", source: "工单", category: "report" },
  { title: "提交后能否修改内容", source: "表单", category: "question" },

  { title: "支持自定义字段排序", source: "表单", category: "feature" },
  { title: "移动端表格显示错位", source: "工单", category: "bug" },
  { title: "负责人维度统计缺失", source: "会议", category: "report" },
  { title: "账号锁定如何解锁", source: "邮件", category: "question" },

  { title: "首页加载变慢", source: "会议", category: "feature" },
  { title: "通知消息重复发送", source: "表单", category: "bug" },
  { title: "环比计算逻辑调整", source: "邮件", category: "report" },
  { title: "批量操作是否有上限", source: "工单", category: "question" },
];

export const ARRIVAL_EVERY = 1.2;
export const FIRST_ARRIVAL = 0.3;

export function arrivalAt(k: number): number {
  return FIRST_ARRIVAL + k * ARRIVAL_EVERY;
}

export function lastArrived(t: number): number {
  return Math.floor((t - FIRST_ARRIVAL) / ARRIVAL_EVERY);
}

export function requestId(k: number): string {
  return `REQ-${1040 + k}`;
}

export function clock(k: number): string {
  const totalMinutes = (9 * 60 + 30 + 2 * k) % (24 * 60);
  const h = Math.floor(totalMinutes / 60);
  const min = totalMinutes % 60;
  return `${h.toString().padStart(2, "0")}:${min.toString().padStart(2, "0")}`;
}

export const SETTLED_T = 30;
