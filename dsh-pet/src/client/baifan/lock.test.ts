/**
 * 「吃白饭」占用锁的失败文案：取锁失败的原因会原样进页面底部的提示条，必须跟着宠物语言走。
 *
 * 只走「新建锁就被拒」这一条：不碰 sessionStorage（Node 里没有，读写都被收住）、不进等待循环。
 * 跑法：node --experimental-strip-types --test src/client/baifan/lock.test.ts
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import { createLock } from './lock.ts';
import type { Transport } from './transport.ts';

/** 假传输层：每次调用都回同一个应答，其余成员给空实现。 */
function rejecting(reply: Record<string, unknown>): Transport {
  return {
    attach: () => {},
    call: async () => reply,
    pose: () => null,
    progress: () => null,
    waitPlayback: async () => ({ status: 'gone' }),
  } as unknown as Transport;
}

/** 取一次锁，返回失败原因。 */
async function acquireError(reply: Record<string, unknown>): Promise<string> {
  const lock = createLock(
    rejecting(reply),
    'pet-1',
    () => true,
    () => {},
  );
  try {
    await lock.acquire();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  return '';
}

afterEach(() => {
  resetPetLang();
});

describe('createLock —— 取锁失败的原因', () => {
  test('宠物没显示在网页里 → 中文原文带上 display', async () => {
    const message = await acquireError({ ok: false, reason: 'pet-not-displayed', display: 'desktop' });
    assert.equal(message, '这只宠物没显示在网页里（display=desktop）');
  });

  test('宠物语言是英文 → 英文原因', async () => {
    setPetLang('en');
    assert.equal(
      await acquireError({ ok: false, reason: 'pet-not-displayed', display: 'desktop' }),
      'This pet isn’t shown on the web page (display=desktop)',
    );
    assert.equal(await acquireError({ ok: false, reason: 'boom' }), 'Couldn’t get the lock: boom');
  });
});
