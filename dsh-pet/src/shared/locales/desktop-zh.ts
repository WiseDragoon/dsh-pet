/**
 * 桌面 Helper 渲染端自有的中文文案（窗口标题、配置报错红条）；键集是 en 的真源。
 * 托盘在主进程、读不到 shared-core，它那几处文案在主进程的托盘模块里另留一份中英对照。
 */
export const desktopZh = {
  'window.title': 'dsh-pet 桌宠（桌面模式）',
  'error.config': 'dsh-pet 配置错误：{message}',
  'error.load': '配置加载失败：{message}',
  'error.petIndex': 'petIndex={index} 超出桌面宠物列表（共 {count} 只），本窗口不创建宠物',
  'error.animations': '宠物缺少 animations 段：{id}',
};

/** 桌面 Helper 文案的键。 */
export type DesktopKey = keyof typeof desktopZh;
