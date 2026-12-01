/**
 * 语言上报路由（src/host/routes/locale.ts）的契约测试。
 */
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';

import type { RouteResult } from '../http.ts';
import { handleLocaleRoutes } from './locale.ts';
import type { PetRouteDeps } from './types.ts';

/** 只带语言解析器的依赖替身；记录每次上报。 */
function depsWith(reports: string[]): PetRouteDeps {
  return {
    lang: {
      current: () => ({ lang: 'zh', source: 'default' }),
      refresh: () => ({ lang: 'zh', source: 'default' }),
      report: (locale: string) => {
        reports.push(locale);
        return { lang: 'en', source: 'page' };
      },
    },
  } as unknown as PetRouteDeps;
}

/** 发一次请求。 */
function call(deps: PetRouteDeps, method: string, body?: string, rest = 'locale'): Promise<RouteResult | undefined> {
  return handleLocaleRoutes(deps, { url: new URL('http://127.0.0.1/dsh-pet-7340/' + rest), rest, method, body });
}

/** 取 JSON 应答体。 */
function json(result: RouteResult | undefined): Record<string, unknown> {
  assert.ok(result && result.kind === 'json', '应为 JSON 应答');
  return result.obj as Record<string, unknown>;
}

describe('POST /locale', () => {
  test('合法标签交给解析器，回执解析结果', async () => {
    const reports: string[] = [];
    const body = json(await call(depsWith(reports), 'POST', JSON.stringify({ locale: 'en-US' })));
    assert.deepEqual(reports, ['en-US']);
    assert.equal(body.lang, 'en');
    assert.equal(body.source, 'page');
  });

  test('非法标签、坏 JSON 与超大请求体都被拒，且不上报', async () => {
    const reports: string[] = [];
    const deps = depsWith(reports);
    assert.equal(json(await call(deps, 'POST', JSON.stringify({ locale: 'en;drop' }))).ok, false);
    assert.equal(json(await call(deps, 'POST', JSON.stringify({}))).ok, false);
    assert.equal(json(await call(deps, 'POST', '{')).ok, false);
    assert.equal(json(await call(deps, 'POST', JSON.stringify({ locale: 'en', pad: 'x'.repeat(2048) }))).ok, false);
    assert.deepEqual(reports, []);
  });

  test('只接 POST；别的路径不归本路由', async () => {
    const deps = depsWith([]);
    assert.equal(json(await call(deps, 'GET')).ok, false);
    assert.equal(await call(deps, 'POST', '{}', 'state'), undefined);
  });
});
