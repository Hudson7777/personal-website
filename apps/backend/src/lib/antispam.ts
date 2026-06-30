/**
 * 轻量启发式反垃圾：命中则评论进 PENDING 待审，而非直接公开。
 * 不追求精确，只拦明显垃圾（链接轰炸 / 全大写吼叫 / 长重复字符）。
 */
export function isLikelySpam(content: string): boolean {
  // 链接数 ≥ 3
  const urlCount = (content.match(/https?:\/\//gi) || []).length
  if (urlCount >= 3) return true

  // 长文本里全大写比例 > 70%
  const letters = content.replace(/[^a-zA-Z]/g, '')
  if (letters.length >= 20) {
    const upper = letters.replace(/[^A-Z]/g, '').length
    if (upper / letters.length > 0.7) return true
  }

  // 同一字符连续重复 ≥ 10 次（aaaaaaaaaa / !!!!!!!!!!）
  if (/(.)\1{9,}/.test(content)) return true

  return false
}
