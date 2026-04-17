import { useState, useEffect } from 'react'
import albumService, { Album } from '@/services/albumService'

export const useAlbums = () => {
  const [albums, setAlbums] = useState<Album[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    albumService.getAlbums()
      .then(setAlbums)
      .catch(err => setError(err instanceof Error ? err.message : 'Failed to fetch albums'))
      .finally(() => setIsLoading(false))
  }, [])

  return { albums, isLoading, error }
}
