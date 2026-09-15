import { useEffect, useState } from 'react'
import { AlertCircle, Layers, Plus, SquarePen, Trash2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '@/components/ui/Button'
import Toggle from '@/components/ui/Toggle'
import ImageWithFallback from '@/components/common/ImageWithFallback'
import { slugify } from '@/services/adminProductsService'
import {
  listCategories, saveCategory, toggleCategoryActive, deleteCategory, uploadCategoryImage,
} from '@/services/adminCategoriesService'

const inputClass =
  'h-10 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-2.5 text-sm outline-none focus-visible:border-[var(--color-secondary)]'

const EMPTY_FORM = { name: '', slug: '', imageUrl: '', isActive: true }

/**
 * AdminCategories — إدارة الأصناف (كان مفقودًا من الخطة الأصلية،
 * اتكمّل هنا). فورم قابل للطي + جدول، بنفس نمط صفحة الكوبونات.
 */
export default function AdminCategories() {
  const [categories, setCategories] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryKey, setRetryKey] = useState(0)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [slugEdited, setSlugEdited] = useState(false)
  const [formErrors, setFormErrors] = useState({})
  const [isSaving, setIsSaving] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [confirmingDeleteId, setConfirmingDeleteId] = useState(null)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)

    listCategories()
      .then((res) => {
        if (!cancelled) setCategories(res)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل الأصناف')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [retryKey])

  function openCreateForm() {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setSlugEdited(false)
    setFormErrors({})
    setIsFormOpen(true)
  }

  function openEditForm(cat) {
    setEditingId(cat.id)
    setForm({ name: cat.name, slug: cat.slug, imageUrl: cat.image_url || '', isActive: cat.is_active })
    setSlugEdited(true)
    setFormErrors({})
    setIsFormOpen(true)
  }

  function updateField(field, value) {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'name' && !slugEdited) next.slug = slugify(value)
      return next
    })
  }

  async function handleImageChange(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setIsUploading(true)
    try {
      const url = await uploadCategoryImage(file, form.imageUrl)
      updateField('imageUrl', url)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsUploading(false)
      e.target.value = ''
    }
  }

  function validate() {
    const next = {}
    if (!form.name.trim()) next.name = 'اسم الصنف مطلوب'
    if (!form.slug.trim()) next.slug = 'الرابط (slug) مطلوب'
    setFormErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!validate()) return

    setIsSaving(true)
    try {
      await saveCategory({
        id: editingId,
        category: {
          name: form.name.trim(),
          slug: form.slug.trim(),
          image_url: form.imageUrl || null,
          is_active: form.isActive,
        },
      })
      toast.success(editingId ? 'تم حفظ التعديلات' : 'تم إنشاء الصنف')
      setIsFormOpen(false)
      setRetryKey((k) => k + 1)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsSaving(false)
    }
  }

  async function handleToggle(id, value) {
    setBusyId(id)
    try {
      await toggleCategoryActive(id, value)
      setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, is_active: value } : c)))
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(id) {
    setBusyId(id)
    try {
      await deleteCategory(id)
      setCategories((prev) => prev.filter((c) => c.id !== id))
      toast.success('تم حذف الصنف')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
      setConfirmingDeleteId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-[var(--font-heading)] text-2xl font-semibold">الأصناف</h1>
        {!isFormOpen && (
          <Button variant="primary" size="md" onClick={openCreateForm}>
            <Plus className="size-4" strokeWidth={2} />
            إضافة صنف
          </Button>
        )}
      </div>

      {isFormOpen && (
        <form onSubmit={handleSubmit} noValidate className="space-y-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">{editingId ? 'تعديل صنف' : 'صنف جديد'}</h2>
            <button type="button" onClick={() => setIsFormOpen(false)} aria-label="إغلاق" className="text-[var(--color-text-muted)]">
              <X className="size-4" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <ImageWithFallback src={form.imageUrl} alt={form.name} className="size-16 shrink-0 rounded-[var(--radius-sm)]" />
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-[3px] border border-[var(--color-border)] px-3 py-2 text-xs font-medium hover:border-[var(--color-text)]">
              {isUploading ? 'جارٍ الرفع...' : 'رفع صورة'}
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImageChange} disabled={isUploading} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">اسم الصنف</label>
              <input value={form.name} onChange={(e) => updateField('name', e.target.value)} className={inputClass} />
              {formErrors.name && <p className="mt-1 text-xs text-[var(--color-danger)]">{formErrors.name}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">الرابط (slug)</label>
              <input
                dir="ltr"
                value={form.slug}
                onChange={(e) => {
                  setSlugEdited(true)
                  updateField('slug', e.target.value)
                }}
                className={inputClass + ' text-start'}
              />
              {formErrors.slug && <p className="mt-1 text-xs text-[var(--color-danger)]">{formErrors.slug}</p>}
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm">
            <Toggle checked={form.isActive} onChange={(v) => updateField('isActive', v)} label="نشط" />
            نشط (ظاهر في المتجر)
          </label>

          <div className="flex items-center gap-3 pt-1">
            <Button type="submit" variant="primary" size="md" isLoading={isSaving}>
              {editingId ? 'حفظ التعديلات' : 'إنشاء الصنف'}
            </Button>
            <Button type="button" variant="ghost" size="md" onClick={() => setIsFormOpen(false)}>إلغاء</Button>
          </div>
        </form>
      )}

      {error && (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <AlertCircle className="size-10 text-[var(--color-danger)]" strokeWidth={1.4} />
          <p className="font-medium">{error}</p>
          <Button variant="outline" size="sm" onClick={() => setRetryKey((k) => k + 1)}>إعادة المحاولة</Button>
        </div>
      )}

      {!error && isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-bg)]" />
          ))}
        </div>
      )}

      {!error && !isLoading && categories.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <Layers className="size-10 text-[var(--color-text-muted)]" strokeWidth={1.4} />
          <p className="font-medium">لا توجد أصناف بعد</p>
        </div>
      )}

      {!error && !isLoading && categories.length > 0 && (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)]">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-start text-xs text-[var(--color-text-muted)]">
                <th className="p-3 font-medium">الصنف</th>
                <th className="p-3 font-medium">الرابط</th>
                <th className="p-3 font-medium">نشط</th>
                <th className="p-3 font-medium">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id} className="border-b border-[var(--color-border)] last:border-0">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <ImageWithFallback src={c.image_url} alt={c.name} className="size-10 shrink-0 rounded-[var(--radius-sm)]" />
                      <span className="font-medium">{c.name}</span>
                    </div>
                  </td>
                  <td className="p-3 text-[var(--color-text-muted)]" dir="ltr">{c.slug}</td>
                  <td className="p-3">
                    <Toggle checked={c.is_active} disabled={busyId === c.id} onChange={(v) => handleToggle(c.id, v)} label="نشط" />
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => openEditForm(c)} aria-label="تعديل" className="inline-flex size-8 items-center justify-center rounded-[3px] text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]">
                        <SquarePen className="size-4" strokeWidth={1.7} />
                      </button>
                      {confirmingDeleteId === c.id ? (
                        <div className="flex items-center gap-1.5 text-xs">
                          <button type="button" onClick={() => handleDelete(c.id)} disabled={busyId === c.id} className="font-medium text-[var(--color-danger)] hover:underline">تأكيد</button>
                          <button type="button" onClick={() => setConfirmingDeleteId(null)} className="text-[var(--color-text-muted)] hover:underline">إلغاء</button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => setConfirmingDeleteId(c.id)} aria-label="حذف" className="inline-flex size-8 items-center justify-center rounded-[3px] text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-danger)]">
                          <Trash2 className="size-4" strokeWidth={1.7} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
