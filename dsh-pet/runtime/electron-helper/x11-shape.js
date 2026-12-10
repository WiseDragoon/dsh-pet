'use strict';
/**
 * Linux 专用：设置 X11 窗口的输入区（Shape 扩展的 Input 形状）。纯 Node，无原生模块、不依赖外部命令。
 * Electron 在 X11 上的 setIgnoreMouseEvents 写的就是这块输入区（穿透 = 只剩左上角 1×1），而且没有 forward；
 * 整窗翻转又要知道光标在哪——Wayland 会话里 X 服务器的 QueryPointer 在光标位于 Wayland 原生窗口
 * 上方时停在旧坐标，翻转因此永远等不到「光标在宠物身上」。这里直接把输入区设成「该收鼠标的矩形」：
 * XWayland 把它转成 Wayland 的输入区域，区域内的点击落到宠物，区域外由合成器原生穿透，不再需要光标位置。
 * 不用 BrowserWindow.setShape：它设的是 Bounding 形状，会把区域外的气泡与菜单一起裁掉。
 * Chromium 每次移动窗口都会把输入区重置成「未设形状」（实测，移动后 3ms 内），所以设完还要订阅 ShapeNotify：
 * 看到输入区被重置就把最后一次要的区域设回去。
 * 与 x11-pointer.js 共用握手，另开一条连接：Shape 请求的错误包不能混进 QueryPointer 的应答流。
 * @module dsh-pet/runtime/electron-helper/x11-shape
 */
const { handshake } = require('./x11-pointer.js');

/** 核心协议请求的 opcode：QueryExtension，以及用作同步屏障的 GetInputFocus（它有应答） */
const QUERY_EXTENSION = 98;
const GET_INPUT_FOCUS = 43;
/** Shape 扩展的次级 opcode：ShapeRectangles；操作 Set；目标形状 Input；矩形不保证排序 */
const SHAPE_RECTANGLES = 1;
const SHAPE_SELECT_INPUT = 6;
const SHAPE_OP_SET = 0;
const SHAPE_KIND_INPUT = 2;
const ORDERING_UNSORTED = 0;
/** 一个应答的等待上限（毫秒）：X 服务器就在本机，超时只可能是它已卡死，必须丢掉整条连接 */
const REPLY_TIMEOUT_MS = 1000;
/** 没有任何区域时的占位。Electron 的穿透用的也是左上角 1×1，不用空列表以免被个别服务器当成「恢复整窗」 */
const NOTHING = [{ x: 0, y: 0, width: 1, height: 1 }];

const pad4 = (n) => (4 - (n % 4)) % 4;

/** QueryExtension 请求：问某扩展的主 opcode */
function queryExtensionRequest(name) {
  const length = Buffer.byteLength(name, 'latin1');
  const buf = Buffer.alloc(8 + length + pad4(length));
  buf[0] = QUERY_EXTENSION;
  buf.writeUInt16LE(buf.length / 4, 2);
  buf.writeUInt16LE(length, 4);
  buf.write(name, 8, 'latin1');
  return buf;
}

/** ShapeRectangles 请求：把 window 的输入区整体设成 rects（窗口相对的设备像素，空则占位 1×1） */
function shapeRectanglesRequest(major, window, rects) {
  const list = rects.length > 0 ? rects : NOTHING;
  const buf = Buffer.alloc(16 + list.length * 8);
  buf[0] = major;
  buf[1] = SHAPE_RECTANGLES;
  buf.writeUInt16LE(buf.length / 4, 2);
  buf[4] = SHAPE_OP_SET;
  buf[5] = SHAPE_KIND_INPUT;
  buf[6] = ORDERING_UNSORTED;
  buf.writeUInt32LE(window, 8);
  list.forEach((rect, index) => {
    const at = 16 + index * 8;
    buf.writeInt16LE(rect.x, at);
    buf.writeInt16LE(rect.y, at + 2);
    buf.writeUInt16LE(rect.width, at + 4);
    buf.writeUInt16LE(rect.height, at + 6);
  });
  return buf;
}

/** ShapeSelectInput 请求：订阅 window 的形状变化事件（ShapeNotify） */
function shapeSelectInputRequest(major, window) {
  const buf = Buffer.alloc(12);
  buf[0] = major;
  buf[1] = SHAPE_SELECT_INPUT;
  buf.writeUInt16LE(3, 2);
  buf.writeUInt32LE(window, 4);
  buf[8] = 1; // enable
  return buf;
}

/** GetInputFocus 请求：本身无关紧要，只为拿一个应答——X 按序处理，应答到了说明前面的请求都处理完了 */
function getInputFocusRequest() {
  const buf = Buffer.alloc(4);
  buf[0] = GET_INPUT_FOCUS;
  buf.writeUInt16LE(1, 2);
  return buf;
}

/**
 * 创建输入区设置器。
 *
 * @param options.display - X display（默认取 DISPLAY）。
 * @param options.handshake - 测试用：替换握手函数，返回 `{ socket }`。
 * @returns apply 把窗口的输入区设成给定矩形（成功时 resolve，连不上/X 拒绝时 reject），之后别人把它重置了会自动设回去；
 *   close 断开连接并不再设回。
 */
function createInputShape(options = {}) {
  const display = options.display || process.env.DISPLAY || ':0';
  const connect = options.handshake || handshake; // 测试替身入口：换成不碰真 X 服务器的握手
  /** 已就绪的连接 { socket, major, shapeEvent, errors, waiting, watched }；null = 尚未建立或已断开 */
  let current = null;
  /** window -> 最后一次要的区域：输入区被别人重置时按它设回去 */
  const desired = new Map();
  let opening = null;
  /** 串行队列：请求按调用顺序发出，最后一次设置一定最后生效 */
  let queue = Promise.resolve();

  function drop(state, error) {
    if (current === state) current = null;
    state.socket.destroy();
    for (const waiter of state.waiting.splice(0)) waiter.reject(error);
  }

  /** 发一个有应答的请求，等它的应答；X 按序应答，所以按发送顺序对号 */
  function call(state, request) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => drop(state, new Error('X11 reply timeout')), REPLY_TIMEOUT_MS);
      timer.unref?.();
      state.waiting.push({
        resolve: (packet) => {
          clearTimeout(timer);
          resolve(packet);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      state.socket.write(request);
    });
  }

  async function open() {
    const { socket } = await connect(display);
    const state = { socket, major: 0, shapeEvent: -1, errors: 0, waiting: [], watched: new Set() };
    let buffer = Buffer.alloc(0);
    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (buffer.length >= 32) {
        // 错误与事件固定 32 字节；应答的附加长度在第 4 字节起，单位是 4 字节
        const total = buffer[0] === 1 ? 32 + buffer.readUInt32LE(4) * 4 : 32;
        if (buffer.length < total) return;
        const packet = buffer.subarray(0, total);
        buffer = buffer.subarray(total);
        if (packet[0] === 0) state.errors += 1;
        else if (packet[0] === 1) state.waiting.shift()?.resolve(packet);
        // ShapeNotify：第 2 字节是形状种类，第 21 字节是「现在有没有形状」。我们自己只会设成有形状，
        // 所以 Input 种类且无形状 = 被别人重置了。
        else if (packet[0] === state.shapeEvent && packet[1] === SHAPE_KIND_INPUT && packet[20] === 0) {
          restore(packet.readUInt32LE(4));
        }
      }
    });
    socket.on('error', (error) => drop(state, error));
    socket.on('close', () => drop(state, new Error('X11 connection closed')));
    try {
      const reply = await call(state, queryExtensionRequest('SHAPE'));
      if (reply[8] === 0) throw new Error('X server has no SHAPE extension');
      state.major = reply[9];
      state.shapeEvent = reply[10];
    } catch (error) {
      drop(state, error);
      throw error;
    }
    return state;
  }

  function ensure() {
    if (current) return Promise.resolve(current);
    opening ??= open()
      .then((state) => (current = state))
      .finally(() => {
        opening = null;
      });
    return opening;
  }

  /**
   * 输入区被重置：把 window 最后一次要的区域设回去。
   * 失败（连接断了等）也不丢掉 desired：调用方以为区域还在，不会再发 apply，只有下一次重置的通知能再试一遍；
   * 窗口销毁后不会再有通知，留着这条记录没有代价。
   */
  function restore(window) {
    const rects = desired.get(window);
    if (rects) apply(window, rects).catch(() => {});
  }

  function apply(window, rects) {
    desired.set(window, rects);
    const job = async () => {
      const state = await ensure();
      state.errors = 0;
      if (!state.watched.has(window)) {
        state.watched.add(window);
        state.socket.write(shapeSelectInputRequest(state.major, window));
      }
      state.socket.write(shapeRectanglesRequest(state.major, window, rects));
      await call(state, getInputFocusRequest());
      if (state.errors > 0) throw new Error('X server refused the input shape');
    };
    const run = queue.then(job);
    queue = run.catch(() => {});
    return run;
  }

  return {
    apply,
    close() {
      desired.clear();
      if (current) drop(current, new Error('closed'));
    },
  };
}

module.exports = {
  createInputShape,
  queryExtensionRequest,
  shapeRectanglesRequest,
  shapeSelectInputRequest,
  getInputFocusRequest,
};
