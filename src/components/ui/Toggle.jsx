import { cn } from '@/utils/cn'

/**
 * Toggle — مفتاح تشغيل/إيقاف بسيط. يُستخدم في جداول الأدمن (نشط،
 * مميز، تفعيل صنف...) بدل checkbox عادي.
 */
export default function Toggle({ checked, onChange, disabled, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-40',
        checked ? 'bg-[var(--color-text)]' : 'bg-[var(--color-border)]'
      )}
    >
      <span
        className={cn(
          'absolute inline-block size-3.5 rounded-full bg-[var(--color-bg)] transition-all',
          checked ? 'right-[3px]' : 'right-[18px]'
        )}
      />
    </button>
  )
}
