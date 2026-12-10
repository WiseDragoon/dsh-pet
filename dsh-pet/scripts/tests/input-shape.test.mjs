/**
 * Linux 输入区（x11-shape + 它在 main/windows.js 里的接线）的单测——不碰真 X 服务器。
 *
 * 背景：Wayland 会话里取不到真实光标，整窗穿透翻转无从判断，Linux 改为把窗口的 X11 输入区直接设成
 * 「该收鼠标的矩形」。这段是手写的 X11 线协议，加上一个只能在真机上观察到的坑：Chromium 每次移动窗口都会把
 * 输入区重置成「未设形状」，所以设完还要订阅 ShapeNotify，被重置就设回去。这里钉住三件事：
 *   ① 请求的字节布局（长度字段按 4 字节计，错一格服务器就把请求当垃圾）；
 *   ② 用替身 X 服务器钉住订阅 / 设回 / 不自激 / 被拒的行为；
 *   ③ windows.js 的决策：输入区接管后不再调用 Electron 的 setIgnoreMouseEvents（它写的是同一块输入区，
 *      会把设好的区域抹掉），设置失败则退回老通道。
 *
 * 跑法：node --test scripts/tests/input-shape.test.mjs（npm run test:scripts / test:ui 都会带上）
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { EventEmitter } = require('node:events');
const {
  queryExtensionRequest,
  shapeRectanglesRequest,
  shapeSelectInputRequest,
  getInputFocusRequest,
  createInputShape,
} = require('../../runtime/electron-helper/x11-shape.js');
const { createWindows } = require('../../runtime/electron-helper/main/windows.js');

test('x11-shape：QueryExtension 请求按 4 字节补齐，长度字段以 4 字节计', () => {
  const req = queryExtensionRequest('SHAPE');
  assert.equal(req.length, 16); // 8 字节头 + 5 字节名字 + 3 字节补齐
  assert.equal(req[0], 98);
  assert.equal(req.readUInt16LE(2), 4);
  assert.equal(req.readUInt16LE(4), 5);
  assert.equal(req.toString('latin1', 8, 13), 'SHAPE');
});

test('x11-shape：ShapeRectangles 把窗口的 Input 形状设成给定矩形', () => {
  const req = shapeRectanglesRequest(130, 0xe00004, [
    { x: 200, y: 50, width: 240, height: 285 },
    { x: 10, y: 10, width: 150, height: 200 },
  ]);
  assert.equal(req.length, 32); // 16 字节头 + 两个 8 字节矩形
  assert.deepEqual([req[0], req[1]], [130, 1]); // 扩展主 opcode，ShapeRectangles
  assert.equal(req.readUInt16LE(2), 8);
  assert.deepEqual([req[4], req[5], req[6]], [0, 2, 0]); // 操作 Set，目标 Input，不保证排序
  assert.equal(req.readUInt32LE(8), 0xe00004);
  assert.deepEqual([req.readInt16LE(12), req.readInt16LE(14)], [0, 0]); // 无偏移
  assert.deepEqual(
    [req.readInt16LE(16), req.readInt16LE(18), req.readUInt16LE(20), req.readUInt16LE(22)],
    [200, 50, 240, 285],
  );
  assert.deepEqual(
    [req.readInt16LE(24), req.readInt16LE(26), req.readUInt16LE(28), req.readUInt16LE(30)],
    [10, 10, 150, 200],
  );
});

test('x11-shape：没有任何区域时占位 1×1（与 Electron 的穿透一致），不发空列表', () => {
  const req = shapeRectanglesRequest(130, 0xe00004, []);
  assert.equal(req.length, 24);
  assert.deepEqual([req.readUInt16LE(20), req.readUInt16LE(22)], [1, 1]);
});

test('x11-shape：GetInputFocus 作同步屏障，4 字节', () => {
  assert.deepEqual([...getInputFocusRequest()], [43, 0, 1, 0]);
});

test('x11-shape：ShapeSelectInput 订阅窗口的形状变化事件（输入区被重置时据此设回）', () => {
  const req = shapeSelectInputRequest(130, 0xe00004);
  assert.equal(req.length, 12);
  assert.deepEqual([req[0], req[1]], [130, 6]); // 扩展主 opcode，ShapeSelectInput
  assert.equal(req.readUInt16LE(2), 3);
  assert.equal(req.readUInt32LE(4), 0xe00004);
  assert.equal(req[8], 1); // enable
});

/**
 * 替身 X 服务器：只懂 x11-shape 会发的几种请求，并按需回应。
 * 回应与真服务器一致：QueryExtension → 应答（SHAPE 的主 opcode 130、事件码 90）；GetInputFocus → 应答；其余无应答。
 */
function fakeXServer({ refuse = false } = {}) {
  const socket = new EventEmitter();
  const sent = [];
  socket.destroy = () => {};
  socket.write = (request) => {
    sent.push(Buffer.from(request));
    setImmediate(() => {
      const packet = Buffer.alloc(32);
      if (request[0] === 98) {
        packet[0] = 1;
        packet[8] = 1; // present
        packet[9] = 130; // major opcode
        packet[10] = 90; // first event
        socket.emit('data', packet);
      } else if (request[0] === 43) {
        if (refuse) socket.emit('data', Buffer.alloc(32)); // 先到一个错误包（首字节 0），再到屏障应答
        packet[0] = 1;
        socket.emit('data', packet);
      }
    });
  };
  /** 发出过的请求按「扩展 opcode/次级 opcode」或核心 opcode 归类，便于断言 */
  const kinds = () => sent.map((r) => (r[0] === 130 ? `shape:${r[1]}` : `core:${r[0]}`));
  /** 合成 ShapeNotify：kind 2 = Input；shaped 0 = 输入区被重置成未设形状 */
  const shapeNotify = (window, shaped) => {
    const packet = Buffer.alloc(32);
    packet[0] = 90;
    packet[1] = 2;
    packet.writeUInt32LE(window, 4);
    packet[20] = shaped;
    socket.emit('data', packet);
  };
  return { socket, sent, kinds, shapeNotify };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));
const body = [{ x: 582, y: 157, width: 174, height: 207 }];

test('x11-shape：apply 先订阅形状事件，再设输入区，最后用屏障确认', async () => {
  const x = fakeXServer();
  const shape = createInputShape({ handshake: async () => ({ socket: x.socket }) });
  await shape.apply(0xe00004, body);
  assert.deepEqual(x.kinds(), ['core:98', 'shape:6', 'shape:1', 'core:43']);
  assert.equal(x.sent[2].readUInt16LE(16), 582);
  shape.close();
});

test('x11-shape：Chromium 把输入区重置（移动窗口时），自动设回最后一次要的区域', async () => {
  const x = fakeXServer();
  const shape = createInputShape({ handshake: async () => ({ socket: x.socket }) });
  await shape.apply(0xe00004, body);
  const before = x.sent.length;
  x.shapeNotify(0xe00004, 0); // 被重置
  await settle();
  assert.deepEqual(x.kinds().slice(before), ['shape:1', 'core:43'], '必须只重发区域，不重复订阅');
  assert.equal(x.sent[before].readUInt16LE(16), 582, '设回去的必须是原来那块区域');
  shape.close();
});

test('x11-shape：自己设下去的形状（有形状）不会触发设回，不会自激', async () => {
  const x = fakeXServer();
  const shape = createInputShape({ handshake: async () => ({ socket: x.socket }) });
  await shape.apply(0xe00004, body);
  const before = x.sent.length;
  x.shapeNotify(0xe00004, 1);
  await settle();
  assert.equal(x.sent.length, before);
  shape.close();
});

test('x11-shape：新的区域取代旧的——重置后设回的是最后一次要的', async () => {
  const x = fakeXServer();
  const shape = createInputShape({ handshake: async () => ({ socket: x.socket }) });
  await shape.apply(0xe00004, body);
  await shape.apply(0xe00004, [{ x: 0, y: 0, width: 924, height: 822 }]);
  const before = x.sent.length;
  x.shapeNotify(0xe00004, 0);
  await settle();
  assert.equal(x.sent[before].readUInt16LE(20), 924);
  shape.close();
});

test('x11-shape：设回失败也不忘记区域——下一次重置还会再试，而不是永远停在整窗输入', async () => {
  const x = fakeXServer();
  const shape = createInputShape({ handshake: async () => ({ socket: x.socket }) });
  await shape.apply(0xe00004, body);
  x.socket.write = () => {
    throw new Error('socket gone'); // 设回时连接已断
  };
  x.shapeNotify(0xe00004, 0);
  await settle();
  const retried = [];
  x.socket.write = (request) => retried.push(request[0] === 130 ? `shape:${request[1]}` : `core:${request[0]}`);
  x.shapeNotify(0xe00004, 0);
  await settle();
  assert.equal(retried[0], 'shape:1', '第二次重置时仍要设回原来的区域');
  shape.close();
});

test('x11-shape：close 之后不再设回', async () => {
  const x = fakeXServer();
  const shape = createInputShape({ handshake: async () => ({ socket: x.socket }) });
  await shape.apply(0xe00004, body);
  shape.close();
  const before = x.sent.length;
  x.shapeNotify(0xe00004, 0);
  await settle();
  assert.equal(x.sent.length, before);
});

test('x11-shape：X 服务器拒绝（错误包先于屏障应答到达）→ apply 失败，调用方据此退回老通道', async () => {
  const x = fakeXServer({ refuse: true });
  const shape = createInputShape({ handshake: async () => ({ socket: x.socket }) });
  await assert.rejects(shape.apply(0xe00004, body), /refused/);
  shape.close();
});

/** 真机实测的窗口：924×822，本体被工作区钳到右上角（左 438 / 上 100 / 右 24）；X 读回的输入区是 [582,157,174,207] */
const REAL_WINDOW = { x: 4196, y: 0, width: 924, height: 822 };
const REAL_MARGINS = { l: 438, t: 100, r: 24 };
const REAL_BODY = [{ x: 582, y: 157, width: 174, height: 207 }];

function windowsSetup({ apply = () => Promise.resolve(), withShape = true } = {}) {
  const applied = [];
  const electronIgnores = [];
  let closed = 0;
  const inputShape = withShape
    ? {
        apply: (xid, rects) => {
          applied.push({ xid, rects });
          return apply(xid, rects);
        },
        close: () => closed++,
      }
    : null;
  const manager = createWindows({ dpi: { deviceScale: () => 1 }, inputShape });
  const win = {
    id: 7,
    isDestroyed: () => false,
    getContentBounds: () => REAL_WINDOW,
    getNativeWindowHandle: () => {
      const handle = Buffer.alloc(8);
      handle.writeUInt32LE(0xe00004, 0);
      return handle;
    },
    setIgnoreMouseEvents: (...args) => electronIgnores.push(args),
  };
  manager.state.windows.set('main', win);
  manager.state.winMargins.set(win.id, REAL_MARGINS);
  return { manager, win, applied, electronIgnores, closedCount: () => closed };
}

test('windows：输入区接管后，翻转穿透只设输入区（宠物身体），绝不调用 Electron 的 setIgnoreMouseEvents', () => {
  const { manager, win, applied, electronIgnores } = windowsSetup();
  manager.setWindowIgnore(win, true);
  manager.setWindowIgnore(win, false);
  assert.equal(electronIgnores.length, 0, 'Electron 写的是同一块输入区，调了就把设好的区域抹掉');
  assert.equal(applied.length, 1, '区域没变就不重复发请求');
  assert.equal(applied[0].xid, 0xe00004);
  assert.deepEqual(applied[0].rects, REAL_BODY, '与真机读回的输入区一致');
  assert.equal(manager.state.windowIgnore.get(win.id), false, '镜像状态照常更新（冒烟自检读它）');
});

test('windows：菜单开着 → 控件矩形 + 身体；拖拽 → 整窗；松手 → 回到身体', () => {
  const { manager, win, applied } = windowsSetup();
  manager.syncInputShape(win);
  manager.state.inputBusy.set(win.id, true);
  manager.state.inputRegions.set(win.id, { dragging: false, rects: [{ x: 10, y: 10, width: 150, height: 200 }] });
  manager.syncInputShape(win);
  manager.state.inputRegions.set(win.id, { dragging: true, rects: [] });
  manager.syncInputShape(win);
  manager.state.inputBusy.set(win.id, false);
  manager.syncInputShape(win);
  assert.deepEqual(
    applied.map((a) => a.rects),
    [
      REAL_BODY,
      [...REAL_BODY, { x: 10, y: 10, width: 150, height: 200 }],
      [{ x: 0, y: 0, width: 924, height: 822 }],
      REAL_BODY,
    ],
  );
});

test('windows：窗口尺寸还没落定（首帧上报前）不设区域', () => {
  const { manager, win, applied } = windowsSetup();
  win.getContentBounds = () => ({ x: 0, y: 0, width: 1, height: 1 });
  manager.syncInputShape(win);
  assert.equal(applied.length, 0);
});

test('windows：X 拒绝或连不上 → 关掉设置器、把窗口交还 Electron 的整窗穿透，此后翻转走老通道', async () => {
  const { manager, win, electronIgnores, closedCount } = windowsSetup({
    apply: () => Promise.reject(new Error('no X')),
  });
  const originalError = console.error;
  console.error = () => {};
  try {
    manager.setWindowIgnore(win, true);
    await new Promise((resolve) => setImmediate(resolve));
  } finally {
    console.error = originalError;
  }
  assert.equal(closedCount(), 1, '不再把输入区设回去，否则和 Electron 打架');
  assert.deepEqual(electronIgnores, [[true, { forward: true }]], '按镜像状态交还整窗穿透');
  manager.setWindowIgnore(win, false);
  assert.deepEqual(electronIgnores.at(-1), [false, { forward: true }]);
});

test('windows：读不出窗口的原生句柄 → 不抛错，关掉设置器并退回 Electron 的整窗穿透', () => {
  const { manager, win, applied, electronIgnores, closedCount } = windowsSetup();
  win.getNativeWindowHandle = () => undefined;
  const originalError = console.error;
  console.error = () => {};
  try {
    manager.setWindowIgnore(win, true);
  } finally {
    console.error = originalError;
  }
  assert.equal(applied.length, 0);
  assert.equal(closedCount(), 1);
  assert.deepEqual(electronIgnores, [[true, { forward: true }]]);
  win.getNativeWindowHandle = () => Buffer.alloc(2);
  manager.setWindowIgnore(win, false);
  assert.deepEqual(electronIgnores.at(-1), [false, { forward: true }], '此后翻转一直走老通道');
});

test('windows：没有设置器（非 Linux）→ 老通道原样：翻转直接走 Electron', () => {
  const { manager, win, electronIgnores } = windowsSetup({ withShape: false });
  manager.setWindowIgnore(win, true);
  manager.setWindowIgnore(win, false);
  assert.deepEqual(electronIgnores, [
    [true, { forward: true }],
    [false, { forward: true }],
  ]);
});
