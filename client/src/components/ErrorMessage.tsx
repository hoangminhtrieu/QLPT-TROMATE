interface ErrorMessageProps {
  title?: string
  message: string
  onRetry?: () => void
}

export default function ErrorMessage({ title = 'Có lỗi xảy ra', message, onRetry }: ErrorMessageProps) {
  return (
    <div className="rounded-lg border border-danger-500 bg-danger-50 p-4">
      <div className="flex gap-3">
        <svg className="h-5 w-5 shrink-0 text-danger-500 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd"
            d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z"
            clipRule="evenodd" />
        </svg>
        <div className="flex-1">
          <p className="text-sm font-semibold text-danger-700">{title}</p>
          <p className="mt-0.5 text-sm text-danger-600">{message}</p>
          {onRetry && (
            <button onClick={onRetry} className="mt-2 text-sm font-medium text-danger-700 underline hover:no-underline">
              Thử lại
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
