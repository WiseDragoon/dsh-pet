/**
 * 右键菜单中文文案；键集是 en 的真源。
 */
export const menuZh = {
  'item.open-site': '打开软件 / 网站',
  'item.show-balance': '查看余额',
  'item.show-environment': '查询天气',
  'item.todo': '待办事项',
  'item.whisper': '碎碎念',
  'item.chat': '对话',
  'item.meme': '配图',
  'item.sleep': '睡觉 / 起来',
  'item.anim': '动作',
  'item.display': '显示位置',
  'item.reload': '重载配置',
  'item.home': '回到初始位置',
  'item.more': '更多',
  'display.web': '仅网页',
  'display.desktop': '仅桌面',
  'display.both': '两者',
  'display.none': '都不',
  'pool.idle': '待机',
  'pool.turn': '转向',
  'pool.drag': '拖拽',
  'pool.clicks': '点击回应',
  'pool.moves': '移动',
  'event.balance': '余额档位',
  'event.whisper': '碎碎念',
  'event.workStatus': '工作状态',
  'meme.chat': '纳入对话的配图',
  'meme.other': '其他',
  'sleep.sleep': '睡觉',
  'sleep.wake': '起来',
  'open.desktop': '打开软件',
  'open.standalone': '打开 AI 设置',
  'open.web': '打开网站',
  'open.shortcut': '{key}+左键',
  'hotkey.key': '{key} 键',
};

/** 菜单文案的键。 */
export type MenuKey = keyof typeof menuZh;
