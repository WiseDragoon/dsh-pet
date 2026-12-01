/** 本机页面拼 HTML 字符串时的文本转义：设置页外壳与独立应用的落地页共用。 */

/** 转义要插进 HTML 文本或引号属性值的字符串。 */
export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char,
  );
}
