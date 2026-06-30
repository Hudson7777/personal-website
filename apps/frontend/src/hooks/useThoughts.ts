import { useQuery } from '@tanstack/react-query'
import thoughtService from '@/services/thoughtService'

export const useThoughts = (tagSlug?: string) => {
  const query = useQuery({
    queryKey: ['thoughts', tagSlug ?? null],
    queryFn: () => thoughtService.getThoughts({ tagSlug, limit: 100 }).then(r => r.items),
  })

  return {
    thoughts: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error ? (query.error as Error).message : null,
  }
}
