import { useState, useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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
  const queryClient = useQueryClient()
  const toast = useToast()
  const [pendingId, setPendingId] = useState<string | null>(null)

  const queryKey = ['admin-list', options.listEndpoint]
  // itemEndpoint '/articles' → 公开缓存 key 根 'articles'（匹配 useArticles 等的 queryKey 前缀）
  const publicKeyRoot = options.itemEndpoint.replace(/^\//, '')

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const response = await api.get(options.listEndpoint)
      return options.getItems(response.data)
    },
  })

  useEffect(() => {
    if (query.error) {
      toast.error(query.error instanceof Error ? query.error.message : options.fetchErrorMessage)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query.error])

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`${options.itemEndpoint}/${id}`),
    onSuccess: (_res, id) => {
      queryClient.setQueryData<T[]>(queryKey, (prev) => prev?.filter((item) => item.id !== id))
      queryClient.invalidateQueries({ queryKey: [publicKeyRoot] })
      toast.success(options.delete.successMessage)
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : options.delete.errorMessage)
    },
    onSettled: () => setPendingId(null),
  })

  const togglePublishMutation = useMutation({
    mutationFn: ({ id, published }: { id: string; published: boolean }) =>
      api.put(`${options.itemEndpoint}/${id}`, { published: !published }),
    onSuccess: (_res, { id, published }) => {
      queryClient.setQueryData<T[]>(queryKey, (prev) =>
        prev?.map((item) => (item.id === id ? { ...item, published: !published } : item))
      )
      queryClient.invalidateQueries({ queryKey: [publicKeyRoot] })
      toast.success(options.togglePublish!.successMessage(published))
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : options.togglePublish!.errorMessage)
    },
    onSettled: () => setPendingId(null),
  })

  const handleDelete = async (id: string) => {
    if (pendingId) return
    if (!confirm(options.delete.confirmMessage)) return
    setPendingId(id)
    deleteMutation.mutate(id)
  }

  const handleTogglePublish = async (id: string, published: boolean) => {
    if (!options.togglePublish) return
    if (pendingId) return
    setPendingId(id)
    togglePublishMutation.mutate({ id, published })
  }

  return {
    items: query.data ?? [],
    isLoading: query.isLoading,
    pendingId,
    handleDelete,
    handleTogglePublish,
  }
}
