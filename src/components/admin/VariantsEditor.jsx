import { Plus, Trash2 } from 'lucide-react'

const inputClass =
  'h-10 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-2.5 text-sm outline-none focus-visible:border-[var(--color-secondary)]'

/**
 * VariantsEditor — إدارة صفوف (مقاس × لون × مخزون) لمنتج واحد. كل
 * صف = صف حقيقي في جدول product_variants. المنتجات بلا مقاس/لون
 * (إكسسوارات مثلًا) تُدار بصف واحد فقط بمقاس "مقاس واحد" — بنفس
 * تماشيًا مع الاتفاق المتّبع في supabase/seed.sql.
 */
export default function VariantsEditor({ variants, onChange }) {
  function updateRow(index, field, value) {
    onChange(variants.map((v, i) => (i === index ? { ...v, [field]: value } : v)))
  }

  function addRow() {
    onChange([...variants, { key: `new-${Date.now()}`, size: '', colorName: '', colorHex: '', sku: '', stock: 0 }])
  }

  function removeRow(index) {
    onChange(variants.filter((_, i) => i !== index))
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm font-medium">المقاسات والألوان والمخزون</p>
        <button type="button" onClick={addRow} className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-secondary)] hover:underline">
          <Plus className="size-3.5" strokeWidth={2} />
          إضافة صف
        </button>
      </div>

      {variants.length === 0 ? (
        <p className="rounded-[var(--radius-sm)] border border-dashed border-[var(--color-border)] p-4 text-center text-xs text-[var(--color-text-muted)]">
          لا يوجد أي متغيّر بعد — لازم صف واحد على الأقل عشان يكون للمنتج مخزون. لو المنتج بلا مقاسات/ألوان، اكتبي "مقاس واحد" في خانة المقاس.
        </p>
      ) : (
        <div className="space-y-2">
          <div className="hidden grid-cols-[1fr_1fr_90px_1fr_80px_32px] gap-2 px-1 text-xs text-[var(--color-text-muted)] sm:grid">
            <span>المقاس</span>
            <span>اسم اللون</span>
            <span>كود اللون</span>
            <span>SKU (اختياري)</span>
            <span>المخزون</span>
            <span />
          </div>
          {variants.map((v, i) => (
            <div key={v.id ?? v.key} className="grid grid-cols-2 gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] p-2.5 sm:grid-cols-[1fr_1fr_90px_1fr_80px_32px] sm:border-0 sm:p-0">
              <input value={v.size ?? ''} onChange={(e) => updateRow(i, 'size', e.target.value)} placeholder="مثال: M" className={inputClass} />
              <input value={v.colorName ?? ''} onChange={(e) => updateRow(i, 'colorName', e.target.value)} placeholder="مثال: كحلي" className={inputClass} />
              <input
                type="color"
                value={v.colorHex || '#000000'}
                onChange={(e) => updateRow(i, 'colorHex', e.target.value)}
                className="h-10 w-full cursor-pointer rounded-[3px] border border-[var(--color-border)] bg-transparent p-1"
              />
              <input value={v.sku ?? ''} onChange={(e) => updateRow(i, 'sku', e.target.value)} placeholder="SKU" className={inputClass} />
              <input
                type="number"
                min="0"
                value={v.stock ?? 0}
                onChange={(e) => updateRow(i, 'stock', e.target.value)}
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => removeRow(i)}
                aria-label="حذف الصف"
                className="inline-flex h-10 items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-danger)] sm:size-8"
              >
                <Trash2 className="size-4" strokeWidth={1.7} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
