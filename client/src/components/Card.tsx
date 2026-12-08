import type { HTMLAttributes } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean
}

export default function Card({ hover = false, className = '', children, ...rest }: CardProps) {
  return (
    <div className={`${hover ? 'card-hover' : 'card'} ${className}`} {...rest}>
      {children}
    </div>
  )
}
