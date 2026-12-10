import type { HTMLAttributes } from 'react'
import { Card as AstryxCard } from '@astryxdesign/core/Card'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean
  muted?: boolean
}

export default function Card({ hover = false, muted = false, className = '', children, ...rest }: CardProps) {
  return (
    <AstryxCard
      variant={muted ? 'muted' : 'default'}
      elevation={hover ? 'low' : 'none'}
      className={`${hover ? 'card-hover' : 'card'} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {children}
    </AstryxCard>
  )
}
