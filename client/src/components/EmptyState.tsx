import type { ReactNode } from 'react'
import { EmptyState as AstryxEmptyState } from '@astryxdesign/core/EmptyState'

interface EmptyStateProps {
  title: string
  description?: string
  action?: ReactNode
  icon?: ReactNode
}

export default function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-200 bg-white/80 py-8 px-6">
      <AstryxEmptyState
        title={title}
        description={description}
        icon={icon}
        actions={action}
      />
    </div>
  )
}
