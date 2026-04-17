import { useState, useEffect } from 'react'
import thoughtService, { Thought } from '@/services/thoughtService'

export const useThoughts = (tagSlug?: string) => {
  const [thoughts, setThoughts] = useState<Thought[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setIsLoading(true)
    thoughtService.getThoughts({ tagSlug, limit: 100 })
      .then(({ items }) => setThoughts(items))
      .catch(err => setError(err instanceof Error ? err.message : 'Failed to fetch thoughts'))
      .finally(() => setIsLoading(false))
  }, [tagSlug])

  return { thoughts, isLoading, error }
}
