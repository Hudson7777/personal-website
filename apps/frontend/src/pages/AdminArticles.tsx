import { Link } from 'react-router-dom'
import Button from '@/components/Button'
import AdminListTable, { AdminListColumn } from '@/components/AdminListTable'
import { useAdminList } from '@/hooks/useAdminList'
import { categoryBadgeClass } from '@/lib/categories'

interface Article {
  id: string
  title: string
  category: string
  published: boolean
  createdAt: string
  updatedAt: string
}

const columns: AdminListColumn<Article>[] = [
  {
    header: 'Title',
    cell: article => article.title,
    cellClassName: 'px-6 py-4 text-sm text-foreground',
  },
  {
    header: 'Category',
    cell: article => (
      <span
        className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${categoryBadgeClass(
          article.category
        )}`}
      >
        {article.category}
      </span>
    ),
  },
  {
    header: 'Status',
    cell: article => (
      <span
        className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
          article.published ? 'bg-green-500/10 text-green-600' : 'bg-gray-500/10 text-gray-600'
        }`}
      >
        {article.published ? 'Published' : 'Draft'}
      </span>
    ),
  },
  {
    header: 'Created',
    cell: article => new Date(article.createdAt).toLocaleDateString(),
    cellClassName: 'px-6 py-4 text-sm text-muted-foreground',
  },
]

export default function AdminArticles() {
  const { items: articles, isLoading, handleDelete, handleTogglePublish } = useAdminList<Article>({
    listEndpoint: '/articles?limit=100',
    itemEndpoint: '/articles',
    getItems: data => (data as { data: { items: Article[] } }).data.items || [],
    fetchErrorMessage: 'Failed to fetch articles',
    delete: {
      confirmMessage: 'Are you sure you want to delete this article?',
      successMessage: 'Article deleted successfully',
      errorMessage: 'Failed to delete article',
    },
    togglePublish: {
      successMessage: published => (published ? 'Article unpublished' : 'Article published'),
      errorMessage: 'Failed to update article',
    },
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-4xl font-bold text-foreground mb-2">Articles</h1>
          <p className="text-muted-foreground">Manage your articles</p>
        </div>
        <Link to="/admin/articles/new">
          <Button>Create Article</Button>
        </Link>
      </div>

      <AdminListTable
        variant="table"
        items={articles}
        isLoading={isLoading}
        columns={columns}
        emptyState={
          <div className="card-base p-12 text-center">
            <p className="text-muted-foreground mb-4">No articles yet</p>
            <Link to="/admin/articles/new">
              <Button>Create your first article</Button>
            </Link>
          </div>
        }
        actions={article => (
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => handleTogglePublish(article.id, article.published)}
              className="text-xs px-3 py-1 rounded-lg bg-accent/10 text-accent hover:bg-accent/20 transition-colors"
            >
              {article.published ? 'Unpublish' : 'Publish'}
            </button>
            <Link to={`/admin/articles/${article.id}/edit`}>
              <button className="text-xs px-3 py-1 rounded-lg bg-blue-500/10 text-blue-600 hover:bg-blue-500/20 transition-colors">
                Edit
              </button>
            </Link>
            <button
              onClick={() => handleDelete(article.id)}
              className="text-xs px-3 py-1 rounded-lg bg-red-500/10 text-red-600 hover:bg-red-500/20 transition-colors"
            >
              Delete
            </button>
          </div>
        )}
      />
    </div>
  )
}
