/**
 * 语言上报：POST /locale 记录 DSH 页面的生效语言，并按它重新解析宠物语言。
 *
 * 解析结果经 /state 的 sections.locale 推给各端，本路由只回执同一份结果。
 * DSH 处于自动选择语言时，宿主只能从页面得知用户看到的是哪种语言，所以需要这条上报。
 * @module dsh-pet/src/host/routes/locale
 */
import { isLocaleTag } from '../../shared/lang.ts';
import { type RouteResult } from '../http.ts';
import type { PetRouteDeps, RouteInput } from './types.ts';
import { failResult, invalidJson, methodNotAllowed, okResult, payloadTooLarge } from './result.ts';

/** 请求体上限：只装一个语言标签，1 KiB 绰绰有余。 */
const LOCALE_BODY_MAX_BYTES = 1024;

/** 语言领域：未命中返回 undefined，命中返回应答。 */
export async function handleLocaleRoutes(deps: PetRouteDeps, input: RouteInput): Promise<RouteResult | undefined> {
  if (input.rest === 'locale') return reportLocale(deps, input);
  return undefined;
}

/** 校验上报的语言标签并交给解析器；回执解析结果。 */
function reportLocale(deps: PetRouteDeps, input: RouteInput): RouteResult {
  if (input.method !== 'POST') return methodNotAllowed();
  const body = input.body ?? '';
  if (Buffer.byteLength(body, 'utf8') > LOCALE_BODY_MAX_BYTES) return payloadTooLarge('body too large');
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return invalidJson();
  }
  const locale = (parsed as { locale?: unknown } | null)?.locale;
  if (!isLocaleTag(locale)) {
    return failResult('bad-request', 'locale must be a language tag such as "zh-CN" or "en"');
  }
  return okResult(deps.lang.report(locale));
}
