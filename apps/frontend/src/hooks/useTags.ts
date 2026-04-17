import { useState, useEffect } from 'react'
import tagService from '@/services/tagService'
import { Tag } from '@/services/thoughtService'

export const useTags = () => {
  const [tags, setTags] = useState<Tag[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    tagService.getAllTags()
      .then(setTags)
      .catch(console.error)
      .finally(() => setIsLoading(false))
  }, [])

  return { tags, isLoading }
}
