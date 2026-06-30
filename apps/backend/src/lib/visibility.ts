export type Scope = 'public' | 'admin'

/** 公开 scope 一律只放行已发布内容；admin scope 无限制。所有内容读取必须经此函数。 */
export function visibilityWhere(scope: Scope): { published?: boolean } {
  return scope === 'public' ? { published: true } : {}
}
