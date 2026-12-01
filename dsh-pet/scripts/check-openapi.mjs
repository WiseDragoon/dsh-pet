/**
 * OpenAPI 文档校验，随发布链的 prepack 门禁运行：中文原版 openapi.yaml 与英文译本 openapi.en.yaml 各自 YAML 可解析、
 * 所有 $ref 都能解析到、路径/操作/响应符合 3.1 基本要求、每条路径都真实存在于宿主半侧的路由实现里（防文档漂移）；
 * 译本还必须与原版除说明文字外完全一致（防译本漂移）。
 * 只做静态比对，不起服务、不发请求，也不校验示例内容的语义。
 * 路径一律从本文件位置解析而非 CWD：文档在仓库根，本文件在 dsh-pet/scripts/。
 * 必须始终：任何一项失败都以非零退出码结束，坏文档不能进发布链。
 * @module dsh-pet/scripts/check-openapi
 */
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const yaml = require('js-yaml');

const HERE = dirname(fileURLToPath(import.meta.url)); // dsh-pet/scripts
const SPEC_DIR = join(HERE, '..', '..'); // 仓库根
/** 第一份是中文原版，结构以它为准；其余是译本，逐一与它比对。 */
const SPEC_FILES = ['openapi.yaml', 'openapi.en.yaml'];
const ROUTES_DIR = join(HERE, '..', 'src', 'host', 'routes');
const METHODS = ['get', 'put', 'post', 'delete', 'patch', 'head', 'options', 'trace'];
/** 译本只许改这些键的取值：它们承载说明文字与示例，不参与契约。 */
const PROSE_KEYS = new Set(['description', 'summary', 'title', 'example', 'examples']);
/** 结构副本里说明性键统一换成的占位。 */
const PROSE_PLACEHOLDER = '<prose>';
/** 结构差异最多列出的条数；改坏一大片时只计总数，不刷屏。 */
const MAX_DIFFS = 8;

const fail = [];
const ok = [];

/** 单份文档的结论收集器：带文件名前缀，两份文档的结论混排时仍能分清出处。 */
const reporter = (file) => ({
  ok: (msg) => ok.push(`[${file}] ${msg}`),
  fail: (msg) => fail.push(`[${file}] ${msg}`),
});

/** 按 JSON Pointer 解析文档内引用（含 ~1/~0 反转义），解析不到返回 undefined。 */
const deref = (doc, ref) => {
  if (!ref.startsWith('#/')) return undefined;
  let cur = doc;
  for (const seg of ref.slice(2).split('/')) {
    cur = cur?.[seg.replace(/~1/g, '/').replace(/~0/g, '~')];
    if (cur === undefined) return undefined;
  }
  return cur;
};

/** openapi 版本与必备顶层字段。 */
const checkTopLevel = (doc, report) => {
  if (doc.openapi !== '3.1.0') report.fail(`openapi 版本应为 3.1.0，实际 ${doc.openapi}`);
  else report.ok('openapi 3.1.0');
  for (const key of ['info', 'paths', 'components', 'servers', 'tags']) {
    if (!doc[key]) report.fail(`缺少顶层字段 ${key}`);
  }
  if (!doc.info?.title || !doc.info?.version) report.fail('info.title / info.version 缺失');
};

/** 深度遍历文档，逐个校验 $ref 可解析并计数。 */
const checkRefs = (doc, report) => {
  let refCount = 0;
  const walk = (node, path) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach((v, i) => walk(v, `${path}[${i}]`));
    for (const [k, v] of Object.entries(node)) {
      if (k === '$ref' && typeof v === 'string') {
        refCount++;
        if (deref(doc, v) === undefined) report.fail(`悬空 $ref: ${v}（位于 ${path}）`);
      } else walk(v, `${path}.${k}`);
    }
  };
  walk(doc, '$');
  report.ok(`${refCount} 个 $ref 全部可解析`);
};

/** 单个操作：operationId、summary、已声明的 tags、合法响应码与可绑定的内联参数。 */
const checkOperation = (doc, label, op, report) => {
  if (!op.operationId) report.fail(`${label} 缺少 operationId`);
  if (!op.summary) report.fail(`${label} 缺少 summary`);
  if (!Array.isArray(op.tags) || !op.tags.length) report.fail(`${label} 缺少 tags`);
  else
    for (const t of op.tags) {
      if (!doc.tags?.some((x) => x.name === t)) report.fail(`${label} 的 tag「${t}」未在顶层声明`);
    }
  if (!op.responses || !Object.keys(op.responses).length) report.fail(`${label} 缺少 responses`);
  for (const [code, r] of Object.entries(op.responses ?? {})) {
    if (!/^[1-5](\d\d|XX)$/.test(code)) report.fail(`${label} 响应码非法: ${code}`);
    if (!r.description && !r.$ref) report.fail(`${label} 响应 ${code} 缺少 description`);
  }
  // 内联参数必须自带 name/in，否则路由无法绑定；$ref 参数交给悬空引用检查。
  for (const prm of op.parameters ?? []) {
    if (prm.$ref === undefined && (!prm.name || !prm.in)) report.fail(`${label} 的参数缺少 name/in`);
  }
};

/** 逐条路径检查前缀与其下全部操作，并统计路径 / 操作数。 */
const checkOperations = (doc, report) => {
  const paths = doc.paths ?? {};
  let ops = 0;
  for (const [p, item] of Object.entries(paths)) {
    if (!p.startsWith('/dsh-pet-7340')) report.fail(`路径未使用 /dsh-pet-7340 前缀: ${p}`);
    const keys = Object.keys(item).filter((k) => METHODS.includes(k));
    if (keys.length === 0) report.fail(`${p} 没有任何操作`);
    for (const m of keys) {
      ops++;
      checkOperation(doc, `${m.toUpperCase()} ${p}`, item[m], report);
    }
  }
  report.ok(`${Object.keys(paths).length} 条路径 / ${ops} 个操作`);
};

// 宿主半侧的路由分派在各领域处理器里：精确匹配写 `rest === 'x'`，rest 可能是两段（config/meta）；
// 素材领域按一级段兜底，写 `scope === 'x'`。所以两侧都归一化成一级段再比对，否则会互相误报。
// 逐个处理器扫而不是只看分发器：分发器只列处理器，段名都在各自文件里。
// 必须递归：领域处理器按子目录分（如 routes/config/），只扫一层会把子目录里的 rest 分支漏掉，
// 于是「文档里有、实现也在」被误报成实现缺失。
const routeSources = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return routeSources(full);
    return entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts') ? [full] : [];
  });

/** 扫一遍宿主半侧的路由处理器，收集已实现的一级段；两份文档共用这一份结果。 */
const collectImplemented = () => {
  const implemented = new Set();
  for (const file of routeSources(ROUTES_DIR)) {
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/rest === '([^']+)'/g)) implemented.add(m[1].split('/')[0]);
    // 素材领域既有正向分支，也有反向守卫（`scope !== 'thumb'` 才是 thumb 分支），两种都算。
    for (const m of src.matchAll(/scope (?:===|!==) '([^']+)'/g)) implemented.add(m[1]);
  }
  return implemented;
};

/** 文档路径与宿主实现双向比对：文档有而实现没有、实现有而文档没有，都算失败。 */
const checkRoutes = (doc, report, implemented) => {
  const documented = new Set();
  for (const p of Object.keys(doc.paths ?? {})) {
    const seg = p.slice('/dsh-pet-7340/'.length).split('/')[0];
    if (seg && !seg.startsWith('{')) documented.add(seg);
  }
  for (const seg of documented) {
    if (!implemented.has(seg)) report.fail(`文档里的 /${seg} 在 host 路由实现中不存在`);
  }
  for (const seg of implemented) {
    if (!documented.has(seg)) report.fail(`host 实现了 /${seg}，但文档里没有`);
  }
  report.ok(`路由对齐：${[...documented].sort().join(', ')}`);
};

/** 组件 schema 要么自带类型组合、要么引用别处，否则消费者无法据此生成代码。 */
const checkSchemas = (doc, report) => {
  for (const [name, s] of Object.entries(doc.components?.schemas ?? {})) {
    if (!s || typeof s !== 'object') report.fail(`schema ${name} 不是对象`);
    else if (!s.type && !s.oneOf && !s.allOf && !s.anyOf && !s.$ref) report.fail(`schema ${name} 没有 type/oneOf`);
  }
};

/** 对单份文档跑全部结构校验，原版与译本一视同仁。 */
const checkDocument = (doc, report, implemented) => {
  checkTopLevel(doc, report);
  checkRefs(doc, report);
  checkOperations(doc, report);
  checkRoutes(doc, report, implemented);
  checkSchemas(doc, report);
};

/** 读取并解析一份文档；读不到、解析失败或顶层不是对象时记失败并返回 undefined。 */
const loadSpec = (file, report) => {
  try {
    const doc = yaml.load(readFileSync(join(SPEC_DIR, file), 'utf8'));
    if (doc && typeof doc === 'object') return doc;
    report.fail('顶层不是 YAML 对象');
  } catch (err) {
    report.fail(`读取或解析失败：${err.message}`);
  }
  return undefined;
};

/**
 * 生成只剩契约的结构副本：说明性键的取值统一换成占位。
 * 换值而不删键，译本漏掉某处说明也算结构差异；properties 下的键是字段名而不是说明
 * （如 EnvironmentWeather 的 summary 字段），照常参与比对。
 */
const skeleton = (node, parentKey) => {
  if (Array.isArray(node)) return node.map((item) => skeleton(item));
  if (!node || typeof node !== 'object') return node;
  return Object.fromEntries(
    Object.entries(node).map(([key, value]) => [
      key,
      PROSE_KEYS.has(key) && parentKey !== 'properties' ? PROSE_PLACEHOLDER : skeleton(value, key),
    ]),
  );
};

/** JSON Pointer 单段转义：~ → ~0，/ → ~1。 */
const pointerSegment = (key) => String(key).replace(/~/g, '~0').replace(/\//g, '~1');

/** 值的结构类别：数组与 null 单列，其余按 typeof。 */
const kindOf = (value) => {
  if (Array.isArray(value)) return 'array';
  if (value === null) return 'null';
  return typeof value;
};

/**
 * 深比较两份结构副本，把差异位置以 JSON Pointer 追加进 diffs。
 *
 * @param base - 原版的结构副本。
 * @param other - 译本的结构副本。
 * @param pointer - 当前位置的 JSON Pointer，根为空串。
 * @param diffs - 差异收集器，就地追加。
 */
const diffStructure = (base, other, pointer, diffs) => {
  const at = `#${pointer}`;
  if (kindOf(base) !== kindOf(other)) {
    diffs.push(`${at}：原版是 ${kindOf(base)}，译本是 ${kindOf(other)}`);
    return;
  }
  if (Array.isArray(base)) {
    if (base.length !== other.length) diffs.push(`${at}：原版数组长 ${base.length}，译本 ${other.length}`);
    const shared = Math.min(base.length, other.length);
    for (let i = 0; i < shared; i++) diffStructure(base[i], other[i], `${pointer}/${i}`, diffs);
    return;
  }
  if (kindOf(base) === 'object') {
    diffObject(base, other, pointer, diffs);
    return;
  }
  if (base !== other) diffs.push(`${at}：原版 ${JSON.stringify(base)}，译本 ${JSON.stringify(other)}`);
};

/** 对象逐键比对：缺键、多键与键顺序都算差异（译本要能与原版逐行对照），再递归共有键。 */
const diffObject = (base, other, pointer, diffs) => {
  const baseKeys = Object.keys(base);
  const otherKeys = Object.keys(other);
  for (const key of baseKeys) {
    if (!Object.hasOwn(other, key)) diffs.push(`#${pointer}/${pointerSegment(key)}：译本缺少该键`);
  }
  for (const key of otherKeys) {
    if (!Object.hasOwn(base, key)) diffs.push(`#${pointer}/${pointerSegment(key)}：原版没有该键`);
  }
  const shared = baseKeys.filter((key) => Object.hasOwn(other, key));
  const sharedInOther = otherKeys.filter((key) => Object.hasOwn(base, key));
  if (shared.join('\0') !== sharedInOther.join('\0')) diffs.push(`#${pointer}：键顺序与原版不同`);
  for (const key of shared) diffStructure(base[key], other[key], `${pointer}/${pointerSegment(key)}`, diffs);
};

/** 译本与原版的结构副本逐键比对；不一致时列出前几处差异的 JSON Pointer。 */
const checkParity = (docs) => {
  const [base, ...translations] = docs;
  // 原版没读成时前面已记失败，没有比对基准。
  if (base?.file !== SPEC_FILES[0]) return;
  const expected = skeleton(base.doc);
  const prose = `说明文字（${[...PROSE_KEYS].join('/')}）`;
  for (const { file, doc } of translations) {
    const report = reporter(file);
    const diffs = [];
    diffStructure(expected, skeleton(doc), '', diffs);
    if (diffs.length === 0) {
      report.ok(`与 ${base.file} 除${prose}外完全一致`);
      continue;
    }
    const shown = Math.min(diffs.length, MAX_DIFFS);
    report.fail(`与 ${base.file} 除${prose}外不一致，共 ${diffs.length} 处，前 ${shown} 处：`);
    for (const diff of diffs.slice(0, shown)) report.fail(`  ${diff}`);
  }
};

const implemented = collectImplemented();
const loaded = [];
for (const file of SPEC_FILES) {
  const report = reporter(file);
  const doc = loadSpec(file, report);
  if (!doc) continue;
  checkDocument(doc, report, implemented);
  loaded.push({ file, doc });
}
checkParity(loaded);

console.log('通过：');
for (const l of ok) console.log('  ✓ ' + l);
if (fail.length) {
  console.log('\n失败：');
  for (const l of fail) console.log('  ✗ ' + l);
  process.exit(1);
}
console.log(`\nOpenAPI 文档校验全部通过（${SPEC_FILES.join('、')}）。`);
