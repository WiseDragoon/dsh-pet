/**
 * 内置长期记忆实现：把本机 PowerContext 服务接到 {@link ChatMemoryProvider} 契约上。
 *
 * 召回：探到 scope → 可选地把这句话连同最近两轮改写成检索查询 → 并行检索主题记忆与原子记忆 → 分层拼成证据块前插到 userText。
 * 每步失败只放弃这一步：探测与检索失败整轮不介入，改写失败退回原句，任何情况都不阻塞对话。
 * 两层都要查：主题记忆是服务端把多轮对话沉淀成的摘要（「姐姐会缝扣子」这类关系事实只在这里），
 * 原子记忆是逐条偏好与事实（「红烧肉放两颗冰糖」这类细节只在这里），少查一层就会答不出其中一类。
 * 近期工作：配置了来源 scope 的标题时，读该 scope 里最近一天新增的原子记忆，每条压成一行给 system 提示词。
 * 服务端的列表不带时间过滤、也不按时间排序，所以拉全量活动记忆再与创建时间表按 id 对上，结果缓存几分钟。
 * 配置只经装配层注入的 getter 读，本模块不碰文件、不持有进程级状态（scope 缓存闭在实例里）。
 * @module dsh-pet/src/host/memory/powercontext
 */
import {
  registerChatMemoryProvider,
  resolveChatMemoryProvider,
  type CaptureTurn,
  type ChatMemoryProvider,
  type ChatRequest,
  type ChatTurn,
  type RecallRequest,
} from '../chat-memory-provider.ts';
import { promptText, providerText } from '../locales/index.ts';
import { defaultLog } from '../log-file.ts';
import { POWERCONTEXT_MEMORY_ID } from '../../shared/memory.ts';

/** scope 标题：一只宠物实例一个 scope，记忆不跨宠物串。 */
const scopeTitleOf = (petId: string): string => 'dsh-pet:' + petId;
/** scope 摘要：服务端建 scope 时必填（1–2000 字）；按建 scope 那一刻的语言写，之后不再改。 */
const scopeSummaryOf = (petId: string): string => providerText('memory.powercontext.scopeSummary', { petId });
/** scope 的幂等键：一只宠物一份，重复创建只会得到同一个；换掉它会多出一个删不掉的 scope。 */
const scopeKeyOf = (petId: string): string => 'dsh-pet:' + petId + ':v1';

/** 本机 CRUD 请求的超时（ms）：探 scope、建 scope、写证据都不跑模型，慢就是服务端出问题了。 */
const CRUD_TIMEOUT_MS = 1_000;
/** 检索请求的超时（ms）：hybrid 要现场调一次远程 embedding 模型，比 CRUD 慢一个量级。 */
const SEARCH_TIMEOUT_MS = 5_000;
/** 改写查询的预算（ms）：超时就用原句查，宁可查得糙也不拖住对话。 */
const REWRITE_BUDGET_MS = 800;
/** 召回总预算（ms）：改写预算 + 检索超时 + 余量，core 按这个值掐整轮。 */
const RECALL_TIMEOUT_MS = 6_000;
/** 改写查询时带上的历史轮数（1 轮 = 1 问 1 答）：只用来还原「它」「那家」这类指代。 */
const REWRITE_HISTORY_ROUNDS = 2;
/** 原子记忆检索条数：三条足够，再多只是把无关内容塞进上下文。 */
const RECALL_LIMIT = 3;
/** 主题记忆检索条数：一条主题就是整段对话的摘要，比原子记忆长得多，两条已能占满半个证据块。 */
const TOPIC_RECALL_LIMIT = 2;
/** 文本检索的超时（ms）：不走向量化，本机全文匹配，比 hybrid 快得多。 */
const TEXT_SEARCH_TIMEOUT_MS = 2_000;
/** 近期工作的时间窗（ms）：「最近一天左右」。 */
const RECENT_WINDOW_MS = 24 * 60 * 60 * 1_000;
/** 近期工作最多给几条：再多只是把提示词塞满，她也不会逐条说。 */
const RECENT_LIMIT = 12;
/** 近期工作每条的字符上限：原子记忆正文常带路径与来源说明，一行够模型认出是哪件事。 */
const RECENT_LINE_CHARS = 160;
/** 近期工作结果的缓存时长（ms）：碎碎念与对话都会取，列表要翻全量，不能每次都翻。 */
const RECENT_TTL_MS = 5 * 60_000;
/** 列表接口单页条数（服务端上限 100）与最多翻几页：封顶避免记忆库巨大时一次取数拖死。 */
const LIST_PAGE_SIZE = 100;
const LIST_MAX_PAGES = 30;
/** 列表单页的超时（ms）。 */
const LIST_TIMEOUT_MS = 2_000;
/** 查询串的字节上限：服务端收 8192，留一半余量给中文。 */
const QUERY_BYTES = 4_096;
/** 证据块的总字节上限：超了从尾部丢句子，越靠后的命中分越低。 */
const EVIDENCE_BYTES = 3_072;
// 证据块的表头与分层标题按召回那一刻的语言现取（见 prompt 字典）：表头明确告诉模型这是检索到的
// 旧信息、冲突时以用户当次输入为准；分层先给概括再给细节，模型更容易把原子条目挂到对的关系上。

/** 一次改写的输入。 */
export interface RewriteInput {
  /** 用户这一句话。 */
  readonly userText: string;
  /** 最近 {@link REWRITE_HISTORY_ROUNDS} 轮的原文（按时间正序）；没有历史时为空。 */
  readonly history: readonly ChatTurn[];
}

/** 装配层注入的依赖：配置读取与可选的查询改写。 */
export interface PowerContextDeps {
  /** 服务根地址；空串 = 没配，整轮不介入。 */
  readonly endpoint: () => string;
  /** Bearer 令牌；空串 = 不带鉴权头（服务端没开认证时）。只驻内存，禁止进日志。 */
  readonly token: () => string;
  /** 把这句话连同最近两轮改写成检索查询；缺省或返回 undefined 时用原句。 */
  readonly rewrite?: (input: RewriteInput) => Promise<string | undefined>;
  /** 「近期工作」来源 scope 的标题；缺省或空串 = 不取近期工作。 */
  readonly recentScope?: () => string;
}

/** 检索命中里本模块真正用到的两个字段。 */
interface MemoryHit {
  readonly kind: string;
  readonly text: string;
}

/** 主题记忆命中：服务端只给标题与摘要，本模块用这两段拼一行证据。 */
interface TopicHit {
  readonly title: string;
  readonly summary: string;
}

/** 一次召回的两层结果；`undefined` 表示该层失败，空数组表示查到了但没有命中。 */
interface RecallLayers {
  readonly topics: readonly TopicHit[] | undefined;
  readonly atoms: readonly MemoryHit[] | undefined;
}

/**
 * 造 PowerContext 记忆实现。
 *
 * @param deps - 地址与令牌的读取口，外加可选的查询改写。
 * @returns 注册表认得的内置实现。
 */
export function createPowerContextMemory(deps: PowerContextDeps): ChatMemoryProvider {
  /** 已探测到的 scope：一只宠物一份，键里带上地址——换了服务器不能继续往旧 scope 写。 */
  const scopes = new Map<string, string>();

  /**
   * 按标题精确找 scope，返回所有同名的 id；请求失败或响应形状不对返回 `undefined`（与「没有」区分开：
   * 没有才该创建，失败时创建只会撞出重复）。
   */
  const scopesTitled = async (title: string): Promise<string[] | undefined> => {
    const page = await callApi(deps, {
      method: 'GET',
      path: '/v1/scopes?query=' + encodeURIComponent(title) + '&query_field=title&limit=50',
      timeoutMs: CRUD_TIMEOUT_MS,
    });
    const items = (page as { items?: unknown } | undefined)?.items;
    if (!Array.isArray(items)) return undefined;
    // 服务端的 query 是模糊匹配，可能连 "dsh-pet:pet-20" 一起返回，所以按标题精确比对
    return items
      .filter((item) => (item as { title?: unknown }).title === title)
      .map((item) => (item as { scope_id?: unknown }).scope_id)
      .filter((id): id is string => typeof id === 'string' && id !== '');
  };

  /**
   * 取某只宠物的 scope id：先按标题查，没有才创建。
   *
   * 不用「幂等 POST 兜底创建」：那条路对已存在的 scope 会返回 409，语义不明确；
   * 查询 + 创建虽然多一次往返，但「检测」与「创建」各自的结果都确定。
   */
  const ensureScope = async (petId: string): Promise<string | undefined> => {
    const endpoint = deps.endpoint().trim();
    if (endpoint === '') return undefined;
    const cacheKey = endpoint + '\u0000' + petId;
    const cached = scopes.get(cacheKey);
    if (cached !== undefined) return cached;
    const title = scopeTitleOf(petId);
    const titled = await scopesTitled(title);
    if (titled === undefined) return undefined;
    const known = titled[0];
    if (known !== undefined) {
      scopes.set(cacheKey, known);
      return known;
    }
    const created = await callApi(deps, {
      method: 'POST',
      path: '/v1/scopes',
      body: {
        title,
        summary: scopeSummaryOf(petId),
        idempotency_key: scopeKeyOf(petId),
      },
      timeoutMs: CRUD_TIMEOUT_MS,
    });
    const id = (created as { scope_id?: unknown } | undefined)?.scope_id;
    if (typeof id !== 'string' || id === '') return undefined;
    scopes.set(cacheKey, id);
    return id;
  };

  /** 查询串：改写优先（带最近两轮还原指代），没有就用原话；按字节截断，服务端限 8192。 */
  const buildQuery = async (req: RecallRequest): Promise<string> => {
    const rewritten = await rewriteWithin(deps.rewrite, {
      userText: req.userText,
      history: req.prepared.history.slice(-REWRITE_HISTORY_ROUNDS * 2),
    });
    return truncateBytes(rewritten ?? req.userText, QUERY_BYTES);
  };

  const recall = async (req: RecallRequest): Promise<ChatRequest | undefined> => {
    const scopeId = await ensureScope(req.petId);
    if (scopeId === undefined) return undefined;
    const query = await buildQuery(req);
    if (query === '') return undefined;
    // 两层并行：总耗时取较慢的那一路，不让一层慢拖成两层的和。
    const [topics, atoms] = await Promise.all([searchTopics(deps, scopeId, query), search(deps, scopeId, query)]);
    const evidence = formatEvidence({ topics, atoms });
    if (evidence === '') {
      logEmptyRecall(req.petId, topics, atoms);
      return undefined;
    }
    return { ...req.prepared, userText: evidence + '\n\n' + req.prepared.userText };
  };

  const capture = async (turn: CaptureTurn): Promise<void> => {
    const scopeId = await ensureScope(turn.petId);
    if (scopeId === undefined) return;
    // 写的是 CaptureContentSourceRequest（202 受理，抽取在服务端后台跑）。
    // source_id 只带轮次时间戳：唯一性按 (scope, source_id) 算，而 scope 已是「一只宠物一个」，重试仍得同一个 id。
    // 注意不能走 /v1/scopes/{id}/sources——那条路收的是 CreateSourceRequest，不认 scope_id 与 source_id。
    await callApi(deps, {
      method: 'POST',
      path: '/v1/sources/content',
      body: {
        scope_id: scopeId,
        source_id: 'dsh-pet:' + turn.ts,
        content: promptText('memory.turn', { user: turn.userText, reply: turn.replyText }),
      },
      timeoutMs: CRUD_TIMEOUT_MS,
    });
  };

  /** 近期工作缓存：键里带地址与 scope 标题，换了服务器或来源就不会读到旧的。只缓存成功的结果。 */
  const recentCache = new Map<string, { readonly at: number; readonly lines: readonly string[] }>();

  /**
   * 近期工作：来源 scope 里最近一天新增的原子记忆，新的在前，每条一行。
   *
   * 来源没配、scope 不存在（只查不建：来源是用户别处写入的，不是宠物自己的）或任何一步失败都返回空数组。
   * 服务端既不按时间过滤也不按时间排序，所以并行拉全量活动记忆（正文）与全部原子记忆的创建时间，按 id 对上再筛。
   */
  const recentWork = async (): Promise<readonly string[]> => {
    const title = (deps.recentScope?.() ?? '').trim();
    const endpoint = deps.endpoint().trim();
    if (title === '' || endpoint === '') return [];
    const cacheKey = endpoint + '\u0000' + title;
    const now = Date.now();
    const cached = recentCache.get(cacheKey);
    if (cached !== undefined && now - cached.at < RECENT_TTL_MS) return cached.lines;
    const scopeId = (await scopesTitled(title))?.[0];
    if (scopeId === undefined) return [];
    const [heads, stamps] = await Promise.all([
      listAll((cursor) =>
        callApi(deps, {
          method: 'POST',
          path: '/v1/atomic-memory/list',
          body: { scope_id: scopeId, states: ['active'], limit: LIST_PAGE_SIZE, ...(cursor ? { cursor } : {}) },
          timeoutMs: LIST_TIMEOUT_MS,
        }),
      ),
      listAll((cursor) =>
        callApi(deps, {
          method: 'GET',
          path:
            '/v1/scopes/' +
            encodeURIComponent(scopeId) +
            '/artifacts/atomic-memory?limit=' +
            LIST_PAGE_SIZE +
            (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''),
          timeoutMs: LIST_TIMEOUT_MS,
        }),
      ),
    ]);
    // 任一份没取到就不猜：缺了正文或时间，筛出来的只会是残缺的一天
    if (heads === undefined || stamps === undefined) return [];
    const lines = recentLines(heads, stamps, now);
    recentCache.set(cacheKey, { at: now, lines });
    return lines;
  };

  return {
    id: POWERCONTEXT_MEMORY_ID,
    name: 'PowerContext',
    timeoutMs: RECALL_TIMEOUT_MS,
    recall,
    capture,
    recentWork,
  };
}

/**
 * 确保内置 PowerContext 实现在注册表里；重复调用无副作用（多次装配、热重载都会经过这里）。
 *
 * 已经注册过时直接返回，不去覆盖同 id 的另一份。
 *
 * @param deps - 地址与令牌的读取口，外加可选的查询改写。
 */
export function ensurePowerContextMemory(deps: PowerContextDeps): void {
  if (resolveChatMemoryProvider(POWERCONTEXT_MEMORY_ID).id === POWERCONTEXT_MEMORY_ID) return;
  registerChatMemoryProvider(createPowerContextMemory(deps));
}

/** 一次出站请求。 */
interface ApiCall {
  readonly method: 'GET' | 'POST';
  /** 以 `/` 开头的服务端路径（含查询串）。 */
  readonly path: string;
  /** 请求体；缺省表示不带体。 */
  readonly body?: unknown;
  /** 单次超时（ms）：检索要跑向量化，跟 CRUD 不是一个量级，由调用方各自给。 */
  readonly timeoutMs: number;
}

/**
 * 发一次 JSON 请求。
 *
 * 超时、断网、非 2xx、响应不是 JSON 一律回 `undefined`——调用方只按「这步没成」处理。
 * 错误只记端点与状态码：地址里可能带内网主机名，令牌更是不该出现在日志里。
 *
 * @param deps - 取地址与令牌。
 * @param call - 方法、路径、请求体与本次超时。
 * @returns 解析后的 JSON 值，未校验形状（调用方逐字段判）。
 */
async function callApi(deps: PowerContextDeps, call: ApiCall): Promise<unknown> {
  const base = deps.endpoint().trim().replace(/\/+$/, '');
  if (base === '') return undefined;
  const token = deps.token().trim();
  try {
    const response = await fetch(base + call.path, {
      method: call.method,
      headers: {
        'content-type': 'application/json',
        ...(token === '' ? {} : { authorization: 'Bearer ' + token }),
      },
      ...(call.body === undefined ? {} : { body: JSON.stringify(call.body) }),
      signal: AbortSignal.timeout(call.timeoutMs),
    });
    if (!response.ok) {
      defaultLog(
        'warn',
        'dsh-pet: PowerContext ' + call.method + ' ' + call.path.split('?')[0] + ' 返回 HTTP ' + response.status,
      );
      return undefined;
    }
    return await response.json();
  } catch {
    return undefined;
  }
}

/**
 * 检索原子记忆（逐条偏好与事实）；响应形状不对按失败处理。
 *
 * 先走 hybrid（语义 + 文本）；它依赖服务端的远程向量化，那一头没配好或挂了会整条报错，
 * 这时退回纯文本检索——字面匹配也比整轮什么都召不回强。
 */
async function search(deps: PowerContextDeps, scopeId: string, query: string): Promise<MemoryHit[] | undefined> {
  const hybrid = await searchAtoms(deps, scopeId, query, 'hybrid', SEARCH_TIMEOUT_MS);
  return hybrid ?? searchAtoms(deps, scopeId, query, 'text', TEXT_SEARCH_TIMEOUT_MS);
}

/** 用指定检索模式查一次原子记忆；失败（含响应形状不对）返回 `undefined`。 */
async function searchAtoms(
  deps: PowerContextDeps,
  scopeId: string,
  query: string,
  mode: 'hybrid' | 'text',
  timeoutMs: number,
): Promise<MemoryHit[] | undefined> {
  const result = await callApi(deps, {
    method: 'POST',
    path: '/v1/atomic-memory/search',
    body: {
      scope_id: scopeId,
      query,
      mode,
      limit: RECALL_LIMIT,
    },
    timeoutMs,
  });
  const hits = (result as { hits?: unknown } | undefined)?.hits;
  if (!Array.isArray(hits)) return undefined;
  return hits.map(toHit).filter((hit): hit is MemoryHit => hit !== undefined);
}

/** 检索主题记忆（多轮对话沉淀成的摘要）；响应形状不对同样按失败处理。 */
async function searchTopics(deps: PowerContextDeps, scopeId: string, query: string): Promise<TopicHit[] | undefined> {
  const result = await callApi(deps, {
    method: 'POST',
    path: '/v1/topic-memory/search',
    body: {
      scope_id: scopeId,
      query,
      limit: TOPIC_RECALL_LIMIT,
    },
    timeoutMs: SEARCH_TIMEOUT_MS,
  });
  const hits = (result as { hits?: unknown } | undefined)?.hits;
  if (!Array.isArray(hits)) return undefined;
  return hits.map(toTopicHit).filter((hit): hit is TopicHit => hit !== undefined);
}

/** 一条命中 → `{ kind, text }`；缺字段或空文本当没有这一条。 */
function toHit(value: unknown): MemoryHit | undefined {
  const memory = (value as { memory?: unknown } | undefined)?.memory;
  if (!memory || typeof memory !== 'object') return undefined;
  const record = memory as { kind?: unknown; text?: unknown };
  if (typeof record.text !== 'string' || record.text === '') return undefined;
  return { kind: typeof record.kind === 'string' ? record.kind : '', text: record.text };
}

/** 一条主题命中 → `{ title, summary }`；只有标题没有正文的条目对模型没有信息量，丢弃。 */
function toTopicHit(value: unknown): TopicHit | undefined {
  const hit = value as { title?: unknown; summary?: unknown; snippet?: unknown } | undefined;
  const summary = textField(hit?.summary) || textField(hit?.snippet);
  if (summary === '') return undefined;
  return { title: textField(hit?.title), summary };
}

/** 取一个字符串字段并去首尾空白；非字符串按空串处理。 */
function textField(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

/** 一条主题命中的展示行：`- 标题：摘要`；标题为空时只给摘要。 */
function topicLine(hit: TopicHit): string {
  return '- ' + (hit.title === '' ? '' : hit.title + promptText('memory.titleSeparator')) + hit.summary;
}

/** 证据块的一段：段标题与已按分数降序排好的行。 */
type EvidenceSection = readonly [title: string, lines: readonly string[]];

/**
 * 把两层命中分层拼成证据块。
 *
 * 主题段在原子段之前：主题概括的是一整段关系，原子条目是细节，先给概括模型才挂得对地方。
 *
 * @param layers - 两层的命中；某一层为 `undefined` 时按空处理，只剩一层也照常输出。
 * @returns 以表头开头的证据块；空串表示没有任何可用命中。
 */
function formatEvidence(layers: RecallLayers): string {
  const header = promptText('memory.evidenceHeader');
  const lines = fitSections(header, [
    [promptText('memory.topicSection'), (layers.topics ?? []).map(topicLine)],
    [promptText('memory.atomSection'), (layers.atoms ?? []).map((hit) => evidenceLine(hit.kind, hit.text))],
  ]);
  return lines.length === 0 ? '' : header + '\n' + lines.join('\n');
}

/**
 * 在字节预算内摆放各段，段标题与每一行都计入。
 *
 * 超长从尾部丢整条：越靠后的命中分越低，先丢它们的损失最小。
 * 首条就放不下时截断塞进去——单条啰嗦记忆不该让整轮召回作废。
 *
 * @param header - 证据块表头；它的字节先计入预算。
 * @param sections - 按展示顺序排列的段。
 * @returns 放得下的行；空数组表示连第一个段标题都放不下。
 */
function fitSections(header: string, sections: readonly EvidenceSection[]): string[] {
  const out: string[] = [];
  let used = Buffer.byteLength(header, 'utf8');
  let hasContent = false;
  for (const [title, lines] of sections) {
    if (lines.length === 0) continue;
    const titleCost = Buffer.byteLength('\n' + title, 'utf8');
    if (used + titleCost > EVIDENCE_BYTES) break;
    out.push(title);
    used += titleCost;
    for (const line of lines) {
      const size = Buffer.byteLength('\n' + line, 'utf8');
      if (used + size <= EVIDENCE_BYTES) {
        out.push(line);
        used += size;
        hasContent = true;
        continue;
      }
      if (hasContent) return out;
      const room = EVIDENCE_BYTES - used - 1;
      const truncated = room > 0 ? truncateBytes(line, room) : '';
      if (truncated === '') return out;
      out.push(truncated);
      return out;
    }
  }
  return out;
}

/** 一条原子记忆命中的展示行：`- [kind] 正文`。 */
function evidenceLine(kind: string, text: string): string {
  return '- ' + (kind === '' ? '' : '[' + kind + '] ') + text;
}

/**
 * 记一行「这轮召回是空的」。
 *
 * 召回为空有三条路：scope 探不到、检索失败、命中 0 条。过去三条都是静默返回，
 * 出问题时只能手工去问服务端；分层的状态写进同一行，看日志就能分清是哪条路。
 *
 * @param petId - 目标宠物；日志按它定位。
 * @param topics - 主题记忆那一路的结果。
 * @param atoms - 原子记忆那一路的结果。
 */
function logEmptyRecall(
  petId: string,
  topics: readonly TopicHit[] | undefined,
  atoms: readonly MemoryHit[] | undefined,
): void {
  const describe = (list: readonly unknown[] | undefined): string =>
    list === undefined ? '失败' : list.length + ' 条';
  const line =
    'dsh-pet: PowerContext 记忆召回无命中 pet=' +
    petId +
    '（主题 ' +
    describe(topics) +
    '，原子 ' +
    describe(atoms) +
    '）';
  // 两层都失败多半是服务没起、地址或令牌不对，与「查到了但没命中」不是一类问题
  if (topics === undefined && atoms === undefined) defaultLog('warn', line);
  else defaultLog('info', line);
}

/** 在预算内改写查询；超时、抛错、返回空串都当没改写。 */
async function rewriteWithin(rewrite: PowerContextDeps['rewrite'], input: RewriteInput): Promise<string | undefined> {
  if (rewrite === undefined) return undefined;
  const budget = AbortSignal.timeout(REWRITE_BUDGET_MS);
  const deadline = new Promise<undefined>((resolve) => {
    budget.addEventListener('abort', () => resolve(undefined), { once: true });
  });
  const attempt = Promise.resolve()
    .then(() => rewrite(input))
    .catch(() => undefined);
  const text = await Promise.race([attempt, deadline]);
  if (typeof text !== 'string') return undefined;
  const normalized = text.replace(/\s+/g, ' ').trim();
  return normalized === '' ? undefined : normalized;
}

/**
 * 翻完一个分页列表（响应形如 `{ items, next_cursor }`）。
 *
 * 任何一页失败整批作废返回 `undefined`；翻到页数上限就带着已取到的部分返回，不无限翻下去。
 *
 * @param fetchPage - 取某一页；`cursor` 缺省表示第一页。
 */
async function listAll(fetchPage: (cursor: string | undefined) => Promise<unknown>): Promise<unknown[] | undefined> {
  const all: unknown[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < LIST_MAX_PAGES; page += 1) {
    const body = (await fetchPage(cursor)) as { items?: unknown; next_cursor?: unknown } | undefined;
    if (!Array.isArray(body?.items)) return undefined;
    all.push(...body.items);
    if (typeof body.next_cursor !== 'string' || body.next_cursor === '') return all;
    cursor = body.next_cursor;
  }
  return all;
}

/**
 * 把「活动记忆（id → 正文）」与「全部原子记忆的创建时间」对上，挑出时间窗内的，新的在前。
 *
 * 创建时间表里还有已合并、已撤销的记忆，只有仍活动的才有正文，所以以正文为准。
 *
 * @param heads - 活动记忆列表项（`{ artifact: { artifact_id }, text }`）。
 * @param stamps - 原子记忆 Artifact 列表项（`{ artifact_id, created_at }`）。
 * @param now - 当前时刻（ms）。
 * @returns 至多 {@link RECENT_LIMIT} 行，每行折叠空白并截到 {@link RECENT_LINE_CHARS} 个字符。
 */
function recentLines(heads: readonly unknown[], stamps: readonly unknown[], now: number): string[] {
  const texts = new Map<string, string>();
  for (const head of heads) {
    const record = head as { artifact?: { artifact_id?: unknown }; text?: unknown } | undefined;
    const id = record?.artifact?.artifact_id;
    const text = textField(record?.text).replace(/\s+/g, ' ');
    if (typeof id === 'string' && text !== '') texts.set(id, text);
  }
  const recent: { at: number; text: string }[] = [];
  for (const stamp of stamps) {
    const record = stamp as { artifact_id?: unknown; created_at?: unknown } | undefined;
    const text = typeof record?.artifact_id === 'string' ? texts.get(record.artifact_id) : undefined;
    const at = typeof record?.created_at === 'string' ? Date.parse(record.created_at) : Number.NaN;
    if (text === undefined || !Number.isFinite(at) || now - at > RECENT_WINDOW_MS) continue;
    recent.push({ at, text });
  }
  return recent
    .sort((a, b) => b.at - a.at)
    .slice(0, RECENT_LIMIT)
    .map(({ text }) => clipChars(text, RECENT_LINE_CHARS));
}

/** 按字符（Unicode 码点）截断，超长时以省略号收尾。 */
function clipChars(text: string, limit: number): string {
  const chars = Array.from(text);
  return chars.length <= limit ? text : chars.slice(0, limit - 1).join('') + '…';
}

/** 按 UTF-8 字节截断；不会把多字节字符切半个。 */
function truncateBytes(text: string, limit: number): string {
  if (Buffer.byteLength(text, 'utf8') <= limit) return text;
  let out = '';
  let used = 0;
  for (const char of text) {
    const size = Buffer.byteLength(char, 'utf8');
    if (used + size > limit) break;
    out += char;
    used += size;
  }
  return out;
}
