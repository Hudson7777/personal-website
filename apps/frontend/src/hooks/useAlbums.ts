import { useQuery } from '@tanstack/react-query'
import albumService from '@/services/albumService'

export const useAlbums = () => {
  const query = useQuery({
    queryKey: ['albums'],
    queryFn: () => albumService.getAlbums(),
  })

  return {
    albums: query.data ?? [],
    isLoading: query.isLoading,
    error: query.error ? (query.error as Error).message : null,
  }
}
