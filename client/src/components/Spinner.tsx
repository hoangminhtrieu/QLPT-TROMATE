import { Spinner as AstryxSpinner } from '@astryxdesign/core/Spinner'

interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export default function Spinner({ size = 'md', className = '' }: SpinnerProps) {
  return (
    <span role="status" aria-label="Đang tải" className={`inline-flex items-center justify-center ${className}`}>
      <AstryxSpinner size={size} />
    </span>
  )
}
