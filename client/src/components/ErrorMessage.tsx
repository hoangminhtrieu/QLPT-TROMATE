import { Banner as AstryxBanner } from '@astryxdesign/core/Banner'

interface ErrorMessageProps {
  message: string
  onRetry?: () => void
  className?: string
}

export default function ErrorMessage({ message, onRetry, className = '' }: ErrorMessageProps) {
  return (
    <AstryxBanner
      status="error"
      role="alert"
      title={message}
      className={`rounded-xl ${className}`}
      endContent={
        onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="text-xs font-semibold text-red-700 underline hover:text-red-900"
          >
            Thử lại
          </button>
        ) : undefined
      }
    />
  )
}
