/**
 * 测试入口预载：把 test-ts-resolver 注册成模块解析钩子。
 * 只做注册，不改解析策略、不注入全局变量；唯一的环境改动是把测试进程的系统语言固定为中文：
 * 宿主语言在「跟随 DSH」时会回落到系统语言（见 src/host/lang.ts 的 systemLocale），不固定的话
 * 同一批断言中文文案的测试会在英文系统与 CI 上变成英文而失败。需要英文的测试自己显式设置。
 * 由 package.json 的 test 脚本以 --import 引入，仅对测试进程生效。
 * @module dsh-pet/scripts/test-register
 */
import { register } from 'node:module';

process.env.LANGUAGE = 'zh_CN';

register('./test-ts-resolver.mjs', import.meta.url);
