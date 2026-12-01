/**
 * 插件主动展示给用户的文案（斜杠命令说明与回执、待办提醒、Electron 下载进度）的中文原文；键集是 notice 字典的真源。
 */
export const zh = {
  'pet.description': '选择桌宠（/chat 对话的目标；支持选择框或手输 id/名字）',
  'pet.hint': '[宠物 id 或名字]（留空查看当前）',
  'pet.current': '当前桌宠：{name}',
  'pet.none': '（无可交互桌宠）',
  'pet.selected': '已选择桌宠：{name}',
  'pet.ambiguous': '「{arg}」有 {count} 只桌宠（id：{ids}），请用 id 指定',
  'pet.idSeparator': '、',
  'pet.notFound': '找不到桌宠「{arg}」（id 或名字都行；/pet 回车可打开选择框）',
  'chat.description': '与桌宠对话：留空 = 碎碎念一句；输入消息 = 正常对话',
  'chat.hint': '[消息]（留空 = 碎碎念）',
  'chat.noPet': '没有可交互的桌宠',
  'chat.whispered': '已让桌宠碎碎念一句',
  'chat.sent': '已发送，桌宠马上回应',
  'balance.description': '手动触发桌宠余额显示（立即弹出余额气泡）',
  'balance.triggered': '已触发桌宠余额显示',
  'todo.dueNow': '「{label}」到点啦，记得处理',
  'todo.overdue': '「{label}」已经逾期{span}啦，记得处理',
  'todo.upcoming': '「{label}」还有{span}就到点啦',
  // 时长单位分单复数：中文两档同形，英文按数量取。
  'todo.minute': '{n}分钟',
  'todo.minutes': '{n}分钟',
  'todo.hour': '{n}小时',
  'todo.hours': '{n}小时',
  'todo.day': '{n}天',
  'todo.days': '{n}天',
  'electron.cacheInvalid': 'Electron 缓存无效，准备重新下载',
  'electron.downloading': '正在下载 Electron {version}',
  'electron.progress': 'Electron 下载 {percent}% · {done}/{total}MB',
  'electron.extracting': '下载完成（{seconds}s），正在解压',
  'electron.ready': 'Electron 就绪（{seconds}s），正在启动桌宠',
  'electron.failed': 'Electron 下载失败：{reason}',
};

export type Key = keyof typeof zh;
