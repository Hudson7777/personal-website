import { useState, useEffect } from 'react'
import albumService, { Album } from '@/services/albumService'

export const useAlbum = (id: string) => {
  const [album, setAlbum] = useState<Album | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    setIsLoading(true)
    albumService.getAlbumById(id)
      .then(setAlbum)
      .catch(err => setError(err instanceof Error ? err.message : 'Failed to fetch album'))
      .finally(() => setIsLoading(false))
  }, [id])

  return { album, isLoading, error }
}
