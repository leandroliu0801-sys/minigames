/**
 * 模板占位符填充：{name} -> 值。未知占位符保留原样。
 * 仅做纯字符串处理，不包含任何玩法词汇。
 */
export function fillTemplate(tpl: string, params?: Record<string, string | number | undefined>): string {
  if (!tpl) return '';
  return tpl.replace(/\{(\w+)\}/g, (whole, key: string) => {
    if (!params || !(key in params)) return whole;
    const v = params[key];
    return v === undefined || v === null ? '' : String(v);
  });
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
}
