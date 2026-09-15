import { useEffect, useState } from 'react'
import { AlertCircle, Plus, SquarePen, Ticket, Trash2, X } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '@/components/ui/Button'
import Toggle from '@/components/ui/Toggle'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { listCoupons, saveCoupon, toggleCouponActive, deleteCoupon } from '@/services/adminCouponsService'
import { formatPrice } from '@/utils/formatPrice'

const inputClass =
  'h-10 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-2.5 text-sm outline-none focus-visible:border-[var(--color-secondary)]'

const EMPTY_FORM = { code: '', type: 'percentage', value: '', minOrderAmount: '', usageLimit: '', expiresAt: '', isActive: true }

/**
 * AdminCoupons — إدارة الكوبونات (PHASE 14، الجزء 2/2). فورم
 * إضافة/تعديل قابل للطي في نفس الصفحة (كيان بسيط لا يحتاج صفحة
 * منفصلة زي المنتجات)، وجدول بكل الكوبونات.
 */
export default function AdminCoupons() {
  const { currency } = useStoreConfig()
  const [coupons, setCoupons] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryKey, setRetryKey] = useState(0)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formErrors, setFormErrors] = useState({})
  const [isSaving, setIsSaving] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [confirmingDeleteId, setConfirmingDeleteId] = useState(null)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)

    listCoupons()
      .then((res) => {
        if (!cancelled) setCoupons(res)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل الكوبونات')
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
    setFormErrors({})
    setIsFormOpen(true)
  }

  function openEditForm(coupon) {
    setEditingId(coupon.id)
    setForm({
      code: coupon.code,
      type: coupon.type,
      value: coupon.value,
      minOrderAmount: coupon.min_order_amount || '',
      usageLimit: coupon.usage_limit ?? '',
      expiresAt: coupon.expires_at ? coupon.expires_at.slice(0, 10) : '',
      isActive: coupon.is_active,
    })
    setFormErrors({})
    setIsFormOpen(true)
  }

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function validate() {
    const next = {}
    if (!form.code.trim()) next.code = 'كود الكوبون مطلوب'
    if (!form.value || Number(form.value) <= 0) next.value = 'القيمة مطلوبة ويجب أن تكون أكبر من صفر'
    if (form.type === 'percentage' && Number(form.value) > 100) next.value = 'نسبة الخصم لا يمكن أن تتجاوز 100٪'
    setFormErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!validate()) return

    setIsSaving(true)
    try {
      await saveCoupon({
        id: editingId,
        coupon: {
          code: form.code,
          type: form.type,
          value: Number(form.value),
          min_order_amount: form.minOrderAmount ? Number(form.minOrderAmount) : 0,
          usage_limit: form.usageLimit ? Number(form.usageLimit) : null,
          expires_at: form.expiresAt || null,
          is_active: form.isActive,
        },
      })
      toast.success(editingId ? 'تم حفظ التعديلات' : 'تم إنشاء الكوبون')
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
      await toggleCouponActive(id, value)
      setCoupons((prev) => prev.map((c) => (c.id === id ? { ...c, is_active: value } : c)))
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(id) {
    setBusyId(id)
    try {
      await deleteCoupon(id)
      setCoupons((prev) => prev.filter((c) => c.id !== id))
      toast.success('تم حذف الكوبون')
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
        <h1 className="font-[var(--font-heading)] text-2xl font-semibold">الكوبونات</h1>
        {!isFormOpen && (
          <Button variant="primary" size="md" onClick={openCreateForm}>
            <Plus className="size-4" strokeWidth={2} />
            إضافة كوبون
          </Button>
        )}
      </div>

      {isFormOpen && (
        <form onSubmit={handleSubmit} noValidate className="space-y-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">{editingId ? 'تعديل كوبون' : 'كوبون جديد'}</h2>
            <button type="button" onClick={() => setIsFormOpen(false)} aria-label="إغلاق" className="text-[var(--color-text-muted)]">
              <X className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">الكود</label>
              <input dir="ltr" value={form.code} onChange={(e) => updateField('code', e.target.value)} placeholder="SALE20" className={inputClass + ' text-start'} />
              {formErrors.code && <p className="mt-1 text-xs text-[var(--color-danger)]">{formErrors.code}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">نوع الخصم</label>
              <select value={form.type} onChange={(e) => updateField('type', e.target.value)} className={inputClass}>
                <option value="percentage">نسبة مئوية (%)</option>
                <option value="fixed">مبلغ ثابت ({currency})</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                قيمة الخصم {form.type === 'percentage' ? '(%)' : `(${currency})`}
              </label>
              <input type="number" min="0" step="0.01" value={form.value} onChange={(e) => updateField('value', e.target.value)} className={inputClass} />
              {formErrors.value && <p className="mt-1 text-xs text-[var(--color-danger)]">{formErrors.value}</p>}
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                حد أدنى للطلب <span className="text-[var(--color-text-muted)]">(اختياري)</span>
              </label>
              <input type="number" min="0" value={form.minOrderAmount} onChange={(e) => updateField('minOrderAmount', e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                حد الاستخدام <span className="text-[var(--color-text-muted)]">(فارغ = بلا حد)</span>
              </label>
              <input type="number" min="1" value={form.usageLimit} onChange={(e) => updateField('usageLimit', e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                تاريخ الانتهاء <span className="text-[var(--color-text-muted)]">(اختياري)</span>
              </label>
              <input type="date" value={form.expiresAt} onChange={(e) => updateField('expiresAt', e.target.value)} className={inputClass} />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm">
            <Toggle checked={form.isActive} onChange={(v) => updateField('isActive', v)} label="نشط" />
            نشط
          </label>

          <div className="flex items-center gap-3 pt-1">
            <Button type="submit" variant="primary" size="md" isLoading={isSaving}>
              {editingId ? 'حفظ التعديلات' : 'إنشاء الكوبون'}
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
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-14 animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-bg)]" />
          ))}
        </div>
      )}

      {!error && !isLoading && coupons.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <Ticket className="size-10 text-[var(--color-text-muted)]" strokeWidth={1.4} />
          <p className="font-medium">لا توجد كوبونات بعد</p>
        </div>
      )}

      {!error && !isLoading && coupons.length > 0 && (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)]">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-start text-xs text-[var(--color-text-muted)]">
                <th className="p-3 font-medium">الكود</th>
                <th className="p-3 font-medium">الخصم</th>
                <th className="p-3 font-medium">الاستخدام</th>
                <th className="p-3 font-medium">الانتهاء</th>
                <th className="p-3 font-medium">نشط</th>
                <th className="p-3 font-medium">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {coupons.map((c) => {
                const isExpired = c.expires_at && new Date(c.expires_at) < new Date()
                return (
                  <tr key={c.id} className="border-b border-[var(--color-border)] last:border-0">
                    <td className="p-3 font-medium" dir="ltr">{c.code}</td>
                    <td className="p-3">{c.type === 'percentage' ? `${c.value}٪` : formatPrice(c.value, currency)}</td>
                    <td className="p-3 text-[var(--color-text-muted)]">{c.times_used} / {c.usage_limit ?? '∞'}</td>
                    <td className={isExpired ? 'p-3 text-[var(--color-danger)]' : 'p-3 text-[var(--color-text-muted)]'}>
                      {c.expires_at ? new Date(c.expires_at).toLocaleDateString('ar-EG') : '—'}
                    </td>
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
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
