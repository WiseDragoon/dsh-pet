/**
 * 长期记忆实现的共享约定：内置 PowerContext 实现的 id 与它的连接配置。
 * 宿主注册该实现、设置页判断「选中它才显示地址与令牌」用的是同一个字符串，写两份迟早漂移。
 * @module dsh-pet/src/shared/memory
 */

/** 内置 PowerContext 记忆实现的 id（`memoryProvider` 的取值之一）。 */
export const POWERCONTEXT_MEMORY_ID = 'powercontext';

/** PowerContext 连接配置。 */
export interface PowerContextConfig {
  /** 服务根地址，含协议与端口、不带尾斜杠。 */
  endpoint: string;
  /** Bearer 令牌；服务端未开认证时为空串。只驻配置与内存，禁止进日志与错误文案。 */
  token: string;
  /** 是否用模型把用户这句话改写成检索查询。默认关：指代指向的内容通常已在对话历史里。 */
  optimizeQuery: boolean;
  /**
   * 「近期工作」来源：PowerContext 里某个 scope 的标题（如 `personal`，Claude Code 的提示词记忆落在那里）。
   * 填了才在碎碎念与对话的 system 里附上该 scope 最近一天的原子记忆；空串 = 关闭。
   * 这些记忆含项目名与路径，会随提示词送进对话模型，所以默认关、由用户显式指定。
   */
  recentScope: string;
}

/** 长期记忆段（配置顶层 `memory`）：用哪个实现 + 该实现的连接参数。 */
export interface MemoryConfig {
  /** 记忆实现 id；空串等价于内置实现。 */
  provider: string;
  /** 内置 PowerContext 实现的参数；选别的实现时这些值原样留在配置里。 */
  powercontext: PowerContextConfig;
}
