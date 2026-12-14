import type { HTMLAttributes } from 'react'
import { Card as AstryxCard } from '@astryxdesign/core/Card'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean
  muted?: boolean
  title?: string
}

export default function Card({ hover = false, muted = false, title, className = '', children, ...rest }: CardProps) {
  return (
    <AstryxCard
      variant={muted ? 'muted' : 'default'}
      elevation={hover ? 'low' : 'none'}
      className={`${hover ? 'card-hover' : 'card'} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {title && (
        <h2 className="text-base font-bold text-slate-900 mb-3.5 pb-2.5 border-b border-slate-100">
          {title}
        </h2>
      )}
      {children}
    </AstryxCard>
  )
}
