// Article categories — matches backend Zod enum in articleSchema.ts
export const ARTICLE_CATEGORIES = {
  AI: 'ai',
  HISTORY: 'history',
  INVESTMENT: 'investment',
  MUSINGS: 'musings',
} as const

export const CATEGORY_LABELS = {
  ai: 'AI',
  history: 'History',
  investment: 'Investment',
  musings: '随想',
} as const

// Pagination
export const DEFAULT_PAGE_SIZE = 10
export const MAX_PAGE_SIZE = 100

// File upload
export const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
