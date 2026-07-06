import { BadgeVariant } from '@/components/Badge'

/**
 * 分类视觉映射的唯一来源（分类值与 packages/shared 的 ARTICLE_CATEGORIES 对齐）
 */
export const CATEGORY_BADGE_CLASSES: Record<string, string> = {
  ai: 'bg-blue-500/10 text-blue-600',
  history: 'bg-red-500/10 text-red-600',
  investment: 'bg-amber-500/10 text-amber-600',
  musings: 'bg-purple-500/10 text-purple-600',
}

export const DEFAULT_BADGE_CLASS = 'bg-gray-500/10 text-gray-600'

export const categoryBadgeClass = (category: string): string =>
  CATEGORY_BADGE_CLASSES[category] || DEFAULT_BADGE_CLASS

export const CATEGORY_BADGE_VARIANTS: Record<string, BadgeVariant> = {
  ai: 'primary',
  history: 'error',
  investment: 'warning',
  musings: 'secondary',
}
