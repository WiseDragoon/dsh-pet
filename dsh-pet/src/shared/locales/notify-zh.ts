/**
 * 系统通知中文文案（标题回落与正文模板）；键集是 en 的真源。
 */
export const notifyZh = {
  'done.fallback': '回合已完成',
  'error.title': '生成失败',
  'error.body': '生成失败：{message}',
  'truncated.title': '输出被截断',
  'truncated.body': '已达到输出 token 上限',
  'approval.title': '正在申请权限',
  'approval.tool': '工具「{tool}」',
  'approval.toolReason': '工具「{tool}」：{reason}',
  'approval.body': '需要批准：{detail}',
  'approval.fallback': '需要你批准',
  'question.title': '模型在等你回答',
  'question.body': '待回答：{question}',
  'question.fallback': '需要你回答',
};

/** 系统通知文案的键。 */
export type NotifyKey = keyof typeof notifyZh;
