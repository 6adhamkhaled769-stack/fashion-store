import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import ImageWithFallback from '@/components/common/ImageWithFallback'
import { uploadAndAttachImage, deleteImage, reorderImages } from '@/services/productImagesService'

/**
 * ImagesEditor — رفع صور المنتج (PHASE 12، الجزء 3/3). كل صورة
 * تُرفع وتُحذف فورًا (مش مرتبطة بزر "حفظ" الفورم)، حتى تبقى تجربة
 * الرفع واضحة وفورية النتيجة، وحتى لا نفقد صورة مرفوعة لو الأدمن
 * غيّر رأيه قبل حفظ باقي الفورم.
 *
 * الصورة الأولى (sort_order = 0) هي صورة الغلاف المستخدَمة في كروت
 * المنتج بالمتجر وجدول لوحة التحكم.
 */
export default function ImagesEditor({ productId, images, onChange }) {
  const fileInputRef = useRef(null)
  const [isUploading, setIsUploading] = useState(false)
  const [busyId, setBusyId] = useState(null)

  async function handleFilesSelected(e) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = '' // يسمح برفع نفس الملف تاني لو اتشال بالغلط
    if (files.length === 0) return

    setIsUploading(true)
    let currentCount = images.length
    for (const file of files) {
      try {
        const uploaded = await uploadAndAttachImage(productId, file, currentCount)
        onChange((prev) => [...prev, uploaded])
        currentCount += 1
      } catch (err) {
        toast.error(err.message)
      }
    }
    setIsUploading(false)
  }

  async function handleDelete(image) {
    setBusyId(image.id)
    try {
      await deleteImage(image.id, image.url)
      onChange((prev) => prev.filter((img) => img.id !== image.id))
      toast.success('تم حذف الصورة')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  function move(index, direction) {
    const nextIndex = index + direction
    if (nextIndex < 0 || nextIndex >= images.length) return

    const reordered = [...images]
    ;[reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]]
    onChange(() => reordered)
    reorderImages(reordered)
  }

  return (
    <div>
      <p className="mb-2 text-sm font-medium">صور المنتج</p>

      {images.length === 0 && !isUploading ? (
        <p className="mb-3 text-xs text-[var(--color-text-muted)]">
          لسه مفيش صور. الصورة الأولى بتتحط هتبقى صورة الغلاف في المتجر.
        </p>
      ) : (
        <div className="mb-3 grid grid-cols-3 gap-3 sm:grid-cols-4">
          {images.map((image, index) => (
            <div key={image.id} className="group relative">
              <ImageWithFallback src={image.url} alt="" className="aspect-square w-full rounded-[var(--radius-sm)]" />
              {index === 0 && (
                <span className="absolute start-1.5 top-1.5 rounded-[3px] bg-[var(--color-primary)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-primary-foreground)]">
                  الغلاف
                </span>
              )}

              <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label="تحريك لليمين"
                    className="inline-flex size-6 items-center justify-center rounded-full bg-[var(--color-bg)]/90 text-[var(--color-text)] disabled:opacity-30"
                  >
                    <ArrowRight className="size-3" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === images.length - 1}
                    aria-label="تحريك لليسار"
                    className="inline-flex size-6 items-center justify-center rounded-full bg-[var(--color-bg)]/90 text-[var(--color-text)] disabled:opacity-30"
                  >
                    <ArrowLeft className="size-3" strokeWidth={2} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(image)}
                  disabled={busyId === image.id}
                  aria-label="حذف الصورة"
                  className="inline-flex size-6 items-center justify-center rounded-full bg-[var(--color-bg)]/90 text-[var(--color-danger)]"
                >
                  {busyId === image.id ? <Loader2 className="size-3 animate-spin" /> : <Trash2 className="size-3" strokeWidth={2} />}
                </button>
              </div>
            </div>
          ))}

          {isUploading && (
            <div className="flex aspect-square items-center justify-center rounded-[var(--radius-sm)] border border-dashed border-[var(--color-border)]">
              <Loader2 className="size-5 animate-spin text-[var(--color-text-muted)]" />
            </div>
          )}
        </div>
      )}

      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={handleFilesSelected} />
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        disabled={isUploading}
        className="inline-flex items-center gap-1.5 rounded-[3px] border border-[var(--color-border)] px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:border-[var(--color-text)] disabled:opacity-50"
      >
        <ImagePlus className="size-3.5" strokeWidth={1.8} />
        {isUploading ? 'جارٍ الرفع...' : 'إضافة صور'}
      </button>
      <p className="mt-1.5 text-[11px] text-[var(--color-text-muted)]">JPG أو PNG أو WEBP — حتى 5 ميجابايت لكل صورة</p>
    </div>
  )
}
