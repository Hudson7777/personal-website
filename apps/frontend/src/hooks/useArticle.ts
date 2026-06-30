import { useQuery } from '@tanstack/react-query'
import articleService from '@/services/articleService'

export const useArticle = (id: string | undefined) => {
  const query = useQuery({
    queryKey: ['article', id],
    enabled: !!id,
    queryFn: async () => {
      const data = await articleService.getArticleById(id!)
      if (!data) throw new Error('Article not found')
      return data
    },
  })

  return {
    article: query.data ?? null,
    isLoading: !!id && query.isLoading,
    error: !id
      ? 'Article ID is required'
      : query.error
        ? (query.error as Error).message
        : null,
  }
}
