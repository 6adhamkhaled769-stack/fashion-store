import { useRef, useState } from 'react'
import { Loader2, Upload } from 'lucide-react'
import ImageWithFallback from '@/components/common/ImageWithFallback'
import { uploadStoreAsset } from '@/services/storeSettingsService'

/**
 * AssetUploader — رفع صورة واحدة (شعار أو أيقونة) مع معاينة فورية.
 * الرفع يتم فور اختيار الملف، والقيمة الجديدة تنعكس محليًا في الفورم
 * فورًا — لكنها لا تُحفظ في store_settings إلا عند الضغط على "حفظ
 * الإعدادات" (زرار الفورم الرئيسي)، بنفس باقي الحقول.
 */
export default function AssetUploader({ label, kind, value, onChange, hint, previewClassName }) {
  const inputRef = useRef(null)
  const [isUploading, setIsUploading] = useState(false)

  async function handleFileChange(e) {
    const file = e.target.files?.[0]
    if (!file) return

    setIsUploading(true)
    try {
      const url = await uploadStoreAsset(kind, file, value)
      onChange(url)
    } catch (err) {
      alert(err.message)
    } finally {
      setIsUploading(false)
      e.target.value = ''
    }
  }

  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium">{label}</label>
      <div className="flex items-center gap-3">
        <ImageWithFallback src={value} alt={label} className={previewClassName ?? 'size-16 rounded-[var(--radius-sm)]'} />

        <div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isUploading}
            className="inline-flex items-center gap-2 rounded-[3px] border border-[var(--color-border)] px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-text)] disabled:opacity-50"
          >
            {isUploading ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" strokeWidth={1.8} />}
            {isUploading ? 'جارٍ الرفع...' : 'رفع صورة'}
          </button>
          {hint && <p className="mt-1 text-xs text-[var(--color-text-muted)]">{hint}</p>}
        </div>

        <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon" onChange={handleFileChange} className="hidden" />
      </div>
    </div>
  )
}
