import type { ReactNode } from 'react'
import { Badge as AstryxBadge, type BadgeVariant } from '@astryxdesign/core/Badge'

export type StatusTone = 'neutral' | 'info' | 'success' | 'warning' | 'error' | 'cyan' | 'teal'

interface BadgeProps {
  label: ReactNode
  variant?: StatusTone
  className?: string
}

export default function Badge({ label, variant = 'neutral', className = '' }: BadgeProps) {
  return <AstryxBadge label={label} variant={variant as BadgeVariant} className={className} />
}
