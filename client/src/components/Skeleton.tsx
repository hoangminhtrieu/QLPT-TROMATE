import { Skeleton as AstryxSkeleton } from '@astryxdesign/core/Skeleton'

interface SkeletonProps {
  width?: number | string
  height?: number | string
  radius?: 'none' | 0 | 1 | 2 | 3 | 4 | 'rounded'
  className?: string
}

export default function Skeleton({ width = '100%', height = 20, radius = 2, className = '' }: SkeletonProps) {
  return <AstryxSkeleton width={width} height={height} radius={radius} className={className} />
}
