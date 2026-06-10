import { Fragment, ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface AdminListColumn<T> {
  /** 表头文案（仅 table 变体渲染表头） */
  header?: string
  /** 单元格类名（仅 table 变体使用，默认 'px-6 py-4 text-sm'） */
  cellClassName?: string
  cell: (item: T) => ReactNode
}

interface AdminListTableProps<T> {
  items: T[]
  isLoading: boolean
  columns: AdminListColumn<T>[]
  /** 行尾操作区插槽 */
  actions: (item: T) => ReactNode
  /** table 变体的操作列表头文案 */
  actionsHeader?: string
  /** 空列表展示内容 */
  emptyState: ReactNode
  /**
   * table：带表头的表格（card-base 容器）
   * list：无表头的行列表（border 容器，flex 行）
   */
  variant: 'table' | 'list'
  /** loading skeleton 单行类名（覆盖各变体默认值） */
  skeletonRowClassName?: string
}

const SKELETON_DEFAULTS = {
  table: { container: 'space-y-4', row: 'card-base p-4 h-20 animate-pulse' },
  list: { container: 'space-y-3', row: 'animate-pulse h-14 bg-muted rounded-lg' },
} as const

export default function AdminListTable<T extends { id: string }>({
  items,
  isLoading,
  columns,
  actions,
  actionsHeader = 'Actions',
  emptyState,
  variant,
  skeletonRowClassName,
}: AdminListTableProps<T>) {
  if (isLoading) {
    const skeleton = SKELETON_DEFAULTS[variant]
    return (
      <div className={skeleton.container}>
        {[1, 2, 3].map(i => (
          <div key={i} className={skeletonRowClassName || skeleton.row} />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return <>{emptyState}</>
  }

  if (variant === 'table') {
    return (
      <div className="card-base overflow-hidden">
        <table className="w-full">
          <thead className="border-b border-border bg-card/50">
            <tr>
              {columns.map((column, idx) => (
                <th key={idx} className="px-6 py-4 text-left text-sm font-semibold text-foreground">
                  {column.header}
                </th>
              ))}
              <th className="px-6 py-4 text-right text-sm font-semibold text-foreground">
                {actionsHeader}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.map(item => (
              <tr key={item.id} className="hover:bg-card/50 transition-colors">
                {columns.map((column, idx) => (
                  <td key={idx} className={column.cellClassName || 'px-6 py-4 text-sm'}>
                    {column.cell(item)}
                  </td>
                ))}
                <td className="px-6 py-4 text-right">{actions(item)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      {items.map((item, idx) => (
        <div
          key={item.id}
          className={cn(
            'flex items-center gap-4 px-4 py-3 bg-card',
            idx < items.length - 1 && 'border-b border-border'
          )}
        >
          {columns.map((column, colIdx) => (
            <Fragment key={colIdx}>{column.cell(item)}</Fragment>
          ))}
          {actions(item)}
        </div>
      ))}
    </div>
  )
}
