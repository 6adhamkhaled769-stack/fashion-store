/**
 * ColorField — منتقي لون مع إدخال hex نصّي متزامن معه. يُستخدم للون
 * الأساسي والثانوي للمتجر في PHASE 15.
 */
export default function ColorField({ label, value, onChange }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium">{label}</label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={value || '#000000'}
          onChange={(e) => onChange(e.target.value)}
          className="h-11 w-14 shrink-0 cursor-pointer rounded-[3px] border border-[var(--color-border)] bg-transparent p-1"
        />
        <input
          type="text"
          dir="ltr"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#1c1b19"
          className="h-11 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]"
        />
      </div>
    </div>
  )
}
