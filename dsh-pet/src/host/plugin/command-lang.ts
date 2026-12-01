/**
 * 斜杠命令的语言跟随：按当前语言注册，语言变化时撤掉旧注册、按新语言重注册。
 *
 * 命令说明与输入提示在注册那一刻交给 DSH 的命令目录，之后不会回读；不重注册的话，
 * 「/」菜单会一直停在注册时的语言。命令名与处理器不变，重注册只换展示文案。
 * 订阅语言变化的监听器绝不抛错：setPetLang 会把订阅者的错误再抛给语言解析器。
 * @module dsh-pet/src/host/plugin/command-lang
 */
import { onPetLangChange } from '../../shared/lang.ts';
import { defaultLog } from '../log-file.ts';
import type { HostContext } from './context.ts';

/** 命令注册表里本模块用到的那一点形状：注册返回撤销函数。 */
interface CommandRegistryLike {
  register(definition: unknown): () => void;
}

/**
 * 按当前语言注册一次，并在语言变化时重注册。
 *
 * @param register - 按当前语言注册一次，返回撤销这次注册的函数。
 * @param label - 出错时写进日志，标识是哪条命令。
 * @returns 退订语言变化并撤销最后一次注册的函数。
 */
export function followPetLang(register: () => () => void, label: string): () => void {
  let dispose = register();
  const off = onPetLangChange(() => {
    // 先撤后注：同名命令在注册表里不能同时存在两份。
    try {
      dispose();
      dispose = register();
    } catch (error) {
      dispose = () => {};
      const reason = error instanceof Error ? error.message : String(error);
      defaultLog('warn', `[dsh-pet] 命令按新语言重注册失败（${label}）：${reason}`);
    }
  });
  return () => {
    off();
    dispose();
  };
}

/**
 * 注册一条说明与提示随语言切换的斜杠命令；清理交给 ctx.effect。
 *
 * @param ctx - 宿主上下文（提供 effect 与 commands）。
 * @param build - 按当前语言造命令定义；每次（重）注册都现调。
 * @param label - ctx.effect 的稳定标签，也用于日志。
 */
export function registerLocalizedCommand(ctx: HostContext, build: () => unknown, label: string): void {
  ctx.effect(() => followPetLang(() => (ctx.commands as CommandRegistryLike).register(build()), label), label);
}
