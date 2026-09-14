import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, Package, Plus, Search, SquarePen, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import Toggle from '@/components/ui/Toggle'
import ImageWithFallback from '@/components/common/ImageWithFallback'
import { useStoreConfig } from '@/context/StoreConfigContext'
import {
  listProducts, getAllCategoriesForAdmin, toggleProductFlag, deleteProduct,
} from '@/services/adminProductsService'
import { formatPrice } from '@/utils/formatPrice'

/**
 * AdminProducts — قائمة المنتجات في لوحة التحكم (PHASE 12، الجزء 1/3).
 * بحث + فلترة بالصنف + تبديل نشط/مميز مباشرة + حذف بتأكيد. نموذج
 * الإضافة/التعديل نفسه هيُبنى في الجزء 2/3.
 */
export default function AdminProducts() {
  const { currency } = useStoreConfig()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryKey, setRetryKey] = useState(0)
  const [confirmingDeleteId, setConfirmingDeleteId] = useState(null)
  const [busyId, setBusyId] = useState(null)

  useEffect(() => {
    getAllCategoriesForAdmin().then(setCategories)
  }, [])

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)

    listProducts({ search, categoryId })
      .then((res) => {
        if (!cancelled) setProducts(res)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل المنتجات')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [search, categoryId, retryKey])

  async function handleToggle(id, field, value) {
    setBusyId(id)
    try {
      await toggleProductFlag(id, field, value)
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, [field === 'is_active' ? 'isActive' : 'isFeatured']: value } : p)))
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(id) {
    setBusyId(id)
    try {
      await deleteProduct(id)
      setProducts((prev) => prev.filter((p) => p.id !== id))
      toast.success('تم حذف المنتج')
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
        <h1 className="font-[var(--font-heading)] text-2xl font-semibold">المنتجات</h1>
        <Button as={Link} to="/admin/products/new" variant="primary" size="md">
          <Plus className="size-4" strokeWidth={2} />
          إضافة منتج
        </Button>
      </div>

      {/* أدوات الفلترة */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--color-text-muted)]" strokeWidth={1.7} />
          <input
            type="text"
            placeholder="ابحث بالاسم..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-[3px] border border-[var(--color-border)] bg-[var(--color-bg)] ps-9 pe-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]"
          />
        </div>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="h-10 rounded-[3px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]"
        >
          <option value="">كل الأصناف</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </div>

      {error && (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <AlertCircle className="size-10 text-[var(--color-danger)]" strokeWidth={1.4} />
          <p className="font-medium">{error}</p>
          <Button variant="outline" size="sm" onClick={() => setRetryKey((k) => k + 1)}>
            إعادة المحاولة
          </Button>
        </div>
      )}

      {!error && isLoading && (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-bg)]" />
          ))}
        </div>
      )}

      {!error && !isLoading && products.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <Package className="size-10 text-[var(--color-text-muted)]" strokeWidth={1.4} />
          <p className="font-medium">لا توجد منتجات مطابقة</p>
        </div>
      )}

      {!error && !isLoading && products.length > 0 && (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)]">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-start text-xs text-[var(--color-text-muted)]">
                <th className="p-3 font-medium">المنتج</th>
                <th className="p-3 font-medium">الصنف</th>
                <th className="p-3 font-medium">السعر</th>
                <th className="p-3 font-medium">المخزون</th>
                <th className="p-3 font-medium">مميز</th>
                <th className="p-3 font-medium">نشط</th>
                <th className="p-3 font-medium">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id} className="border-b border-[var(--color-border)] last:border-0">
                  <td className="p-3">
                    <div className="flex items-center gap-3">
                      <ImageWithFallback src={product.image} alt={product.name} className="size-11 shrink-0 rounded-[var(--radius-sm)]" />
                      <div className="min-w-0">
                        <p className="truncate font-medium">{product.name}</p>
                        {product.isNew && <Badge tone="dark" className="mt-1">جديد</Badge>}
                      </div>
                    </div>
                  </td>
                  <td className="p-3 text-[var(--color-text-muted)]">{product.categoryName}</td>
                  <td className="p-3">
                    <span className="font-medium">{formatPrice(product.price, currency)}</span>
                    {product.oldPrice && (
                      <span className="ms-1.5 text-xs text-[var(--color-text-muted)] line-through">
                        {formatPrice(product.oldPrice, currency)}
                      </span>
                    )}
                  </td>
                  <td className="p-3">
                    <span className={product.totalStock === 0 ? 'text-[var(--color-danger)]' : ''}>
                      {product.totalStock}
                    </span>
                  </td>
                  <td className="p-3">
                    <Toggle
                      checked={product.isFeatured}
                      disabled={busyId === product.id}
                      onChange={(v) => handleToggle(product.id, 'is_featured', v)}
                      label="مميز"
                    />
                  </td>
                  <td className="p-3">
                    <Toggle
                      checked={product.isActive}
                      disabled={busyId === product.id}
                      onChange={(v) => handleToggle(product.id, 'is_active', v)}
                      label="نشط"
                    />
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-1">
                      <Link
                        to={`/admin/products/${product.id}/edit`}
                        aria-label="تعديل"
                        className="inline-flex size-8 items-center justify-center rounded-[3px] text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]"
                      >
                        <SquarePen className="size-4" strokeWidth={1.7} />
                      </Link>

                      {confirmingDeleteId === product.id ? (
                        <div className="flex items-center gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => handleDelete(product.id)}
                            disabled={busyId === product.id}
                            className="font-medium text-[var(--color-danger)] hover:underline"
                          >
                            تأكيد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingDeleteId(null)}
                            className="text-[var(--color-text-muted)] hover:underline"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingDeleteId(product.id)}
                          aria-label="حذف"
                          className="inline-flex size-8 items-center justify-center rounded-[3px] text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-danger)]"
                        >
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
