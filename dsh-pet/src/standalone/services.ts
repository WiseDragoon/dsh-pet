/**
 * 独立模式内置服务商名录：键名、协议、对话地址与模型清单地址的唯一来源。
 *
 * 只服务独立模式，不引用宿主半侧（host）的任何定义；新增一家只需在 {@link BUILTIN_SERVICES} 加一行。
 * 必须始终成立：{@link ServiceDef.baseUrl} 是「客户端直接拼 /chat/completions」的形态，
 * 不能照抄官方文档里带 /openai 或 /anthropic 分段的完整端点，否则会多出一段路径。
 * @module dsh-pet/src/standalone/services
 */
import { getPetLang, pickLang, type PetLang } from '../shared/lang.ts';

/**
 * 对话协议：与 ai-transport 的三条分支一一对应。
 * `claude-code` 不走网络：交给本机已登录的 Claude Code 命令行，没有地址也没有密钥。
 */
export type AiProtocol = 'openai-compatible' | 'anthropic' | 'claude-code';

/** Claude Code 命令行这条协议的固定标识。 */
export const CLAUDE_CODE_PROTOCOL = 'claude-code' as const;

/** 自定义服务商：用户自填地址，恒为下拉第一项，也是旧配置的落点。 */
export const CUSTOM_SERVICE = 'custom' as const;

/** 内置服务商 id。 */
export type BuiltinServiceId = 'deepseek-official' | 'opencode-go' | 'commandcode' | 'ollama' | 'claude-code';

/** 服务商 id：自定义或内置之一。 */
export type ServiceId = typeof CUSTOM_SERVICE | BuiltinServiceId;

/**
 * 凭据键名：沿用 DSH 的引用名习惯，配置文件里一眼能看出属于哪家。
 * 注意 DeepSeek 的键名不带 OFFICIAL，与宿主凭据名保持一致。
 */
export type KeyName = 'DEEPSEEK_API_KEY' | 'OPENCODE_GO_API_KEY' | 'COMMANDCODE_API_KEY' | 'CUSTOM_API_KEY';

/** 全部键名，也是 keys 表的固定形状与顺序。 */
export const KEY_NAMES: readonly KeyName[] = [
  'DEEPSEEK_API_KEY',
  'OPENCODE_GO_API_KEY',
  'COMMANDCODE_API_KEY',
  'CUSTOM_API_KEY',
];

/** 自定义服务商的显示名。 */
const CUSTOM_LABEL: Readonly<Record<PetLang, string>> = { zh: '自定义', en: 'Custom' };

/** 一个内置服务商的全部固定知识。 */
export interface ServiceDef {
  /** 稳定标识：出现在配置、设置页与余额查询里。 */
  readonly id: BuiltinServiceId;
  /** 显示名，按宠物语言各一份；取用走 {@link serviceLabel}。 */
  readonly label: Readonly<Record<PetLang, string>>;
  /** 该家的凭据键名；缺省表示不需要密钥（本机 Ollama、Claude Code 命令行）。 */
  readonly keyName?: KeyName;
  /** 第一次选到这家时预填的模型；缺省留空由用户选。 */
  readonly defaultModel?: string;
  /** 这家只接受这份固定清单里的模型，拉取模型时不发网络请求。 */
  readonly fixedModels?: readonly string[];
  /** 对话协议。 */
  readonly protocol: AiProtocol;
  /** 对话基础地址（客户端在其后拼 /chat/completions 或 /v1/messages）；命令行协议为空串。 */
  readonly baseUrl: string;
  /** 模型清单地址；缺省由 baseUrl 推导。 */
  readonly modelsUrl?: string;
  /**
   * 服务商要求每个请求携带的会话头名。值由传输层填一个进程内稳定的 ID；
   * opencode Go 缺这个头会直接 400（无法路由），见 https://opencode.ai/docs/console/go/ 的 Where can I use it。
   */
  readonly sessionHeader?: string;
}

/** 内置服务商；顺序即设置页下拉顺序。 */
export const BUILTIN_SERVICES: readonly ServiceDef[] = [
  {
    id: 'deepseek-official',
    label: { zh: 'DeepSeek 官方', en: 'DeepSeek (official)' },
    keyName: 'DEEPSEEK_API_KEY',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.deepseek.com',
  },
  {
    id: 'opencode-go',
    label: { zh: 'opencode Go', en: 'opencode Go' },
    keyName: 'OPENCODE_GO_API_KEY',
    protocol: 'openai-compatible',
    baseUrl: 'https://opencode.ai/inference/go/openai/v1',
    // 对话地址带 /openai/v1，模型清单却在上一级；照 baseUrl 推导会 404。
    modelsUrl: 'https://opencode.ai/inference/go/v1/models',
    // 不带这个头会 400 Request is missing x-opencode-session。
    sessionHeader: 'x-opencode-session',
  },
  {
    id: 'commandcode',
    label: { zh: 'commandcode', en: 'commandcode' },
    keyName: 'COMMANDCODE_API_KEY',
    protocol: 'openai-compatible',
    baseUrl: 'https://api.commandcode.ai/provider/v1',
  },
  {
    // 本机 Ollama：自带 OpenAI 兼容入口，不需要密钥；模型清单由 /v1/models 给出。
    id: 'ollama',
    label: { zh: 'Ollama（本机）', en: 'Ollama (local)' },
    protocol: 'openai-compatible',
    baseUrl: 'http://127.0.0.1:11434/v1',
  },
  {
    // 借用本机已登录的 Claude Code：不需要 API 密钥，用量计入 Claude 订阅。
    id: 'claude-code',
    label: { zh: 'Claude（Claude Code）', en: 'Claude (via Claude Code)' },
    protocol: CLAUDE_CODE_PROTOCOL,
    baseUrl: '',
    // 碎碎念按计时器触发，默认用最轻的一档，省订阅额度。
    defaultModel: 'haiku',
    fixedModels: ['haiku', 'sonnet', 'opus'],
  },
];

/** 全部服务商 id，自定义在前。 */
export const SERVICE_IDS: readonly ServiceId[] = [CUSTOM_SERVICE, ...BUILTIN_SERVICES.map((def) => def.id)];

/**
 * 按 id 取内置服务商定义。
 * @param id - 服务商 id，可以是自定义或未知值。
 * @returns 内置定义；自定义与未知值返回 undefined。
 */
export function builtinService(id: string): ServiceDef | undefined {
  return BUILTIN_SERVICES.find((def) => def.id === id);
}

/**
 * 判断是否内置服务商 id。
 * @param id - 待判定的值。
 * @returns 是内置服务商时为 true。
 */
export function isBuiltinService(id: string): id is BuiltinServiceId {
  return builtinService(id) !== undefined;
}

/**
 * 取服务商对应的凭据键名。
 * @param service - 服务商 id。
 * @returns 内置服务的键名；自定义与未知值一律落到 CUSTOM_API_KEY；不需要密钥的内置服务返回 undefined。
 */
export function serviceKeyName(service: string): KeyName | undefined {
  const def = builtinService(service);
  return def ? def.keyName : 'CUSTOM_API_KEY';
}

/**
 * 判断是否已知的服务商 id（自定义或内置）。
 * @param id - 待判定的值。
 * @returns 已知时为 true。
 */
export function isServiceId(id: unknown): id is ServiceId {
  return typeof id === 'string' && (SERVICE_IDS as readonly string[]).includes(id);
}

/**
 * 决定一次请求实际用的协议：命令行协议只属于 Claude Code，其余服务只在两条网络协议里选。
 * @param service - 服务商 id。
 * @param requested - 草稿里选的协议，可缺省。
 * @param fallback - 缺省或不认识时的回落值。
 * @returns 该服务商能用的协议。
 */
export function resolveProtocol(service: string, requested: string | undefined, fallback: AiProtocol): AiProtocol {
  if (service === 'claude-code') return CLAUDE_CODE_PROTOCOL;
  return (requested ?? fallback) === 'anthropic' ? 'anthropic' : 'openai-compatible';
}

/** 一次请求要发出去，设置里必须填好的项。 */
export interface ServiceNeeds {
  /** 需要对话地址；命令行协议不联网，所以不需要。 */
  readonly baseUrl: boolean;
  /** 需要密钥；本机 Ollama 与命令行协议不需要。 */
  readonly key: boolean;
}

/**
 * 一个服务商要求填哪些项：就绪判定、连接测试与拉取模型共用，避免三处各写一份。
 * @param service - 服务商 id。
 * @param protocol - 当前协议。
 * @returns 必填项。
 */
export function serviceNeeds(service: string, protocol: string): ServiceNeeds {
  return { baseUrl: protocol !== CLAUDE_CODE_PROTOCOL, key: serviceKeyName(service) !== undefined };
}

/**
 * 按服务商要求找出第一项没填的设置。
 * @param settings - 当前服务商与它的协议、地址、模型、密钥。
 * @returns 缺的那一项，顺序为地址、模型、密钥；齐全时返回 undefined。
 */
export function missingSetting(settings: {
  service: string;
  protocol: string;
  baseUrl: string;
  model: string;
  apiKey: string;
}): 'baseUrl' | 'model' | 'key' | undefined {
  const needs = serviceNeeds(settings.service, settings.protocol);
  if (needs.baseUrl && !settings.baseUrl) return 'baseUrl';
  if (!settings.model) return 'model';
  if (needs.key && !settings.apiKey) return 'key';
  return undefined;
}

/**
 * 取服务商显示名。
 * @param service - 服务商 id。
 * @param lang - 显示语言；缺省为进程内当前语言，命令行输出固定传 zh。
 * @returns 内置服务的显示名；自定义与未知值为「自定义」。
 */
export function serviceLabel(service: string, lang: PetLang = getPetLang()): string {
  return pickLang(builtinService(service)?.label ?? CUSTOM_LABEL, lang);
}

/** 地址归一：去首尾空白与尾斜杠，再抹掉末尾的版本段，供「是否同一家」比较。 */
function normalizeEndpoint(value: string): string {
  return value
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/v\d+$/i, '')
    .toLowerCase();
}

/**
 * 判断两个对话地址是否指向同一家（容忍尾斜杠与 /v1 这类版本段差异）。
 * @param left - 地址 A。
 * @param right - 地址 B。
 * @returns 归一后相等时为 true；任一侧为空时为 false。
 */
export function sameEndpoint(left: string, right: string): boolean {
  if (left.trim() === '' || right.trim() === '') return false;
  return normalizeEndpoint(left) === normalizeEndpoint(right);
}

/**
 * 按已保存的对话地址反查内置服务商，用于旧配置迁移。
 * @param baseUrl - 旧配置里的 Base URL。
 * @returns 地址正好等于某家时返回该家 id；否则 undefined。
 */
export function serviceForEndpoint(baseUrl: string): ServiceDef | undefined {
  return BUILTIN_SERVICES.find((def) => sameEndpoint(baseUrl, def.baseUrl));
}
