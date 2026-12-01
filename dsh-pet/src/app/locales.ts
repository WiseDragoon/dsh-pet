/**
 * 独立应用落地页的 zh / en 文案；zh 是键集真源，en 缺键或多键在类型检查期报错。
 */

export const zh = {
  heading: 'dsh-pet 桌宠',
  meta: '版本 {version} · 端口 {port}',
  petsTitle: '宠物',
  petLine: '{name}（{display}）',
  noPets: '（未读到宠物，检查配置文件）',
  configTitle: '配置文件',
  configNote: '改完配置后从托盘退出、重新打开应用即可生效（本模式没有「重载配置」菜单）。',
  aiTitle: 'AI 设置',
  aiNote: 'AI 模型与密钥的配置页需要令牌，请{action}，会直接打开已授权的页面。',
  aiAction: '右键桌宠 →「打开 AI 设置」',
  statusTitle: '状态',
  settingsLink: '配置页（未授权时读写会返回 403）',
};

/** 文案键；zh 的键集即全集。 */
export type Key = keyof typeof zh;

export const en: Record<Key, string> = {
  heading: 'dsh-pet desktop pet',
  meta: 'Version {version} · port {port}',
  petsTitle: 'Pets',
  petLine: '{name} ({display})',
  noPets: '(No pets found — check the config file)',
  configTitle: 'Config file',
  configNote:
    'After editing the config, quit from the tray and reopen the app to apply it (this mode has no "Reload config" menu item).',
  aiTitle: 'AI settings',
  aiNote: 'The AI model and API key settings page requires a token: {action} to open the authorized page directly.',
  aiAction: 'right-click the desktop pet → "Open AI settings"',
  statusTitle: 'Status',
  settingsLink: 'Settings page (reads and writes return 403 without authorization)',
};
