/**
 * 设置页「测试连接」：用一次最小请求验证地址、模型与密钥，把常见失败翻成可操作的说明。
 *
 * 不复用正式通道：不污染限流窗口、忙状态与暂停标记，超时也是独立的 15 秒。
 * 不判断服务是否已释放（归 ./create），也不校验设置是否已保存（用户可能正在填表单）。
 * @module dsh-pet/src/standalone/ai-provider/test-connection
 */
import { DEFAULT_AI_SETTINGS, type StandaloneAiSettings } from '../ai-config.ts';
import { isAuthenticationFailure, isRateLimitFailure, sdkTextStream, type AiFetch } from '../ai-transport.ts';
import { ClaudeCliError } from '../claude-cli.ts';
import { t } from '../locales/index.ts';
import { missingSetting } from '../services.ts';
import { resolveDraft } from './draft.ts';
import type { TestConnectionInput, TestConnectionResult } from './types.ts';

/** 探测请求的封顶时长：与正式通道的设置超时无关，固定 15 秒。 */
const PROBE_TIMEOUT_MS = 15_000;
/** 收到这么多字符就认为连通，不再等模型把话说完。 */
const PROBE_MAX_CHARS = 40;

/** 缺哪一项就给哪一句提示。 */
const MISSING_MESSAGES = { baseUrl: 'ai.needBaseUrl', model: 'ai.needModel', key: 'ai.needKey' } as const;

/** 把探测失败翻成可操作的一句话；原始 message 只在兜底分支透出。 */
function describeFailure(error: unknown, controller: AbortController): string {
  if (controller.signal.aborted) return t('test.timeout');
  if (error instanceof ClaudeCliError && error.kind === 'missing') return t('test.cliMissing');
  if (error instanceof ClaudeCliError && error.kind === 'auth') return t('test.cliAuth');
  if (isAuthenticationFailure(error)) return t('ai.authFailed');
  if (isRateLimitFailure(error)) return t('test.rateLimit');
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('404')) return t('test.notFound');
  if (raw.includes('ECONNREFUSED') || raw.includes('fetch failed')) return t('test.unreachable');
  return t('test.failed', { error: raw });
}

/**
 * 跑一次探测请求。
 * @param fetcher - 传输实现（生产是官方 SDK 的 fetch）。
 * @param current - 当前已保存的设置：输入里缺省的字段从这里取。
 * @param input - 用户在表单里填的值。
 * @returns 成功时带一句模型回复；失败时 message 说明该改哪里。
 */
export async function testAiConnection(
  fetcher: AiFetch,
  current: StandaloneAiSettings,
  input: TestConnectionInput,
): Promise<TestConnectionResult> {
  const draft = resolveDraft(current, input);
  const missing = missingSetting(draft);
  if (missing !== undefined) return { ok: false, message: t(MISSING_MESSAGES[missing]) };

  const settings: StandaloneAiSettings = {
    ...DEFAULT_AI_SETTINGS,
    ...draft,
    maxTokens: 32,
    timeoutMs: PROBE_TIMEOUT_MS,
  };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const probe = sdkTextStream(
      settings,
      { system: '', messages: [{ role: 'user', content: 'hi' }] },
      controller.signal,
      fetcher,
    );
    let reply = '';
    for await (const chunk of probe) {
      if (chunk.refusal) return { ok: false, message: t('test.refused') };
      if (!chunk.text) continue;
      reply += chunk.text;
      if (reply.length >= PROBE_MAX_CHARS) break;
    }
    return reply.trim()
      ? { ok: true, message: t('test.ok'), reply: reply.trim() }
      : { ok: true, message: t('test.okEmpty'), reply: t('test.emptyReply') };
  } catch (error) {
    return { ok: false, message: describeFailure(error, controller) };
  } finally {
    clearTimeout(timer);
  }
}
