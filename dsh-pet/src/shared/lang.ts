/**
 * 宠物语言的唯一口径：取值域、语言标签归一、解析顺序、进程内当前语言与按语言取文案。
 *
 * 每个运行环境（宿主进程、浏览器页、桌面窗、独立设置页）各持一份当前语言：宿主由解析器写入，
 * 其余各端从 /state 的 sections.locale 叶子同步；写入前取 zh，与引入多语言之前的行为一致。
 * 文案只分 zh / en 两种，其余语言一律按 en，与 DSH 自身「逐级回落到英文」的口径相同。
 * 不读配置、不读 DSH 设置、不碰 DOM：各来源由各端装配层收集后传入。
 * @module dsh-pet/src/shared/lang
 */

/** 宠物文案支持的语言。 */
export type PetLang = 'zh' | 'en';

/** 语言取值域。 */
export const PET_LANGS: readonly PetLang[] = ['zh', 'en'];

/** 配置字段 `language` 的取值：auto 跟随 DSH，其余为强制指定。 */
export type LanguageSetting = 'auto' | PetLang;

/** `language` 的取值域；读写两侧的校验与设置页下拉框共用，顺序即下拉框顺序。 */
export const LANGUAGE_SETTINGS: readonly LanguageSetting[] = ['auto', 'zh', 'en'];

/** 解析结果的来源：配置强制 / DSH 语言设置 / 页面上报 / 操作系统 / 兜底英文。 */
export type LangSource = 'config' | 'dsh' | 'page' | 'system' | 'default';

/** 来源取值域。 */
const LANG_SOURCES: readonly LangSource[] = ['config', 'dsh', 'page', 'system', 'default'];

/** 解析结果，也是 /state 里 sections.locale 叶子的载荷。 */
export interface ResolvedLang {
  readonly lang: PetLang;
  readonly source: LangSource;
}

/** 解析输入；每项都可能缺失或是脏值，解析时逐项归一。 */
export interface LangInputs {
  /** 配置字段 `language`。 */
  readonly setting?: unknown;
  /** DSH 设置 locale 命名空间的 preference；缺失表示 DSH 处于自动选择。 */
  readonly dshPreference?: unknown;
  /** DSH 页面上报的当前生效语言（DSH 自动选择时它取自浏览器语言）。 */
  readonly pageLocale?: unknown;
  /** 操作系统语言（宿主进程的 Intl 默认语言）。 */
  readonly systemLocale?: unknown;
}

/** 语言标签的形态：BCP 47 风格的主标签加若干子标签，总长另行限制。 */
const LOCALE_TAG_PATTERN = /^[A-Za-z]{2,8}(?:[-_][A-Za-z0-9]{1,8})*$/;

/** 语言标签最大长度：BCP 47 建议实现至少支持 35 个字符。 */
const LOCALE_TAG_MAX_LENGTH = 35;

/** 配置值是否是合法的 `language`。 */
export function isLanguageSetting(value: unknown): value is LanguageSetting {
  return typeof value === 'string' && (LANGUAGE_SETTINGS as readonly string[]).includes(value);
}

/** 外部上报的语言标签是否可收：非空、不超长、形如 zh-CN / en / pt_BR。 */
export function isLocaleTag(value: unknown): value is string {
  return typeof value === 'string' && value.length <= LOCALE_TAG_MAX_LENGTH && LOCALE_TAG_PATTERN.test(value);
}

/**
 * 把语言标签归一成宠物语言。
 *
 * @param tag - 任意输入；非字符串或空白返回 undefined。
 * @returns zh 及其子标签（zh-CN、zh-Hant…）为 zh，其余非空标签一律为 en。
 */
export function normalizeLang(tag: unknown): PetLang | undefined {
  if (typeof tag !== 'string') return undefined;
  const lower = tag.trim().toLowerCase();
  if (lower === '') return undefined;
  return lower === 'zh' || lower.startsWith('zh-') || lower.startsWith('zh_') ? 'zh' : 'en';
}

/**
 * 按固定顺序解析宠物语言：配置强制 → DSH 语言设置 → 页面上报 → 操作系统 → 英文。
 *
 * @param inputs - 各来源的原始值。
 * @returns 生效语言与来源；任何输入都不抛错。
 */
export function resolvePetLang(inputs: LangInputs): ResolvedLang {
  if (inputs.setting === 'zh' || inputs.setting === 'en') return { lang: inputs.setting, source: 'config' };
  const candidates: ReadonlyArray<readonly [LangSource, unknown]> = [
    ['dsh', inputs.dshPreference],
    ['page', inputs.pageLocale],
    ['system', inputs.systemLocale],
  ];
  for (const [source, tag] of candidates) {
    const lang = normalizeLang(tag);
    if (lang !== undefined) return { lang, source };
  }
  return { lang: 'en', source: 'default' };
}

/** sections.locale 叶子的载荷 → 解析结果；形状不对返回 null，消费端跳过这一拍。 */
export function readLocale(data: unknown): ResolvedLang | null {
  if (!data || typeof data !== 'object') return null;
  const { lang, source } = data as { lang?: unknown; source?: unknown };
  if (lang !== 'zh' && lang !== 'en') return null;
  const known = LANG_SOURCES.find((item) => item === source);
  return { lang, source: known ?? 'default' };
}

/** 宠物语言对应的完整标签：写 `<html lang>`、语音识别与 Intl 格式化时用。 */
export function localeTagOf(lang: PetLang): string {
  return lang === 'zh' ? 'zh-CN' : 'en-US';
}

/** 进程内当前语言；未写入前为 zh。 */
let currentLang: PetLang = 'zh';

/** 语言变化的订阅者。 */
const langListeners = new Set<(lang: PetLang) => void>();

/** 读进程内当前语言；文案在调用时现读，语言一变下一次取文案即生效。 */
export function getPetLang(): PetLang {
  return currentLang;
}

/**
 * 写入当前语言并通知订阅者；值没变时什么都不做。
 *
 * @param lang - 新语言。
 * @throws 订阅者抛出的第一个错误：全部订阅者都执行完后再抛，一个出错不会让其余的漏收。
 */
export function setPetLang(lang: PetLang): void {
  if (lang === currentLang) return;
  currentLang = lang;
  let firstError: unknown;
  let failed = false;
  for (const listener of [...langListeners]) {
    try {
      listener(lang);
    } catch (error) {
      if (!failed) firstError = error;
      failed = true;
    }
  }
  if (failed) throw firstError;
}

/**
 * 订阅语言变化（常驻界面据此重绘）。
 *
 * @param listener - 语言变化后调用，参数是新语言。
 * @returns 只摘掉这一个订阅者的取消函数。
 */
export function onPetLangChange(listener: (lang: PetLang) => void): () => void {
  const own = (lang: PetLang): void => listener(lang);
  langListeners.add(own);
  return () => {
    langListeners.delete(own);
  };
}

/** zh / en 两份同键字典；zh 是键集真源。 */
export interface LangDicts<K extends string> {
  readonly zh: Readonly<Record<K, string>>;
  readonly en: Readonly<Record<K, string>>;
}

/** 文案占位符的参数表。 */
export type TextParams = Readonly<Record<string, unknown>>;

/**
 * 把 `{name}` 占位符替换成参数值，与 DSH 的 `t()` 同一规则。
 *
 * @returns 没传参数时原样返回；参数里缺的占位符替换成空串。
 */
export function formatText(template: string, params?: TextParams): string {
  if (params === undefined) return template;
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => String(params[name] ?? ''));
}

/**
 * 造按语言取文案的翻译函数。
 *
 * @param dicts - zh / en 两份同键字典。
 * @param lang - 语言来源，每次取文案时现读；缺省为进程内当前语言。
 * @returns 按键取文案并替换占位符的函数。
 */
export function createTranslator<K extends string>(
  dicts: LangDicts<K>,
  lang: () => PetLang = getPetLang,
): (key: K, params?: TextParams) => string {
  return (key, params) => formatText(dicts[lang()][key], params);
}

/** 从按语言分开的值里取一份；列表、表格等非字符串文案用它。 */
export function pickLang<T>(values: Readonly<Record<PetLang, T>>, lang: PetLang = getPetLang()): T {
  return values[lang];
}

/** @internal 测试用：回到初始状态（zh、无订阅者）。 */
export function resetPetLang(): void {
  currentLang = 'zh';
  langListeners.clear();
}
