/**
 * 表单草稿的落地：把设置页正在填的值与已保存设置合成「测试连接」和「拉取模型」要用的那一份。
 *
 * 不发请求、不校验地址格式（各自的调用方负责）。
 * 必须始终成立：缺省的字段取自草稿所属服务商自己的那一栏，绝不把 A 家保存的密钥拿去配 B 家的地址。
 * @module dsh-pet/src/standalone/ai-provider/draft
 */
import type { StandaloneAiSettings } from '../ai-config.ts';
import { isServiceId, resolveProtocol, serviceKeyName, type AiProtocol, type ServiceId } from '../services.ts';

/** 一份草稿：缺省已补齐，字符串已去首尾空白。 */
export interface ResolvedDraft {
  service: ServiceId;
  protocol: AiProtocol;
  baseUrl: string;
  model: string;
  apiKey: string;
}

/** 草稿输入：任一项缺省则沿用已保存的值；密钥空串视为没填。 */
export interface DraftInput {
  service?: string;
  protocol?: string;
  baseUrl?: string;
  model?: string;
  apiKey?: string;
}

/**
 * 合成草稿。
 * @param current - 已保存的成品设置。
 * @param input - 表单里填的值。
 * @returns 补齐后的草稿；不需要密钥的服务商密钥恒为空串。
 */
export function resolveDraft(current: Readonly<StandaloneAiSettings>, input: DraftInput): ResolvedDraft {
  const service = isServiceId(input.service) ? input.service : current.service;
  const same = service === current.service;
  const profile = same
    ? { protocol: current.protocol, baseUrl: current.baseUrl, model: current.model }
    : current.profiles[service];
  const keyName = serviceKeyName(service);
  const saved = same ? current.apiKey : keyName ? current.keys[keyName] : '';
  const typed = input.apiKey !== undefined && input.apiKey !== '' ? input.apiKey : saved;
  return {
    service,
    protocol: resolveProtocol(service, input.protocol, profile.protocol),
    baseUrl: (input.baseUrl !== undefined ? input.baseUrl : profile.baseUrl).trim(),
    model: (input.model !== undefined ? input.model : profile.model).trim(),
    apiKey: keyName ? typed.trim() : '',
  };
}
