/**
 * 系统通知英文文案；键集必须与 zh 完全一致。
 */
import type { NotifyKey } from './notify-zh.ts';

export const notifyEn: Record<NotifyKey, string> = {
  'done.fallback': 'Turn completed',
  'error.title': 'Generation failed',
  'error.body': 'Generation failed: {message}',
  'truncated.title': 'Output truncated',
  'truncated.body': 'Hit the output token limit',
  'approval.title': 'Requesting permission',
  'approval.tool': 'Tool "{tool}"',
  'approval.toolReason': 'Tool "{tool}": {reason}',
  'approval.body': 'Needs approval: {detail}',
  'approval.fallback': 'Needs your approval',
  'question.title': 'The model is waiting for your answer',
  'question.body': 'To answer: {question}',
  'question.fallback': 'Needs your answer',
};
