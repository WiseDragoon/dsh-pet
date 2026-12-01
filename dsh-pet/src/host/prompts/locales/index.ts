/**
 * 宠物说话链路的文案出口：碎碎念、梦话与对话的提示词片段，人设附加段，记忆查询改写提示词，生成失败说明。
 *
 * zh 是键集真源，en 声明成 `Record<SpeechKey, string>`，漏翻在类型检查期报错。
 * 取文案时现读进程内当前语言，不在模块加载时冻结；日志不经这里，始终写中文。
 * @module dsh-pet/src/host/prompts/locales
 */
import { createTranslator } from '../../../shared/lang.ts';
import { en } from './en.ts';
import { zh } from './zh.ts';

export { en, zh };
export type { SpeechKey } from './zh.ts';

/** 按当前语言取说话链路的文案。 */
export const speechText = createTranslator({ zh, en });

/** 长期记忆检索查询的改写提示词（system）；按调用时的语言取。 */
export function rewriteQuerySystem(): string {
  return speechText('memory.rewriteQuery');
}
