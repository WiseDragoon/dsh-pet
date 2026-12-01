/**
 * 宿主半侧文案字典的唯一出口：按领域分的 zh / en 字典与各自的翻译函数。
 *
 * 四个领域各管一类文案：api = HTTP 接口失败说明；notice = 主动展示给用户的回执、提醒与进度；
 * provider = 服务商与注册表的展示名、失败说明和校验错误；prompt = 注入模型或写进记忆服务的片段。
 * 每个领域的 zh 是键集真源，en 声明成 `Record<Key, string>`，漏翻一个键在类型检查期就报错。
 * 翻译函数每次调用都现读进程内当前语言，文案不在模块加载时冻结；日志不经这里，始终写中文。
 * @module dsh-pet/src/host/locales
 */
import { createTranslator } from '../../shared/lang.ts';
import { en as apiEn } from './api-en.ts';
import { zh as apiZh } from './api-zh.ts';
import { en as noticeEn } from './notice-en.ts';
import { zh as noticeZh } from './notice-zh.ts';
import { en as promptEn } from './prompt-en.ts';
import { zh as promptZh } from './prompt-zh.ts';
import { en as providerEn } from './provider-en.ts';
import { zh as providerZh } from './provider-zh.ts';

/** 各领域的 zh / en 字典，供测试比对键集与占位符。 */
export const HOST_DICTS = {
  api: { zh: apiZh, en: apiEn },
  notice: { zh: noticeZh, en: noticeEn },
  prompt: { zh: promptZh, en: promptEn },
  provider: { zh: providerZh, en: providerEn },
};

/** HTTP 接口失败说明（响应体 `message`）。 */
export const apiText = createTranslator(HOST_DICTS.api);

/** 斜杠命令说明与回执、待办提醒、下载进度。 */
export const noticeText = createTranslator(HOST_DICTS.notice);

/** 注入模型或写进记忆服务的文本片段。 */
export const promptText = createTranslator(HOST_DICTS.prompt);

/** 余额失败说明、音色与实现展示名、注册校验错误、出站请求错误。 */
export const providerText = createTranslator(HOST_DICTS.provider);

export type { Key as ApiKey } from './api-zh.ts';
export type { Key as NoticeKey } from './notice-zh.ts';
export type { Key as PromptKey } from './prompt-zh.ts';
export type { Key as ProviderKey } from './provider-zh.ts';
