import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import api from '@/lib/api'
import { useToast } from '@/hooks/useToast'

interface AlbumFormData {
  title: string
  subtitle: string
  location: string
  date: string         // YYYY-MM format for input[type=month]
  description: string
  published: boolean
}

const EMPTY_FORM: AlbumFormData = {
  title: '',
  subtitle: '',
  location: '',
  date: '',
  description: '',
  published: false,
}

export default function AdminAlbumEditor() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const toast = useToast()
  const isEdit = Boolean(id)

  const [form, setForm] = useState<AlbumFormData>(EMPTY_FORM)
  const [isLoading, setIsLoading] = useState(isEdit)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!isEdit || !id) return
    api.get(`/admin/albums/${id}`)
      .then(res => {
        const a = res.data.data
        setForm({
          title: a.title || '',
          subtitle: a.subtitle || '',
          location: a.location || '',
          date: a.date ? a.date.slice(0, 7) : '',  // ISO → YYYY-MM
          description: a.description || '',
          published: a.published || false,
        })
      })
      .catch(err => toast.error(err instanceof Error ? err.message : 'Failed to load album'))
      .finally(() => setIsLoading(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, isEdit])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title || !form.location || !form.date) {
      toast.error('请填写必填字段：标题、地点、拍摄时间')
      return
    }
    try {
      setIsSaving(true)
      const payload = {
        ...form,
        date: new Date(form.date + '-01').toISOString(),  // YYYY-MM → ISO
      }
      if (isEdit) {
        await api.put(`/albums/${id}`, payload)
        toast.success('相册已更新')
      } else {
        const res = await api.post('/albums', payload)
        toast.success('相册已创建')
        navigate(`/admin/photography/${res.data.data.id}/photos`)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save album')
    } finally {
      setIsSaving(false)
    }
  }

  const set = (field: keyof AlbumFormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }))

  if (isLoading) {
    return <div className="animate-pulse space-y-4">{[1,2,3,4].map(i => <div key={i} className="h-10 bg-muted rounded" />)}</div>
  }

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/admin/photography')} className="text-muted-foreground hover:text-foreground text-sm">
          ← 返回
        </button>
        <h1 className="text-2xl font-bold text-foreground">{isEdit ? '编辑相册' : '新建相册'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-muted-foreground mb-1">标题 *</label>
            <input
              value={form.title}
              onChange={set('title')}
              placeholder="如 KYOTO"
              className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-sm text-muted-foreground mb-1">副标题</label>
            <input
              value={form.subtitle}
              onChange={set('subtitle')}
              placeholder="如 古都的春天"
              className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-sm text-muted-foreground mb-1">地点 *</label>
            <input
              value={form.location}
              onChange={set('location')}
              placeholder="如 Japan"
              className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
          <div>
            <label className="block text-sm text-muted-foreground mb-1">拍摄时间 *</label>
            <input
              type="month"
              value={form.date}
              onChange={set('date')}
              className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background focus:outline-none focus:ring-1 focus:ring-accent"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm text-muted-foreground mb-1">介绍文字</label>
          <textarea
            value={form.description}
            onChange={set('description')}
            rows={4}
            placeholder="关于这次旅行的简短介绍..."
            className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background focus:outline-none focus:ring-1 focus:ring-accent resize-none"
          />
        </div>

        <div className="flex items-center gap-3">
          <label className="text-sm text-muted-foreground">状态</label>
          <button
            type="button"
            onClick={() => setForm(prev => ({ ...prev, published: !prev.published }))}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
              form.published
                ? 'bg-accent text-white'
                : 'bg-muted text-muted-foreground hover:bg-secondary'
            }`}
          >
            {form.published ? '已发布' : '草稿'}
          </button>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent/90 disabled:opacity-50 transition-colors"
          >
            {isSaving ? '保存中...' : '保存'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/admin/photography')}
            className="px-6 py-2 border border-border rounded-lg text-sm text-muted-foreground hover:bg-muted transition-colors"
          >
            取消
          </button>
        </div>
      </form>
    </div>
  )
}
