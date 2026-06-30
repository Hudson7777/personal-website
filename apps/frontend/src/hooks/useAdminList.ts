import { useEffect, useState } from 'react'
import api from '@/lib/api'
import { useToast } from '@/hooks/useToast'

interface DeleteConfig {
  confirmMessage: string
  successMessage: string
  errorMessage: string
}

interface TogglePublishConfig {
  successMessage: (published: boolean) => string
  errorMessage: string
}

interface UseAdminListOptions<T> {
  /** 列表请求地址，例如 '/articles?limit=100' */
  listEndpoint: string
  /** 单条操作（删除/发布）的资源前缀，例如 '/articles' */
  itemEndpoint: string
  /** 从 axios response.data 中取出列表项（调用方按各自响应形状自行断言） */
  getItems: (responseData: unknown) => T[]
  fetchErrorMessage: string
  delete: DeleteConfig
  togglePublish?: TogglePublishConfig
}

export function useAdminList<T extends { id: string; published?: boolean }>(
  options: UseAdminListOptions<T>
) {
  const [items, setItems] = useState<T[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const toast = useToast()

  useEffect(() => {
    fetchList()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchList = async () => {
    try {
      setIsLoading(true)
      const response = await api.get(options.listEndpoint)
      setItems(options.getItems(response.data))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : options.fetchErrorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (pendingId) return
    if (!confirm(options.delete.confirmMessage)) return
    try {
      setPendingId(id)
      await api.delete(`${options.itemEndpoint}/${id}`)
      setItems(prev => prev.filter(item => item.id !== id))
      toast.success(options.delete.successMessage)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : options.delete.errorMessage)
    } finally {
      setPendingId(null)
    }
  }

  const handleTogglePublish = async (id: string, published: boolean) => {
    const config = options.togglePublish
    if (!config) return
    if (pendingId) return
    try {
      setPendingId(id)
      await api.put(`${options.itemEndpoint}/${id}`, { published: !published })
      setItems(prev => prev.map(item => (item.id === id ? { ...item, published: !published } : item)))
      toast.success(config.successMessage(published))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : config.errorMessage)
    } finally {
      setPendingId(null)
    }
  }

  return { items, isLoading, pendingId, handleDelete, handleTogglePublish }
}
