/**
 * 「测试弹窗」动作的契约：测试通知的标题与正文、失败理由都取自注入的 `t`，语言跟着设置页走。
 *
 * 用假的 Notification 记录构造参数，不弹真通知；每个用例自己装、自己拆。
 * 跑法：node --experimental-strip-types --test src/client/settings/notify-test.test.ts
 */
import { afterEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../../shared/lang.ts';
import type { Feedback } from './actions.ts';
import { en } from './locales/en.ts';
import { zh } from './locales/zh.ts';
import { runNotificationTest } from './notify-test.ts';

/** 一次通知构造的参数。 */
interface Shown {
  title: string;
  body?: string;
}

/**
 * 装上假的 Notification，跑完一次测试弹窗再拆掉。
 *
 * @param dict - 设置页字典，充当 `t`。
 * @param permission - 申请后的权限结果。
 * @returns 弹出的通知与回报给设置页的反馈。
 */
async function runWith(
  dict: Record<string, string>,
  permission: NotificationPermission,
): Promise<{ shown: Shown[]; reports: Feedback[] }> {
  const shown: Shown[] = [];
  const reports: Feedback[] = [];
  class FakeNotification {
    static permission: NotificationPermission = 'default';
    static requestPermission = async (): Promise<NotificationPermission> => permission;
    onclick: (() => void) | null = null;
    constructor(title: string, options?: NotificationOptions) {
      shown.push({ title, ...(options?.body === undefined ? {} : { body: options.body }) });
    }
    close(): void {}
  }
  const holder = globalThis as { Notification?: unknown };
  const original = holder.Notification;
  holder.Notification = FakeNotification;
  try {
    await runNotificationTest({ t: (key) => dict[key] ?? key, report: (feedback) => reports.push(feedback) });
  } finally {
    if (original === undefined) delete holder.Notification;
    else holder.Notification = original;
  }
  return { shown, reports };
}

afterEach(() => {
  resetPetLang();
});

describe('runNotificationTest', () => {
  test('中文字典 → 测试通知用原有中文标题与正文', async () => {
    const { shown, reports } = await runWith(zh, 'granted');
    assert.deepEqual(shown, [{ title: '测试通知', body: '【dsh-pet】系统通知已就绪。' }]);
    assert.deepEqual(reports[reports.length - 1], { kind: 'ok', text: zh.notifyTestOk });
  });

  test('英文字典 → 测试通知是英文', async () => {
    const { shown, reports } = await runWith(en, 'granted');
    assert.deepEqual(shown, [{ title: 'Test notification', body: '[dsh-pet] System notifications are ready.' }]);
    assert.deepEqual(reports[reports.length - 1], { kind: 'ok', text: en.notifyTestOk });
  });

  test('询问弹窗被关掉 → 理由按「标签: 值」拼上细节，再接引导', async () => {
    setPetLang('en');
    const { shown, reports } = await runWith(en, 'default');
    assert.equal(shown.length, 0, '没拿到权限就不该弹通知');
    assert.deepEqual(reports[reports.length - 1], {
      kind: 'err',
      text: 'Failed to request permission: Permission not granted (default) ' + en.notifyGuide,
    });
  });

  test('询问时选了阻止 → 固定理由加引导', async () => {
    const { reports } = await runWith(en, 'denied');
    assert.deepEqual(reports[reports.length - 1], { kind: 'err', text: en.notifyDenyRejected + ' ' + en.notifyGuide });
  });
});
