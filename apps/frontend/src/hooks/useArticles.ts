import { useQuery } from '@tanstack/react-query'
import { ArticleCategory } from '@shared/types'
import articleService from '@/services/articleService'

interface UseArticlesOptions {
  category?: ArticleCategory
  limit?: number
}

export const useArticles = (options?: UseArticlesOptions) => {
  const query = useQuery({
    queryKey: ['articles', options?.category ?? null, options?.limit ?? null],
    queryFn: () =>
      options?.category
        ? articleService.getArticlesByCategory(options.category, options.limit)
        : articleService.getAllArticles(options?.limit),
  })

  return {
    articles: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error ? (query.error as Error).message : null,
  }
}
