/**
 * 独立模式本机服务文案的唯一出口：返回给设置页与调用方的错误和结果，按进程内当前语言取 zh / en。
 * 当前语言由宿主半侧解析后写入（独立模式没有 DSH，auto 跟随系统语言）；命令行输出与日志保持中文，不走这里。
 * @module dsh-pet/src/standalone/locales
 */
import { createTranslator } from '../../shared/lang.ts';
import { en } from './en.ts';
import { zh } from './zh.ts';

/** 按当前语言取文案；语言在每次调用时现读，切换后下一次响应即生效。 */
export const t = createTranslator({ zh, en });

export type { Key } from './zh.ts';
