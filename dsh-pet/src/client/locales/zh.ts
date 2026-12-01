/**
 * 宠物自有网页界面的中文文案（吃白饭玩法、截屏与通知权限提示）；键集是全集的真源。
 */

export const zh = {
  // 吃白饭：右键「更多」里的菜单项名，也是宿主回传点击时用的键。
  'baifan.menu': '吃白饭',
  // 吃白饭：页面底部的提示条。
  'baifan.toast.start': '吃白饭 —— 开饭了',
  'baifan.toast.restart': '重新开始',
  'baifan.toast.lockLost': '锁丢了，表演结束',
  'baifan.toast.takenOver': '用户接管，已收场',
  'baifan.toast.waitLock': '上一场还没收干净，等它过期…',
  // 吃白饭：开演失败时提示条里显示的原因。
  'baifan.error.notDisplayed': '这只宠物没显示在网页里（display={display}）',
  'baifan.error.lockFailed': '取锁失败：{reason}',
  'baifan.error.lockBusy': '宠物被别人占着，等会儿再试',
  'baifan.error.playFailed': '点播失败：{reason}',
  'baifan.error.petMissing': '这一页找不到这只宠物',
  // 对话弹窗：截屏快捷键失败时写进弹窗的原因。
  'chat.captureFailed': '截屏失败：{reason}',
  // 通知权限：询问弹窗被直接关掉、浏览器仍是 default 时的说明。
  'notify.permissionNotGranted': '权限未授予（{state}）',
};

/** 文案键；zh 的键集即全集。 */
export type Key = keyof typeof zh;

/** 吃白饭的台词池：每个节拍一组，开口时从组里随机挑一句。 */
export const zhLines = {
  'baifan.start': ['开饭了——', '白饭时间到！', '饿了饿了饿了'],
  'baifan.down': ['等我下去……', '下面有饭香', '让一让，我下去了'],
  'baifan.expect': ['饭呢？饭呢？', '快点快点', '……还没好吗'],
  'baifan.drop': ['掉下来了！', '接住！', '来了来了'],
  'baifan.bowl': ['碗饭最香', '这个碗我要了', '再来一碗'],
  'baifan.ball': ['饭团饭团', '一口一个', '捏得刚好'],
  'baifan.full': ['嗝——还能吃！', '这点不够塞牙缝', '再来十份'],
} satisfies Record<string, readonly string[]>;

/** 台词池键；zh 的键集即全集。 */
export type LineKey = keyof typeof zhLines;
