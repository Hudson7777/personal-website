import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import api from '@/lib/api'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'

interface Tag {
  id: string
  name: string
  slug: string
  color?: string | null
}

// Minimal toolbar for thoughts (simpler than articles)
function ThoughtToolbar({ editor }: { editor: ReturnType<typeof useEditor> }) {
  if (!editor) return null
  const btn = 'px-2 py-1 text-sm rounded border transition-colors'
  const active = 'bg-accent text-white border-accent'
  const inactive = 'bg-card border-border text-foreground hover:bg-muted'
  return (
    <div className="flex flex-wrap gap-1 p-2 border-b border-border bg-muted/50">
      <button type="button" className={`${btn} ${editor.isActive('bold') ? active : inactive}`} onClick={() => editor.chain().focus().toggleBold().run()}>B</button>
      <button type="button" className={`${btn} italic ${editor.isActive('italic') ? active : inactive}`} onClick={() => editor.chain().focus().toggleItalic().run()}>I</button>
      <div className="w-px bg-border mx-1" />
      <button type="button" className={`${btn} ${editor.isActive('bulletList') ? active : inactive}`} onClick={() => editor.chain().focus().toggleBulletList().run()}>• List</button>
      <button type="button" className={`${btn} ${editor.isActive('blockquote') ? active : inactive}`} onClick={() => editor.chain().focus().toggleBlockquote().run()}>" Quote</button>
      <div className="w-px bg-border mx-1" />
      <button type="button" className={`${btn} ${inactive}`} onClick={() => editor.chain().focus().undo().run()}>↩</button>
      <button type="button" className={`${btn} ${inactive}`} onClick={() => editor.chain().focus().redo().run()}>↪</button>
    </div>
  )
}

export default function AdminThoughtEditor() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const toast = useToast()
  const isEdit = Boolean(id)

  const [title, setTitle] = useState('')
  const [excerpt, setExcerpt] = useState('')
  const [published, setPublished] = useState(false)
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [availableTags, setAvailableTags] = useState<Tag[]>([])
  const [newTagInput, setNewTagInput] = useState('')
  const [isLoading, setIsLoading] = useState(isEdit)
  const [isSaving, setIsSaving] = useState(false)

  const editor = useEditor({
    extensions: [StarterKit],
    content: '',
    editorProps: {
      attributes: { class: 'prose prose-sm max-w-none focus:outline-none min-h-[200px] p-4' }
    }
  })

  // Load tags
  useEffect(() => {
    api.get('/tags').then(res => setAvailableTags(res.data.data || [])).catch(console.error)
  }, [])

  // Load thought if editing
  useEffect(() => {
    if (!isEdit || !id) return
    api.get(`/thoughts/${id}`)
      .then(res => {
        const t = res.data.data
        setTitle(t.title || '')
        setExcerpt(t.excerpt || '')
        setPublished(t.published || false)
        setSelectedTagIds(t.tags?.map((tag: Tag) => tag.id) || [])
        if (editor && t.content) {
          // content might be HTML string or TipTap JSON
          try {
            const parsed = JSON.parse(t.content)
            editor.commands.setContent(parsed)
          } catch {
            editor.commands.setContent(t.content)
          }
        }
      })
      .catch(err => toast.error(err instanceof Error ? err.message : 'Failed to load'))
      .finally(() => setIsLoading(false))
  }, [id, isEdit, editor])

  const toggleTag = (tagId: string) => {
    setSelectedTagIds(prev =>
      prev.includes(tagId) ? prev.filter(i => i !== tagId) : [...prev, tagId]
    )
  }

  const handleCreateTag = async () => {
    const name = newTagInput.trim()
    if (!name) return
    try {
      const res = await api.post('/tags', { name })
      const newTag: Tag = res.data.data
      setAvailableTags(prev => [...prev, newTag])
      setSelectedTagIds(prev => [...prev, newTag.id])
      setNewTagInput('')
      toast.success(`标签 "${name}" 已创建`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create tag')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editor) return
    const content = JSON.stringify(editor.getJSON())
    if (!content || editor.isEmpty) {
      toast.error('请填写内容')
      return
    }
    try {
      setIsSaving(true)
      const payload = {
        content,
        title: title || null,
        excerpt: excerpt || null,
        tagIds: selectedTagIds,
        published,
      }
      if (isEdit) {
        await api.put(`/thoughts/${id}`, payload)
        toast.success('随想已更新')
        navigate('/admin/thoughts')
      } else {
        await api.post('/thoughts', payload)
        toast.success('随想已创建')
        navigate('/admin/thoughts')
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return <div className="animate-pulse space-y-4">{[1,2,3].map(i => <div key={i} className="h-10 bg-muted rounded" />)}</div>
  }

  return (
    <div className="max-w-2xl">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={() => navigate('/admin/thoughts')} className="text-muted-foreground hover:text-foreground text-sm">← 返回</button>
        <h1 className="text-2xl font-bold text-foreground">{isEdit ? '编辑随想' : '新建随想'}</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Title (optional) */}
        <div>
          <label className="block text-sm text-muted-foreground mb-1">标题（可选）</label>
          <input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="不填则以内容开头展示"
            className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background focus:outline-none focus:ring-1 focus:ring-accent"
          />
        </div>

        {/* Content (required) */}
        <div>
          <label className="block text-sm text-muted-foreground mb-1">内容 *</label>
          <div className="border border-border rounded-lg overflow-hidden">
            <ThoughtToolbar editor={editor} />
            <EditorContent editor={editor} />
          </div>
        </div>

        {/* Excerpt (optional) */}
        <div>
          <label className="block text-sm text-muted-foreground mb-1">摘要（可选）</label>
          <textarea
            value={excerpt}
            onChange={e => setExcerpt(e.target.value)}
            rows={2}
            placeholder="不填则自动从内容提取"
            className="w-full px-3 py-2 border border-border rounded-lg text-sm bg-background focus:outline-none focus:ring-1 focus:ring-accent resize-none"
          />
        </div>

        {/* Tags — mixed mode */}
        <div>
          <label className="block text-sm text-muted-foreground mb-2">标签</label>
          {/* Preset tags quick-select */}
          <div className="flex flex-wrap gap-2 mb-2">
            {availableTags.map(tag => (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleTag(tag.id)}
                className={cn(
                  'text-xs px-3 py-1 rounded-full border transition-colors',
                  selectedTagIds.includes(tag.id)
                    ? 'bg-accent text-white border-accent'
                    : 'bg-muted text-muted-foreground border-border hover:border-accent/50'
                )}
                style={tag.color && !selectedTagIds.includes(tag.id) ? { borderColor: tag.color + '60' } : undefined}
              >
                #{tag.name}
              </button>
            ))}
          </div>
          {/* New tag input */}
          <div className="flex gap-2">
            <input
              value={newTagInput}
              onChange={e => setNewTagInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleCreateTag() } }}
              placeholder="输入新标签名，回车创建"
              className="flex-1 px-3 py-1.5 border border-border rounded-lg text-sm bg-background focus:outline-none focus:ring-1 focus:ring-accent"
            />
            <button
              type="button"
              onClick={handleCreateTag}
              className="px-3 py-1.5 text-sm border border-border rounded-lg text-muted-foreground hover:bg-muted transition-colors"
            >
              创建
            </button>
          </div>
        </div>

        {/* Published toggle */}
        <div className="flex items-center gap-3">
          <label className="text-sm text-muted-foreground">状态</label>
          <button
            type="button"
            onClick={() => setPublished(p => !p)}
            className={cn('px-4 py-1.5 rounded-full text-xs font-medium transition-colors',
              published ? 'bg-accent text-white' : 'bg-muted text-muted-foreground hover:bg-secondary'
            )}
          >
            {published ? '已发布' : '草稿'}
          </button>
        </div>

        {/* Submit */}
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
            onClick={() => navigate('/admin/thoughts')}
            className="px-6 py-2 border border-border rounded-lg text-sm text-muted-foreground hover:bg-muted transition-colors"
          >
            取消
          </button>
        </div>
      </form>
    </div>
  )
}
