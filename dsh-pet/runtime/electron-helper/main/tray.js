'use strict';
/**
 * 系统托盘：桌面模式的显示开关、「开机自启」与「退出」入口。
 *
 * 托盘是桌面模式唯一不进浏览器的入口——某只宠物改成 web/none 后窗口与右键菜单一起消失，
 * 只有托盘还能把它切回来。菜单是静态的：切换 display 后宿主会重启本进程，新进程按新配置重建；
 * 界面语言变了则由装配根调 refresh 按新语言重建（宠物名是用户数据，不翻译）。
 * @module dsh-pet/runtime/electron-helper/main/tray
 */

const path = require('node:path');

/**
 * 托盘自己的几处文案，中英对照。
 * 主进程加载不了 shared-core（那是渲染端的经典脚本），共享字典够不着，只好在这里留一份。
 */
const TRAY_TEXT = {
  zh: { autostart: '开机自启', quit: '退出', tooltip: 'dsh-pet 桌面宠物' },
  en: { autostart: 'Launch at login', quit: 'Quit', tooltip: 'dsh-pet desktop pet' },
};

/**
 * 造托盘能力。
 *
 * @param deps.app - Electron app（退出）。
 * @param deps.Tray - Electron Tray 构造器。
 * @param deps.Menu - Electron Menu（模板 → 菜单）。
 * @param deps.nativeImage - Electron nativeImage（图标）。
 * @param deps.hostRequest - 与宿主通信（读配置、改 display、请求退出）。
 * @param deps.callbackUrl - bridge 回调地址（建托盘前要等它就绪）。
 * @param deps.isBridge - 是否由宿主以 bridge 模式拉起。
 * @param deps.appMode - 是否同进程应用模式。
 * @param deps.petRoute - 宠物路由前缀。
 * @param deps.platform - 托盘平台差异（tray-platform.js 的判定结果）。
 * @param deps.helperDir - runtime/electron-helper 的绝对目录（图标在包的 assets/ 下）。
 * @param deps.lang - 可选：当前界面语言的取值函数（'zh' | 'en'），每次建菜单时现读；缺省按中文。
 */
function createTray({
  app,
  Tray,
  Menu,
  nativeImage,
  hostRequest,
  callbackUrl,
  isBridge,
  appMode,
  petRoute,
  platform,
  helperDir,
  lang,
}) {
  const isDesktopDisplay = (display) => display === 'desktop' || display === 'both';

  /** 当前语言的托盘文案；取值函数缺失或给出别的值时按中文（与引入多语言之前一致）。 */
  const text = () => TRAY_TEXT[typeof lang === 'function' && lang() === 'en' ? 'en' : 'zh'];

  /** 翻转「桌面位」：both↔web、desktop↔none——浏览器位保持不动，因此不制造新的单向门 */
  const toggleDisplay = (display) =>
    display === 'both' ? 'web' : display === 'web' ? 'both' : display === 'desktop' ? 'none' : 'desktop';

  let tray = null;

  /** 写回某只宠物的 display：宿主写完配置会重启本进程，响应可能永远不回（同 sprite.js 的 setPetDisplay） */
  function traySetPetDisplay(id, display) {
    hostRequest('POST', petRoute + '/pet-display', JSON.stringify({ id, display })).catch((e) => {
      console.error('[dsh-pet-desktop-helper] tray pet-display failed:', String(e && e.message ? e.message : e));
    });
  }

  /** 托盘图标：包内 logo 缩到 16×16（macOS 要模板图，否则深色菜单栏下看不见） */
  function trayIcon() {
    const file = path.join(helperDir, '..', '..', 'assets', 'logo.png');
    let img = nativeImage.createFromPath(file);
    if (img.isEmpty()) {
      // 读不到图标 = 托盘不可见但菜单逻辑照跑，最难查的一种坏法：必须留下能定位的日志
      console.error('[dsh-pet-desktop-helper] tray icon missing or unreadable: ' + file);
      return img;
    }
    img = img.resize({ width: 16, height: 16 });
    if (platform.templateImage) img.setTemplateImage(true);
    return img;
  }

  /**
   * 托盘「退出」是否该出现。
   *
   * 独立应用与手动 start-desktop 流可以自己 app.quit()；isBridge 下本进程由宿主拉起，
   * 自己退会被当成崩溃按退避重启，必须先问宿主（GET /quit 的 canQuit）。
   * @returns 可以自己退出时为 true；探测失败按不支持处理，菜单项因此不出现。
   */
  async function canQuitSelf() {
    if (appMode || !isBridge) return true;
    try {
      return JSON.parse((await hostRequest('GET', petRoute + '/quit')).body || '{}').canQuit === true;
    } catch (e) {
      console.error('[dsh-pet-desktop-helper] quit capability probe failed:', String(e && e.message ? e.message : e));
      return false;
    }
  }

  /**
   * 退出整个桌宠：托盘「退出」与「窗口被全部关掉」共用这一条。
   *
   * isBridge 下本进程由宿主拉起，自己 app.quit() 会被当成崩溃按退避重启（#178：点了只是闪一下）。
   * 宿主有退出能力（独立模式）就交给它停机，它会先停本进程再连自己一起退，所以这条请求不用等结果；
   * 没有（DSH 内）就只能自己退，是否拉起由宿主决定。
   * @param hostCanQuit - 宿主是否有退出能力（{@link canQuitSelf} 的结论；托盘菜单构建时已经问过）。
   */
  function quitWith(hostCanQuit) {
    if (appMode || !isBridge || !hostCanQuit) {
      app.quit();
      return;
    }
    hostRequest('POST', petRoute + '/quit').catch((e) => {
      console.error('[dsh-pet-desktop-helper] quit failed:', String(e && e.message ? e.message : e));
    });
  }

  /** 读系统里的登录项状态：系统是唯一真源，不另存配置文件。 */
  function isAutostartOn() {
    try {
      return app.getLoginItemSettings().openAtLogin === true;
    } catch (e) {
      console.error('[dsh-pet-desktop-helper] read login item failed:', String(e && e.message ? e.message : e));
      return false;
    }
  }

  /**
   * 翻转登录项后重建菜单。
   *
   * 成败都以系统回读为准：写失败时菜单显示原值，不假装已经打开。
   */
  async function toggleAutostart() {
    try {
      app.setLoginItemSettings({ openAtLogin: !isAutostartOn() });
    } catch (e) {
      console.error('[dsh-pet-desktop-helper] set login item failed:', String(e && e.message ? e.message : e));
    }
    await refreshTray();
  }

  /**
   * 按当前配置拼托盘菜单；返回 null 表示此时不该有托盘（开关关掉 / 配置里没有宠物）。
   *
   * 独立成函数是为了应用模式的重建：那边改 display 只重建窗口、不重启进程，
   * 勾选状态得靠这里重读一次刷新，否则菜单和配置对不上。
   */
  async function buildMenu() {
    const resp = await hostRequest('GET', petRoute + '/config');
    const merged = JSON.parse(resp.body || '{}');
    // 托盘开关（main 条目的 trayEnabled）：只有显式 false 才不建，缺失或写坏时保持建，
    // 免得一份老配置或一个错值让托盘无声消失。与下面的 pets 取自同一份成品配置。
    if (merged && merged.main && merged.main.trayEnabled === false) return null;
    // 成品聚合的形状是 { <条目>: <整份配置文档> }：顶层键不是宠物，宠物在各条目的 pets 数组里
    // （与渲染端同一契约）。托盘只要 id/name/display，所以不吹条目级字段。
    const pets = Object.values(merged)
      .flatMap((conf) => (conf && Array.isArray(conf.pets) ? conf.pets : []))
      .map((pet) => ({
        id: String((pet && pet.id) || ''),
        name: String((pet && pet.name) || '').trim(), // host 已保证 name 缺失时回落 id
        display: String((pet && pet.display) || ''),
      }))
      .filter((pet) => pet.id);
    if (!pets.length) return null; // 配置里没有任何宠物：没有可切换的对象，不建托盘
    const canQuit = await canQuitSelf();
    // 只给独立应用：bridge 下 helper 由宿主拉起，自己起来会被存活检查判死；
    // Linux 上 Electron 没有登录项实现，不自己写 .desktop。
    const canAutostart = appMode && !isBridge && (process.platform === 'win32' || process.platform === 'darwin');
    const quitApp = () => quitWith(canQuit);
    // 宠物勾选是「每只宠物显示在哪」，自启与退出是应用级动作：靠一条分隔线把两类分开，
    // 免得「开机自启」看起来像某只宠物的属性。
    const labels = text();
    const appItems = [
      ...(canAutostart
        ? [
            {
              label: labels.autostart,
              type: 'checkbox',
              checked: isAutostartOn(),
              click: () => void toggleAutostart(),
            },
          ]
        : []),
      ...(canQuit ? [{ label: labels.quit, click: quitApp }] : []),
    ];
    return Menu.buildFromTemplate([
      ...pets.map((pet) => ({
        label: pet.name || pet.id,
        type: 'checkbox',
        checked: isDesktopDisplay(pet.display),
        click: () => traySetPetDisplay(pet.id, toggleDisplay(pet.display)),
      })),
      ...(appItems.length ? [{ type: 'separator' }, ...appItems] : []),
    ]);
  }

  /**
   * 建托盘：列出配置里全部宠物（含 display 为 web/none 的——它们当前勾是空的，点一下就能送回来，
   * 这是托盘相对宠物右键菜单的增量）。勾 = 当前 display 含 desktop/both。
   */
  async function startTray() {
    try {
      // 请求行要携带回调 URL，而端口在 startBridgeCallback 的 listen 回调里才有值（最多等 2s）
      for (let i = 0; isBridge && !callbackUrl() && i < 100; i += 1) {
        await new Promise((r) => setTimeout(r, 20));
      }
      const menu = await buildMenu();
      if (menu === null) return;
      tray = new Tray(trayIcon());
      tray.setToolTip(text().tooltip);
      tray.setContextMenu(menu);
      // Windows 上 setContextMenu 只接管右键，左键默认什么都不做（macOS 相反：左键即弹菜单）
      if (platform.leftClickPopsMenu) tray.on('click', () => tray.popUpContextMenu());
    } catch (e) {
      console.error('[dsh-pet-desktop-helper] tray init failed:', String(e && e.message ? e.message : e));
    }
  }

  /** 重读配置并按当前语言刷新菜单与提示；没建托盘时什么都不做（应用模式重建窗口、语言切换后调用）。 */
  async function refreshTray() {
    if (!tray) return;
    try {
      const menu = await buildMenu();
      // 等配置的这会儿托盘可能已被销毁（退出流程）：别往销毁的对象上写
      if (menu === null || !tray) return;
      tray.setContextMenu(menu);
      tray.setToolTip(text().tooltip);
    } catch (e) {
      console.error('[dsh-pet-desktop-helper] tray refresh failed:', String(e && e.message ? e.message : e));
    }
  }

  return {
    start: startTray,
    refresh: refreshTray,
    exists: () => tray !== null,
    /** 窗口被全部关掉时用：托盘不在场，现问宿主能不能退。 */
    quit: async () => quitWith(await canQuitSelf()),
    destroy() {
      if (!tray) return;
      try {
        tray.destroy();
      } catch (e) {
        console.error('[dsh-pet-desktop-helper] tray destroy failed:', String(e && e.message ? e.message : e));
      }
      tray = null;
    },
  };
}

module.exports = { createTray };
