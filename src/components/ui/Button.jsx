import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

const VARIANTS = {
  primary:
    'bg-[var(--color-primary)] text-[var(--color-primary-foreground)] border border-[var(--color-primary)] hover:bg-[#0e1813] hover:border-[#0e1813] active:bg-[#0a120e]',
  secondary:
    'bg-[var(--color-secondary)] text-[var(--color-secondary-foreground)] border border-[var(--color-secondary)] hover:bg-[#8a4519] hover:border-[#8a4519] active:bg-[#7a3d16]',
  outline:
    'bg-transparent text-[var(--color-text)] border border-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-[var(--color-primary-foreground)] active:bg-[#0a120e]',
  ghost:
    'bg-transparent text-[var(--color-text)] border border-transparent hover:bg-[var(--color-surface)] active:bg-[var(--color-border)]',
  danger:
    'bg-[var(--color-danger)] text-white border border-[var(--color-danger)] hover:bg-[#9a2f2f] hover:border-[#9a2f2f] active:bg-[#8a2a2a]',
}

const SIZES = {
  sm: 'h-9 px-3 text-sm gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-[52px] px-7 text-base gap-2',
}

/**
 * Button — يقبل `as` لعرضه كـ <Link> من react-router أو <a> عند الحاجة.
 * مثال: <Button as={Link} to="/products">تسوّق الآن</Button>
 */
export default function Button({
  as: Tag = 'button',
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled = false,
  className,
  children,
  ...props
}) {
  return (
    <Tag
      disabled={Tag === 'button' ? disabled || isLoading : undefined}
      aria-disabled={disabled || isLoading || undefined}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap rounded-[3px] font-medium transition-[background-color,border-color,color,transform,opacity] duration-200 ease-out',
        'active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 disabled:saturate-0 disabled:active:translate-y-0',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    >
      {isLoading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
    </Tag>
  )
}
