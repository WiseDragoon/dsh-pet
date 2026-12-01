/**
 * 工具详情文案的公开出口：把一次工具调用折叠成气泡里的一句话（按调用时的语言）。
 *
 * 只做再导出，zh / en 文案在 ./tool-detail/locales，取目标规则在 ./tool-detail/copy，解析在 ./tool-detail/target。
 * 必须始终成立：气泡是上屏内容，参数值一律不出现。
 * @module dsh-pet/src/host/tool-detail
 */
export { toolDetailFromEvent } from './tool-detail/detail.ts';
