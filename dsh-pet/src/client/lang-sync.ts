/**
 * 浏览器半侧的语言同步：把 /state 的 sections.locale 落到本页的当前语言，并把 DSH 页面的生效语言上报给宿主。
 *
 * 语言由宿主解析（配置强制 → DSH 语言设置 → 本上报 → 系统语言），本页只认宿主推来的结果；
 * 首个叶子到达之前先按 DSH 页面语言预设一次，免得界面先闪一下另一种语言。
 * 设置页与对话面板的字典注册在 DSH 的 locale 服务里（八种语言）：平时跟随 DSH，
 * 只有配置强制了语言（source = config）时才改用宠物字典，见 {@link withPetText}。
 * @module dsh-pet/src/client/lang-sync
 */
import { ROUTE_PATH } from '../shared/constants.ts';
import {
  formatText,
  getPetLang,
  normalizeLang,
  onPetLangChange,
  readLocale,
  setPetLang,
  type LangSource,
  type PetLang,
  type TextParams,
} from '../shared/lang.ts';

/** 上报请求的超时：宿主不可达时别让请求一直挂着。 */
const LOCALE_REPORT_TIMEOUT_MS = 5000;

/** 宿主推来的语言来源；undefined = 本页还没收到过叶子。 */
let currentSource: LangSource | undefined;

/** 「宠物文案该怎么取」变化的订阅者（语言变了，或强制与否变了）。 */
const textListeners = new Set<() => void>();

/** 通知订阅者重绘。 */
function notifyText(): void {
  for (const listener of [...textListeners]) listener();
}

/** 配置是否强制了宠物语言；强制时设置页与对话面板也改用它。 */
export function isPetLangForced(): boolean {
  return currentSource === 'config';
}

/**
 * 应用一次 sections.locale 叶子。
 *
 * @param data - 叶子载荷 `{ lang, source }`；形状不对时什么都不做。
 */
export function applyLocaleLeaf(data: unknown): void {
  const hit = readLocale(data);
  if (hit === null) return;
  const forcedBefore = isPetLangForced();
  const langBefore = getPetLang();
  currentSource = hit.source;
  setPetLang(hit.lang);
  // 语言没变但「强制与否」变了，设置页与对话面板也要换字典来源，所以单独再通知一次。
  if (langBefore === hit.lang && forcedBefore !== isPetLangForced()) notifyText();
}

/**
 * 订阅「宠物文案取法」的变化：语言切换或配置强制与否变化时调用。
 *
 * @returns 只摘掉这一个订阅者的取消函数。
 */
export function onPetTextChange(listener: () => void): () => void {
  const own = (): void => listener();
  textListeners.add(own);
  const offLang = onPetLangChange(own);
  return () => {
    textListeners.delete(own);
    offLang();
  };
}

/** DSH locale 服务的翻译函数形状。 */
export type DshTranslate = (key: string, params?: TextParams) => string;

/**
 * 包一层翻译：配置强制了语言时取宠物字典里那种语言，否则交回 DSH（DSH 支持的语言更多）。
 *
 * @param dicts - 注册进 DSH 的整包字典；至少含 zh 与 en。
 * @param dshT - `ctx.locale.bind(NS)` 的结果。
 * @returns 每次调用时现判的翻译函数。
 */
export function withPetText(
  dicts: Readonly<Record<PetLang, Readonly<Record<string, string>>>>,
  dshT: DshTranslate,
): DshTranslate {
  return (key, params) => {
    if (!isPetLangForced()) return dshT(key, params);
    const text = dicts[getPetLang()][key];
    return text === undefined ? dshT(key, params) : formatText(text, params);
  };
}

/** DSH locale 服务里本模块用到的部分。 */
export interface LocaleFace {
  getSnapshot(): { readonly active: string };
  subscribe(listener: () => void): () => void;
}

/**
 * 开始上报 DSH 页面的生效语言：立即报一次，之后 DSH 每次切语言再报。
 *
 * @param locale - DSH 的 locale 服务。
 * @returns 停止上报的函数（交给 ctx.effect）。
 */
export function startLocaleReport(locale: LocaleFace): () => void {
  let lastReported: string | undefined;
  const report = (): void => {
    const active = locale.getSnapshot().active;
    if (active === lastReported) return;
    lastReported = active;
    // 宿主的叶子还没到：先按页面语言预设，宿主算出的结果到了会再覆盖。
    if (currentSource === undefined) setPetLang(normalizeLang(active) ?? 'en');
    // 上报失败（宿主不可达、旧版宿主没有该路由）只影响「DSH 自动选择语言」时的精度，不必重试。
    void fetch(ROUTE_PATH + '/locale', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ locale: active }),
      signal: AbortSignal.timeout(LOCALE_REPORT_TIMEOUT_MS),
    }).catch(() => undefined);
  };
  report();
  return locale.subscribe(report);
}

/** @internal 测试用：回到「还没收到叶子」的状态并清空订阅者。 */
export function resetLangSync(): void {
  currentSource = undefined;
  textListeners.clear();
}
