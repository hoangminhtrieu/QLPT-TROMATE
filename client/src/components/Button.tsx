import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Button as AstryxButton } from '@astryxdesign/core/Button'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  children: ReactNode
}

const astryxVariantMap: Record<Variant, 'primary' | 'secondary' | 'destructive' | 'ghost'> = {
  primary: 'primary',
  secondary: 'secondary',
  danger: 'destructive',
  ghost: 'ghost',
}

const brandOverrides: Record<Variant, string> = {
  primary: '!bg-[#0F2942] hover:!bg-[#153A5B] !text-white !rounded-xl !px-4 shadow-sm',
  secondary: '!bg-white hover:!bg-slate-50 !text-slate-700 !border !border-slate-200 !rounded-xl !px-4',
  danger: '!bg-red-600 hover:!bg-red-700 !text-white !rounded-xl !px-4 shadow-sm',
  ghost: '!bg-transparent hover:!bg-slate-100 !text-slate-600 !rounded-xl !px-3',
}

export default function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  children,
  className = '',
  disabled,
  type = 'button',
  onClick,
  ...rest
}: ButtonProps) {
  const stringLabel = typeof children === 'string' ? children : undefined

  if (stringLabel) {
    return (
      <AstryxButton
        label={stringLabel}
        variant={astryxVariantMap[variant]}
        size={size}
        type={type}
        isDisabled={Boolean(disabled)}
        isLoading={loading}
        onClick={onClick}
        className={`${brandOverrides[variant]} ${className}`}
        {...({ disabled: Boolean(disabled || loading), ...rest } as Record<string, unknown>)}
      />
    )
  }

  return (
    <button
      type={type}
      className={`btn ${brandOverrides[variant]} ${size === 'sm' ? 'px-3 py-1.5 text-xs' : size === 'lg' ? 'px-5 py-2.5 text-sm' : 'px-4 py-2 text-sm'} ${className}`}
      disabled={disabled || loading}
      onClick={onClick}
      {...rest}
    >
      {loading && (
        <svg className="h-4 w-4 animate-spin" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      )}
      {children}
    </button>
  )
}
