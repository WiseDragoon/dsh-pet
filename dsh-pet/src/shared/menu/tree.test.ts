/**
 * 菜单放行判定与第三方菜单层级的单元测试。
 *
 * 这两份判据被浏览器与桌面两端共用（桌面经 shared-core 拿到同一份），所以钉在这里，
 * 免得一端改了另一端跟着漂移。
 * 跑法：node --experimental-strip-types --test src/shared/menu/tree.test.ts
 */
import { afterEach, test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { resetPetLang, setPetLang } from '../lang.ts';
import type { Animations } from '../types.ts';
import {
  buildMenuTree,
  buildMoreBranch,
  displayMenuBranch,
  isSleepAllowedAction,
  openShortcutHint,
  openSiteLabel,
  readMenuItems,
  sleepMenuLeaf,
} from './tree.ts';
import type { MenuBranch, MenuLeaf } from './types.ts';

describe('isSleepAllowedAction —— 睡着时仍然放行的动作', () => {
  test('睡觉 / 起来 / 维护类 / 第三方菜单项放行', () => {
    for (const action of ['sleep', 'wake', 'home', 'set-display', 'reload', 'third-party']) {
      assert.equal(isSleepAllowedAction(action), true, action + ' 应放行');
    }
  });

  test('打扰类一律不放行（对话 / 碎碎念 / 余额 / 待办 / 动作点播）', () => {
    for (const action of ['chat', 'whisper', 'show-balance', 'todo']) {
      assert.equal(isSleepAllowedAction(action), false, action + ' 应被拒');
    }
    // 点播动画的叶子只有 anim、没有 action
    assert.equal(isSleepAllowedAction(undefined), false);
  });
});

describe('buildMoreBranch —— 「更多」：label 唯一平铺，重名收进 owner 子菜单', () => {
  test('没有第三方项 → null（菜单里不出现空的「更多」）', () => {
    assert.equal(buildMoreBranch([]), null);
  });

  test('label 全局唯一 → 直接平铺在「更多」下，顺序 = 注册顺序', () => {
    const items = [
      { owner: '状态桥', label: '今日积分' },
      { owner: '小游戏', label: '弹弓' },
    ];
    assert.deepEqual(buildMoreBranch(items), {
      id: 'more',
      label: '更多',
      children: [
        { label: '今日积分', action: 'third-party', owner: '状态桥' },
        { label: '弹弓', action: 'third-party', owner: '小游戏' },
      ],
    });
  });

  test('label 重名 → 每个 owner 在「更多」下各占一个子菜单，子项仍是原 label', () => {
    const items = [
      { owner: '插件A', label: '签到' },
      { owner: '插件B', label: '签到' },
    ];
    assert.deepEqual(buildMoreBranch(items), {
      id: 'more',
      label: '更多',
      children: [
        { label: '插件A', children: [{ label: '签到', action: 'third-party', owner: '插件A' }] },
        { label: '插件B', children: [{ label: '签到', action: 'third-party', owner: '插件B' }] },
      ],
    });
  });

  test('同一 owner 的多个重名项收进同一个子菜单，组内保持注册顺序', () => {
    const items = [
      { owner: '插件A', label: '签到' },
      { owner: '插件B', label: '签到' },
      { owner: '插件A', label: '查积分' },
      { owner: '插件B', label: '查积分' },
    ];
    assert.deepEqual(buildMoreBranch(items), {
      id: 'more',
      label: '更多',
      children: [
        {
          label: '插件A',
          children: [
            { label: '签到', action: 'third-party', owner: '插件A' },
            { label: '查积分', action: 'third-party', owner: '插件A' },
          ],
        },
        {
          label: '插件B',
          children: [
            { label: '签到', action: 'third-party', owner: '插件B' },
            { label: '查积分', action: 'third-party', owner: '插件B' },
          ],
        },
      ],
    });
  });

  test('唯一项与重名项混合：唯一项平铺，重名项才进 owner 子菜单', () => {
    const items = [
      { owner: '插件A', label: '签到' },
      { owner: '小游戏', label: '弹弓' },
      { owner: '插件B', label: '签到' },
    ];
    assert.deepEqual(buildMoreBranch(items), {
      id: 'more',
      label: '更多',
      children: [
        { label: '插件A', children: [{ label: '签到', action: 'third-party', owner: '插件A' }] },
        { label: '弹弓', action: 'third-party', owner: '小游戏' },
        { label: '插件B', children: [{ label: '签到', action: 'third-party', owner: '插件B' }] },
      ],
    });
  });

  test('重名判定用端过滤之后的结果：本端只有一条时不该被另一端拖进子菜单', () => {
    const data = {
      items: [
        { owner: '插件A', label: '签到', target: 'web' },
        { owner: '插件B', label: '签到', target: 'desktop' },
      ],
    };
    assert.deepEqual(buildMoreBranch(readMenuItems(data, 'desktop')), {
      id: 'more',
      label: '更多',
      children: [{ label: '签到', action: 'third-party', owner: '插件B' }],
    });
    assert.deepEqual(buildMoreBranch(readMenuItems(data, 'web')), {
      id: 'more',
      label: '更多',
      children: [{ label: '签到', action: 'third-party', owner: '插件A' }],
    });
  });
});

/** 一份精简的动画配置：每个池放一两个内置动画，外加一个用户自加的分类与事件。 */
const ANIMATIONS: Animations = {
  idle: ['idle-breathing'],
  turn: ['look-around'],
  drag: ['dangling-while-dragged'],
  clicks: ['click-happy-hop'],
  moves: { default: {}, actions: [{ name: 'crab-walk' }] },
  categories: [
    { id: '小动作', weight: 20, actions: ['humming-along'] },
    { id: '我的分类', weight: 5, actions: ['我录的动作'] },
  ],
  events: { whisper: ['whisper-spacing-out'], custom: [['work-happy-dance']] },
};

/** 「动作」分支下的二级分组。 */
function groupsOf(tree: ReturnType<typeof buildMenuTree>): MenuBranch[] {
  const root = tree[0] as MenuBranch;
  return root.children as MenuBranch[];
}

describe('多语言 —— 菜单文案按当前语言现取', () => {
  afterEach(() => resetPetLang());

  test('中文：分组名、分类名保持原样，动画显示中文名，点播仍按 id', () => {
    const groups = groupsOf(buildMenuTree(ANIMATIONS));
    assert.deepEqual(
      groups.map((group) => group.label),
      ['待机', '转向', '拖拽', '点击回应', '移动', '小动作', '我的分类', '碎碎念', 'custom'],
    );
    assert.deepEqual(groups[0].children[0], { label: '待机呼吸休闲', anim: 'idle-breathing' });
  });

  test('英文：分组与内置动画换成英文，用户自加的分类、动画、事件名原样显示，点播仍按 id', () => {
    setPetLang('en');
    const tree = buildMenuTree(ANIMATIONS);
    assert.equal((tree[0] as MenuBranch).label, 'Actions');
    const groups = groupsOf(tree);
    assert.deepEqual(
      groups.map((group) => group.label),
      ['Idle', 'Turn', 'Drag', 'Click reactions', 'Move', 'Little moves', '我的分类', 'Whisper', 'custom'],
    );
    const idle = groups[0].children[0] as MenuLeaf;
    assert.deepEqual(idle, { label: 'Idle breathing', anim: 'idle-breathing' }, '显示英文名，点播仍是原 id');
    const mine = groups[6].children[0] as MenuLeaf;
    assert.deepEqual(mine, { label: '我录的动作', anim: '我录的动作' }, '表外动画原样显示');
  });

  test('英文：显示位置子菜单与键帽', () => {
    setPetLang('en');
    const branch = displayMenuBranch();
    assert.equal(branch.label, 'Display');
    assert.deepEqual(
      branch.children.map((leaf) => [(leaf as MenuLeaf).label, (leaf as MenuLeaf).hint]),
      [
        ['Browser only', '1'],
        ['Desktop only', '2'],
        ['Both', '3'],
        ['Neither', '4'],
      ],
    );
  });

  test('「更多」的分支名跟着语言走，第三方项名原样', () => {
    setPetLang('en');
    assert.deepEqual(buildMoreBranch([{ owner: '小游戏', label: '弹弓' }]), {
      id: 'more',
      label: 'More',
      children: [{ label: '弹弓', action: 'third-party', owner: '小游戏' }],
    });
  });

  test('睡觉入口：睡着是「起来」，醒着是「睡觉」，键帽同语言', () => {
    assert.deepEqual(sleepMenuLeaf(true), { label: '起来', action: 'wake', hint: 'Z 键' });
    assert.deepEqual(sleepMenuLeaf(false), { label: '睡觉', action: 'sleep', hint: 'Z 键' });
    setPetLang('en');
    assert.deepEqual(sleepMenuLeaf(true), { label: 'Wake up', action: 'wake', hint: 'Z' });
    assert.deepEqual(sleepMenuLeaf(false), { label: 'Sleep', action: 'sleep', hint: 'Z' });
  });

  test('桌面首项：三种去向三种文案，两种语言各一套', () => {
    assert.deepEqual(
      [openSiteLabel('desktop'), openSiteLabel('standalone'), openSiteLabel('web')],
      ['打开软件', '打开 AI 设置', '打开网站'],
    );
    assert.equal(openShortcutHint('Ctrl'), 'Ctrl+左键');
    setPetLang('en');
    assert.deepEqual(
      [openSiteLabel('desktop'), openSiteLabel('standalone'), openSiteLabel('web')],
      ['Open app', 'Open AI settings', 'Open website'],
    );
    assert.equal(openShortcutHint('Cmd'), 'Cmd+click');
  });
});
