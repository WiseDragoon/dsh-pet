/**
 * 宿主半侧的宠物语言解析器：汇总配置、DSH 语言设置、页面上报与系统语言，得出生效语言并广播。
 *
 * 结果写进两处：进程内当前语言（shared/lang 的 setPetLang，宿主产出的文案与默认配置据此取语言）
 * 与 /state 的 sections.locale 叶子（浏览器、桌面窗、独立设置页据此切换）；只在结果变化时写。
 * 不读盘、不碰 ctx：各来源由装配层以函数注入，独立模式与测试各自替换。
 * 何时重新解析由装配层决定：启动、配置保存或同步、DSH 语言设置变更、页面上报、读配置时。
 * @module dsh-pet/src/host/lang
 */
import { resolvePetLang, setPetLang, type ResolvedLang } from '../shared/lang.ts';

/** 解析所需的来源；每次重新解析都现取，取值抛错按「拿不到」处理。 */
export interface HostLangSources {
  /** 配置字段 `language` 的当前值。 */
  readonly setting: () => unknown;
  /** DSH 语言设置的 preference；DSH 处于自动选择或没有设置服务时为 undefined。 */
  readonly dshPreference: () => unknown;
  /** 操作系统语言。 */
  readonly systemLocale: () => unknown;
  /** 生效结果变化后调用一次（写 /state 叶子）。 */
  readonly publish: (resolved: ResolvedLang) => void;
}

/** 宿主语言解析器。 */
export interface HostLang {
  /** 当前生效结果；尚未解析过则先解析一次。 */
  current(): ResolvedLang;
  /**
   * 记录 DSH 页面上报的生效语言并重新解析。
   * @param pageLocale - 已校验的语言标签。
   */
  report(pageLocale: string): ResolvedLang;
  /** 按最新来源重新解析；结果变化时写入并广播。 */
  refresh(): ResolvedLang;
}

/** 取来源值；来源抛错时按「拿不到」处理，语言解析永远不因某个来源失败而中断。 */
function safely(read: () => unknown): unknown {
  try {
    return read();
  } catch {
    return undefined;
  }
}

/**
 * 创建宿主语言解析器。
 *
 * @param sources - 各来源的读取函数与广播出口。
 * @returns 解析器；首次读取或首次 refresh 时才真正解析。
 */
export function createHostLang(sources: HostLangSources): HostLang {
  /** 最近一次页面上报的语言；宿主重启后为空，等页面下一次上报。 */
  let pageLocale: string | undefined;
  let resolved: ResolvedLang | undefined;

  const refresh = (): ResolvedLang => {
    const next = resolvePetLang({
      setting: safely(sources.setting),
      dshPreference: safely(sources.dshPreference),
      pageLocale,
      systemLocale: safely(sources.systemLocale),
    });
    if (resolved !== undefined && resolved.lang === next.lang && resolved.source === next.source) return resolved;
    resolved = next;
    // 先广播再改进程内语言：订阅者抛错时，各端至少已经拿到新语言。
    sources.publish(next);
    setPetLang(next.lang);
    return next;
  };

  return {
    current: () => resolved ?? refresh(),
    report: (locale) => {
      pageLocale = locale;
      return refresh();
    },
    refresh,
  };
}

/**
 * 从 DSH 设置服务读出语言偏好。
 *
 * @param settings - `ctx.get('settings')` 的结果；缺失或形状不符时视为没有偏好。
 * @returns locale 命名空间里的 preference 原值；DSH 处于自动选择时为 undefined 或 null。
 */
export function dshLocalePreference(settings: unknown): unknown {
  const describe = (settings as { describe?: unknown } | null | undefined)?.describe;
  if (typeof describe !== 'function') return undefined;
  const rows: unknown = describe.call(settings, { redactSecrets: true });
  if (!Array.isArray(rows)) return undefined;
  const row: unknown = rows.find((item: unknown) => (item as { ns?: unknown } | null)?.ns === 'locale');
  const value = (row as { value?: unknown } | undefined)?.value;
  return value && typeof value === 'object' ? (value as { preference?: unknown }).preference : undefined;
}

/** POSIX 上表示界面语言的环境变量，按 gettext 的优先级排列。 */
const LOCALE_ENV_VARS = ['LANGUAGE', 'LC_ALL', 'LC_MESSAGES', 'LANG'] as const;

/**
 * 宿主进程的系统语言：先看 POSIX 语言环境变量，再看 Node 的 Intl 默认语言（Windows / macOS 图形启动时走这里）。
 *
 * @param env - 环境变量表，缺省为当前进程的。
 * @returns 语言标签，如 zh_CN、en-US；C / POSIX 这类「未设语言」的值会被跳过。
 */
export function systemLocale(env: Readonly<Record<string, string | undefined>> = process.env): string {
  for (const name of LOCALE_ENV_VARS) {
    // LANGUAGE 是冒号分隔的优先列表；其余形如 zh_CN.UTF-8、de_DE@euro，去掉编码与修饰符
    const tag = env[name]?.split(':')[0]?.split(/[.@]/)[0]?.trim();
    if (tag && tag !== 'C' && tag !== 'POSIX') return tag;
  }
  return Intl.DateTimeFormat().resolvedOptions().locale;
}
