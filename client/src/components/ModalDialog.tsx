import type { ReactNode } from 'react'
import { Dialog as AstryxDialog } from '@astryxdesign/core/Dialog'

interface ModalDialogProps {
  isOpen: boolean
  onClose: () => void
  title: string
  description?: string
  width?: number | string
  children: ReactNode
}

export default function ModalDialog({
  isOpen,
  onClose,
  title,
  description,
  width = 540,
  children,
}: ModalDialogProps) {
  return (
    <AstryxDialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      width={width}
      purpose="form"
      className="rounded-2xl bg-white shadow-2xl border border-slate-200 p-6"
    >
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{title}</h2>
            {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </AstryxDialog>
  )
}
