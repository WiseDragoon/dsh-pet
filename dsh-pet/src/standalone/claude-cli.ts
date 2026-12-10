/**
 * 独立模式的 Claude Code 命令行传输：用本机已登录的 `claude -p` 回答，不需要 API 密钥。
 *
 * 只负责启动子进程、喂入提示词并把流式输出翻成文本增量；限额、忙状态与失败归一仍归 ai-provider。
 * 必须始终成立：子进程只拿到显式重建的环境与一次性的空目录，不加载用户的设置、插件、钩子与工具，
 * 因此不会触发桌宠自己的钩子造成回环；返回或抛错前一定结束子进程并清掉临时目录。
 * @module dsh-pet/src/standalone/claude-cli
 */
import { spawn } from 'node:child_process';
import { accessSync, constants, mkdtempSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, isAbsolute, join } from 'node:path';
import type { AiRequest, AiTextMessage, AiTransportEvent } from './ai-transport.ts';

/** 失败归类：决定上层给用户看哪句话。 */
export type ClaudeCliFailure = 'missing' | 'auth' | 'rate-limit' | 'failed';

/** 命令行调用失败；message 只写固定说明，子进程的原始输出只进 cause。 */
export class ClaudeCliError extends Error {
  readonly kind: ClaudeCliFailure;
  constructor(kind: ClaudeCliFailure, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ClaudeCliError';
    this.kind = kind;
  }
}

/** 单行输出的上限：超过说明对端不在说 NDJSON，直接放弃。 */
const MAX_LINE_CHARS = 1_000_000;
/** 保留的 stderr 长度，只用来判断失败原因。 */
const MAX_STDERR_CHARS = 4096;
/** 请求被取消后，宽限这么久还没退出就强杀。 */
const KILL_GRACE_MS = 2000;
/** 模型名要进命令行参数：必须以字母数字开头，杜绝被当成选项。 */
const MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._\-[\]]{0,63}$/;
/** 即使用户没写系统提示也要给一份：缺省时子进程会套上整套编程助手的默认提示。 */
const FALLBACK_SYSTEM = 'You are a helpful assistant. Answer directly and briefly.';
/** 子进程不得继承的环境变量：这些会让调用改走别的账号、地址或把自己当成嵌套会话。 */
const BLOCKED_ENV = new Set(['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'CLAUDECODE']);
/** `CLAUDE_CODE_` 前缀的变量里唯一要保留的：用 `claude setup-token` 登录的人靠它鉴权。 */
const KEPT_ENV = 'CLAUDE_CODE_OAUTH_TOKEN';

/**
 * 找 `claude` 可执行文件。
 * @param env - 查找用的环境；`DSH_PET_CLAUDE_BIN` 优先，其后是 PATH 里的绝对目录与 `~/.local/bin`。
 * @returns 可执行文件的绝对路径；找不到时 undefined。
 */
export function findClaudeBinary(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const names = process.platform === 'win32' ? ['claude.exe'] : ['claude'];
  const explicit = env.DSH_PET_CLAUDE_BIN;
  const candidates: string[] = explicit && isAbsolute(explicit) ? [explicit] : [];
  // 相对目录（含空项）意味着「当前目录」，不能拿来找可执行文件。
  const dirs = [...(env.PATH ?? '').split(delimiter).filter((dir) => dir !== '' && isAbsolute(dir))];
  dirs.push(join(env.HOME || homedir(), '.local', 'bin'));
  for (const dir of dirs) for (const name of names) candidates.push(join(dir, name));
  for (const file of candidates) {
    try {
      accessSync(file, constants.X_OK);
      return file;
    } catch {
      // 不存在或不可执行：换下一个候选。
    }
  }
  return undefined;
}

/**
 * 子进程的环境：照搬宿主的，去掉会改变账号或地址的那几项。
 * @param source - 宿主环境。
 * @returns 新对象，不改动入参。
 */
export function cliEnvironment(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(source)) {
    if (value === undefined || BLOCKED_ENV.has(name)) continue;
    if (name.startsWith('CLAUDE_CODE_') && name !== KEPT_ENV) continue;
    env[name] = value;
  }
  return env;
}

/**
 * 把多轮消息折成一条提示词：`-p` 只收一段输入，早先的轮次放进一个标签块里供模型参考。
 * @param messages - 规范化后的消息，最后一条必为用户消息。
 * @returns 要写进子进程 stdin 的文本。
 */
export function cliPrompt(messages: readonly AiTextMessage[]): string {
  const last = messages[messages.length - 1];
  const earlier = messages.slice(0, -1);
  if (earlier.length === 0) return last.content;
  const turns = earlier.map((message) => `<${message.role}>\n${message.content}\n</${message.role}>`).join('\n');
  return `<conversation_so_far>\n${turns}\n</conversation_so_far>\n\n${last.content}`;
}

/** 把子进程的失败文本归类。 */
function classify(text: string): ClaudeCliFailure {
  if (/not logged in|please run \/login|invalid api key|authentication|unauthori[sz]ed|oauth|\b401\b/i.test(text)) {
    return 'auth';
  }
  if (/rate.?limit|usage limit|overloaded|too many requests|\b429\b/i.test(text)) return 'rate-limit';
  return 'failed';
}

/** 取一个 stream_event 里的文本增量；不是文本增量时返回 undefined。 */
function textDelta(message: Record<string, unknown>): string | undefined {
  const event = message.event as Record<string, unknown> | undefined;
  const delta =
    event?.type === 'content_block_delta' ? (event.delta as Record<string, unknown> | undefined) : undefined;
  return delta?.type === 'text_delta' && typeof delta.text === 'string' ? delta.text : undefined;
}

/**
 * 用 `claude -p` 回答一次请求，产出文本增量。
 * @param model - Claude Code 认的模型别名或完整模型名。
 * @param request - 规范化后的请求。
 * @param signal - 取消信号；取消即结束子进程。
 * @returns 文本增量的异步序列。
 * @throws {ClaudeCliError} 找不到命令行、未登录、被限流或子进程失败时。
 */
export async function* claudeCliTextStream(
  model: string,
  request: AiRequest,
  signal: AbortSignal,
): AsyncIterable<AiTransportEvent> {
  if (!MODEL_PATTERN.test(model)) throw new ClaudeCliError('failed', 'Invalid Claude Code model name.');
  const binary = findClaudeBinary();
  if (!binary) throw new ClaudeCliError('missing', 'Claude Code command line not found.');
  if (signal.aborted) throw new Error('Standalone AI request cancelled.');

  // 一次性的空目录：不让命令行在这里找到 CLAUDE.md、项目设置或会话缓存。
  const cwd = mkdtempSync(join(tmpdir(), 'dsh-pet-claude-'));
  const args = [
    '-p',
    `--model=${model}`,
    '--output-format=stream-json',
    '--include-partial-messages',
    '--verbose',
    // 不给任何工具，也不加载用户级设置、技能、MCP 与钩子：只要一次纯文本回答。
    '--tools',
    '',
    '--no-session-persistence',
    '--disable-slash-commands',
    '--strict-mcp-config',
    '--setting-sources=project',
    '--settings={"disableAllHooks":true}',
    `--system-prompt=${request.system || FALLBACK_SYSTEM}`,
  ];
  const child = spawn(binary, args, {
    cwd,
    env: cliEnvironment(process.env),
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });

  const queue: string[] = [];
  let wake: (() => void) | undefined;
  let closed = false;
  let failure: ClaudeCliError | undefined;
  let streamed = false;
  let finalText = '';
  let finalError = '';
  let stderr = '';
  let buffer = '';
  let killTimer: NodeJS.Timeout | undefined;
  const notify = (): void => {
    const resume = wake;
    wake = undefined;
    resume?.();
  };
  const stop = (): void => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    child.kill('SIGTERM');
    killTimer ??= setTimeout(() => child.kill('SIGKILL'), KILL_GRACE_MS);
    killTimer.unref();
  };
  const onLine = (line: string): void => {
    let message: Record<string, unknown>;
    try {
      message = JSON.parse(line) as Record<string, unknown>;
    } catch {
      return;
    }
    if (message.type === 'stream_event') {
      const text = textDelta(message);
      if (text) {
        streamed = true;
        queue.push(text);
      }
    } else if (message.type === 'result') {
      if (message.is_error === true) finalError = typeof message.result === 'string' ? message.result : 'error';
      else if (typeof message.result === 'string') finalText = message.result;
    }
  };

  // 取消时既要结束子进程，也要叫醒正在等输出的消费端：不必等进程真的退出才收尾。
  const onAbort = (): void => {
    stop();
    notify();
  };
  signal.addEventListener('abort', onAbort, { once: true });
  child.stdin.on('error', () => undefined);
  child.stdin.end(cliPrompt(request.messages));
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (chunk: string) => {
    if (stderr.length < MAX_STDERR_CHARS) stderr += chunk.slice(0, MAX_STDERR_CHARS - stderr.length);
  });
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk: string) => {
    buffer += chunk;
    for (let end = buffer.indexOf('\n'); end >= 0; end = buffer.indexOf('\n')) {
      onLine(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
    }
    if (buffer.length > MAX_LINE_CHARS) {
      failure = new ClaudeCliError('failed', 'Claude Code produced an oversized line.');
      stop();
    }
    notify();
  });
  child.once('error', (error: NodeJS.ErrnoException) => {
    failure = new ClaudeCliError(
      error.code === 'ENOENT' ? 'missing' : 'failed',
      error.code === 'ENOENT' ? 'Claude Code command line not found.' : 'Claude Code could not be started.',
      { cause: error },
    );
    closed = true;
    notify();
  });
  child.once('close', (code) => {
    if (buffer.trim()) onLine(buffer);
    buffer = '';
    if (!failure && !signal.aborted) {
      const reason = finalError || (code === 0 ? '' : stderr);
      if (reason || code !== 0) {
        failure = new ClaudeCliError(classify(reason), 'Claude Code could not answer this request.', {
          cause: new Error(reason.slice(0, MAX_STDERR_CHARS) || `exit code ${String(code)}`),
        });
      } else if (!streamed && finalText) queue.push(finalText);
    }
    closed = true;
    notify();
  });

  try {
    while (true) {
      const text = queue.shift();
      if (text !== undefined) {
        yield { text };
        continue;
      }
      if (closed || signal.aborted) break;
      await new Promise<void>((resolve) => {
        wake = resolve;
      });
    }
    if (signal.aborted) throw new Error('Standalone AI request cancelled.');
    if (failure) throw failure;
  } finally {
    signal.removeEventListener('abort', onAbort);
    stop();
    if (closed && killTimer) clearTimeout(killTimer);
    rmSync(cwd, { recursive: true, force: true });
  }
}
