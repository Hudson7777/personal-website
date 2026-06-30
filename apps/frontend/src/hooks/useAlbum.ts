import { useQuery } from '@tanstack/react-query'
import albumService from '@/services/albumService'

export const useAlbum = (id: string) => {
  const query = useQuery({
    queryKey: ['album', id],
    enabled: !!id,
    queryFn: () => albumService.getAlbumById(id),
  })

  return {
    album: query.data ?? null,
    isLoading: !!id && query.isLoading,
    error: query.error ? (query.error as Error).message : null,
  }
}
