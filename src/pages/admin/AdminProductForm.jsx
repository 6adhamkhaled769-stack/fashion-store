import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '@/components/ui/Button'
import Toggle from '@/components/ui/Toggle'
import VariantsEditor from '@/components/admin/VariantsEditor'
import ImagesEditor from '@/components/admin/ImagesEditor'
import {
  getAllCategoriesForAdmin, getProductForEdit, saveProduct, slugify,
} from '@/services/adminProductsService'
import { getProductImages } from '@/services/productImagesService'

const inputClass =
  'h-11 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]'

const EMPTY_FORM = {
  name: '',
  slug: '',
  categoryId: '',
  price: '',
  oldPrice: '',
  description: '',
  isFeatured: false,
  isNew: false,
  isActive: true,
  isDemo: false,
}

/**
 * AdminProductForm — إضافة/تعديل منتج (PHASE 12، الجزء 3/3، مكتملة).
 * رفع الصور فعلي عبر Supabase Storage (ImagesEditor) — متاح فقط بعد
 * حفظ بيانات المنتج الأساسية أول مرة (المنتج الجديد يُحفظ، ثم تُفتح
 * الصفحة تلقائيًا في وضع التعديل لإضافة الصور).
 */
export default function AdminProductForm() {
  const { id } = useParams()
  const isEditMode = Boolean(id)
  const navigate = useNavigate()

  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [variants, setVariants] = useState([{ key: 'initial', size: 'مقاس واحد', colorName: '', colorHex: '', sku: '', stock: 0 }])
  const [images, setImages] = useState([])
  const [slugEdited, setSlugEdited] = useState(false)
  const [errors, setErrors] = useState({})
  const [isLoading, setIsLoading] = useState(isEditMode)
  const [loadError, setLoadError] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    getAllCategoriesForAdmin().then(setCategories)
  }, [])

  useEffect(() => {
    if (!isEditMode) return
    let cancelled = false
    setIsLoading(true)
    setLoadError(null)

    getProductForEdit(id)
      .then((data) => {
        if (cancelled) return
        if (!data) {
          setLoadError('المنتج غير موجود')
          return
        }
        setForm({
          name: data.name,
          slug: data.slug,
          categoryId: data.category_id ?? '',
          price: data.price,
          oldPrice: data.old_price ?? '',
          description: data.description ?? '',
          isFeatured: data.is_featured,
          isNew: data.is_new,
          isActive: data.is_active,
          isDemo: Boolean(data.is_demo),
        })
        setSlugEdited(true)
        setVariants(
          data.product_variants.length
            ? data.product_variants.map((v) => ({ id: v.id, size: v.size ?? '', colorName: v.color_name ?? '', colorHex: v.color_hex ?? '', sku: v.sku ?? '', stock: v.stock }))
            : [{ key: 'initial', size: 'مقاس واحد', colorName: '', colorHex: '', sku: '', stock: 0 }]
        )
        getProductImages(id).then((imgs) => {
          if (!cancelled) setImages(imgs)
        })
      })
      .catch(() => setLoadError('تعذّر تحميل بيانات المنتج'))
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [id, isEditMode])

  // ألوان المنتج بتيجي من صفوف المتغيّرات، وهي اللي بتُعرض كخيارات
  // لربط كل صورة بلونها في محرّر الصور (بدون أي تخمين).
  const colorOptions = useMemo(() => {
    const seen = new Map()
    variants.forEach((v) => {
      const name = (v.colorName ?? '').trim()
      if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name)
    })
    return [...seen.values()]
  }, [variants])

  function updateField(field, value) {
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'name' && !slugEdited) next.slug = slugify(value)
      return next
    })
  }

  function validate() {
    const next = {}
    if (!form.name.trim()) next.name = 'اسم المنتج مطلوب'
    if (!form.slug.trim()) next.slug = 'الرابط (slug) مطلوب'
    if (!form.categoryId) next.categoryId = 'اختاري الصنف'
    if (!form.price || Number(form.price) <= 0) next.price = 'السعر مطلوب ويجب أن يكون أكبر من صفر'
    if (form.oldPrice && Number(form.oldPrice) <= Number(form.price)) next.oldPrice = 'السعر قبل الخصم يجب أن يكون أكبر من السعر الحالي'
    if (variants.length === 0 || variants.some((v) => !v.size?.trim())) next.variants = 'أضيفي صفًا واحدًا على الأقل بمقاس محدَّد'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!validate()) return

    setIsSaving(true)
    try {
      const savedId = await saveProduct({
        id: isEditMode ? id : undefined,
        product: {
          name: form.name.trim(),
          slug: form.slug.trim(),
          category_id: form.categoryId,
          price: Number(form.price),
          old_price: form.oldPrice ? Number(form.oldPrice) : null,
          description: form.description.trim() || null,
          is_featured: form.isFeatured,
          is_new: form.isNew,
          is_active: form.isActive,
          is_demo: form.isDemo,
        },
        variants,
      })

      if (isEditMode) {
        toast.success('تم حفظ التعديلات')
        navigate('/admin/products')
      } else {
        toast.success('تم إنشاء المنتج — أضيفي صوره دلوقتي')
        navigate(`/admin/products/${savedId}/edit`, { replace: true })
      }
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="size-6 animate-spin text-[var(--color-text-muted)]" />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <AlertCircle className="size-10 text-[var(--color-danger)]" strokeWidth={1.4} />
        <p className="font-medium">{loadError}</p>
        <Button as={Link} to="/admin/products" variant="outline" size="sm">الرجوع للمنتجات</Button>
      </div>
    )
  }

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 font-[var(--font-heading)] text-2xl font-semibold">
        {isEditMode ? 'تعديل منتج' : 'إضافة منتج جديد'}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div>
          <label htmlFor="name" className="mb-1.5 block text-sm font-medium">اسم المنتج</label>
          <input id="name" value={form.name} onChange={(e) => updateField('name', e.target.value)} className={inputClass} />
          {errors.name && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.name}</p>}
        </div>

        <div>
          <label htmlFor="slug" className="mb-1.5 block text-sm font-medium">الرابط (slug)</label>
          <div className="flex gap-2">
            <input
              id="slug"
              dir="ltr"
              value={form.slug}
              onChange={(e) => {
                setSlugEdited(true)
                updateField('slug', e.target.value)
              }}
              className={inputClass + ' text-start'}
            />
            <button
              type="button"
              title="توليد تلقائي من الاسم"
              onClick={() => {
                setSlugEdited(false)
                updateField('slug', slugify(form.name))
              }}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-[3px] border border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            >
              <RefreshCw className="size-4" strokeWidth={1.7} />
            </button>
          </div>
          {errors.slug && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.slug}</p>}
        </div>

        <div>
          <label htmlFor="categoryId" className="mb-1.5 block text-sm font-medium">الصنف</label>
          <select id="categoryId" value={form.categoryId} onChange={(e) => updateField('categoryId', e.target.value)} className={inputClass}>
            <option value="">اختاري الصنف</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          {errors.categoryId && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.categoryId}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="price" className="mb-1.5 block text-sm font-medium">السعر</label>
            <input id="price" type="number" min="0" step="0.01" value={form.price} onChange={(e) => updateField('price', e.target.value)} className={inputClass} />
            {errors.price && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.price}</p>}
          </div>
          <div>
            <label htmlFor="oldPrice" className="mb-1.5 block text-sm font-medium">
              السعر قبل الخصم <span className="text-[var(--color-text-muted)]">(اختياري)</span>
            </label>
            <input id="oldPrice" type="number" min="0" step="0.01" value={form.oldPrice} onChange={(e) => updateField('oldPrice', e.target.value)} className={inputClass} />
            {errors.oldPrice && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.oldPrice}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="description" className="mb-1.5 block text-sm font-medium">الوصف</label>
          <textarea id="description" rows={4} value={form.description} onChange={(e) => updateField('description', e.target.value)} className={inputClass + ' h-auto resize-none py-2.5'} />
        </div>

        {isEditMode ? (
          <ImagesEditor productId={id} images={images} onChange={setImages} colors={colorOptions} />
        ) : (
          <p className="rounded-[var(--radius-sm)] border border-dashed border-[var(--color-border)] p-4 text-center text-xs text-[var(--color-text-muted)]">
            احفظي بيانات المنتج الأساسية أولًا، وبعدها هتقدري تضيفي الصور.
          </p>
        )}

        <div>
          <VariantsEditor variants={variants} onChange={setVariants} />
          {errors.variants && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.variants}</p>}
        </div>

        <div className="flex flex-wrap gap-6 border-t border-[var(--color-border)] pt-5">
          <label className="flex items-center gap-2.5 text-sm">
            <Toggle checked={form.isActive} onChange={(v) => updateField('isActive', v)} label="نشط" />
            نشط (ظاهر في المتجر)
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <Toggle checked={form.isFeatured} onChange={(v) => updateField('isFeatured', v)} label="مميز" />
            مميز (يظهر في الصفحة الرئيسية)
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <Toggle checked={form.isNew} onChange={(v) => updateField('isNew', v)} label="جديد" />
            وسم "جديد"
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <Toggle checked={form.isDemo} onChange={(v) => updateField('isDemo', v)} label="تجريبي" />
            منتج تجريبي (بيظهر بوسم "تجريبي" ومينفعش يتطلب)
          </label>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <Button type="submit" variant="primary" size="lg" isLoading={isSaving}>
            {isEditMode ? 'حفظ التعديلات' : 'إنشاء المنتج'}
          </Button>
          <Button as={Link} to="/admin/products" variant="ghost" size="lg">إلغاء</Button>
        </div>
      </form>
    </div>
  )
}
