import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ShoppingBag, Truck, Wallet } from 'lucide-react'
import toast from 'react-hot-toast'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import Seo from '@/components/common/Seo'
import { useCart } from '@/context/CartContext'
import { useAuth } from '@/context/AuthContext'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { createOrder } from '@/services/ordersService'
import { EGYPT_GOVERNORATES } from '@/lib/egyptGovernorates'
import { formatPrice } from '@/utils/formatPrice'

const inputClass =
  'h-11 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]'

const PHONE_REGEX = /^01[0125][0-9]{8}$/

/**
 * Checkout — صفحة إتمام الطلب (PHASE 10، الجزء 1/2).
 *
 * الدفع عند الاستلام (COD) هو الطريقة الوحيدة المتاحة حاليًا — عمود
 * payment_method في جدول orders جاهز أصلًا لإضافة "دفع إلكتروني"
 * لاحقًا دون أي تعديل على بنية الجدول (راجع supabase/schema.sql).
 * يدعم الزائر غير المسجَّل (Guest Checkout) والمستخدم المسجَّل معًا.
 */
export default function Checkout() {
  const { items, subtotal, totalSavings, clearCart } = useCart()
  const { user, isAuthenticated } = useAuth()
  const { currency, getShippingFee } = useStoreConfig()

  const [form, setForm] = useState({
    name: user?.name ?? '',
    phone: user?.phone ?? '',
    email: user?.email ?? '',
    governorate: '',
    address: '',
    notes: '',
  })
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [placedOrder, setPlacedOrder] = useState(null)

  // الشحن بيتحدد حسب المحافظة المختارة — قبل ما يختارها مفيش رقم شحن بعد
  const governorateShipping = getShippingFee(form.governorate)
  const total = subtotal + (governorateShipping ?? 0)

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  function validate() {
    const next = {}
    if (!form.name.trim()) next.name = 'الاسم مطلوب'
    if (!PHONE_REGEX.test(form.phone.trim())) next.phone = 'رقم هاتف مصري غير صحيح (مثال: 01012345678)'
    if (!form.governorate) next.governorate = 'اختاري المحافظة'
    if (!form.address.trim() || form.address.trim().length < 8) next.address = 'اكتبي عنوانًا تفصيليًا (شارع، رقم عقار...)'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!validate()) return

    setIsSubmitting(true)
    try {
      const order = await createOrder({ customer: form, items })
      setPlacedOrder(order)
      await clearCart()
      toast.success('تم استلام طلبك بنجاح')
    } catch (err) {
      toast.error(err.message || 'حدث خطأ أثناء إرسال الطلب')
    } finally {
      setIsSubmitting(false)
    }
  }

  // شاشة التأكيد بعد نجاح الطلب
  if (placedOrder) {
    return (
      <Container className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <Seo title="تم استلام الطلب" noIndex />
        <CheckCircle2 className="size-12 text-[var(--color-success)]" strokeWidth={1.4} />
        <h1 className="font-[var(--font-heading)] text-2xl font-semibold">تم استلام طلبك بنجاح</h1>
        <p className="text-[var(--color-text-muted)]">
          رقم الطلب: <span className="font-medium text-[var(--color-text)]">{placedOrder.order_number}</span>
        </p>
        <p className="max-w-sm text-sm text-[var(--color-text-muted)]">
          هنتواصل معاكِ على رقم الهاتف لتأكيد الطلب قبل الشحن. الدفع عند الاستلام.
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
          <Button as={Link} to="/products" variant="outline" size="md">
            متابعة التسوق
          </Button>
          {isAuthenticated && (
            <Button as={Link} to="/orders" variant="primary" size="md">
              عرض طلباتي
            </Button>
          )}
        </div>
      </Container>
    )
  }

  if (items.length === 0) {
    return (
      <Container className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <Seo title="إتمام الطلب" noIndex />
        <ShoppingBag className="size-10 text-[var(--color-text-muted)]" strokeWidth={1.4} />
        <p className="font-medium text-[var(--color-text)]">سلتك فاضية</p>
        <p className="max-w-xs text-sm text-[var(--color-text-muted)]">
          ضيفي منتجات للسلة الأول عشان تقدري تكملي الطلب.
        </p>
        <Button as={Link} to="/products" variant="primary" size="md" className="mt-2">
          تصفّحي المنتجات
        </Button>
      </Container>
    )
  }

  return (
    <div className="py-8 sm:py-12">
      <Seo title="إتمام الطلب" noIndex />
      <Container>
        <h1 className="mb-8 font-[var(--font-heading)] text-2xl font-semibold sm:text-3xl">إتمام الطلب</h1>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-3 lg:gap-14">
          {/* نموذج بيانات الشحن */}
          <form id="checkout-form" onSubmit={handleSubmit} className="space-y-5 lg:col-span-2" noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className="mb-1.5 block text-sm font-medium">الاسم بالكامل</label>
                <input
                  id="name"
                  value={form.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  className={inputClass}
                />
                {errors.name && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.name}</p>}
              </div>
              <div>
                <label htmlFor="phone" className="mb-1.5 block text-sm font-medium">رقم الهاتف</label>
                <input
                  id="phone"
                  type="tel"
                  dir="ltr"
                  placeholder="01012345678"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  className={inputClass}
                />
                {errors.phone && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.phone}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">
                البريد الإلكتروني <span className="text-[var(--color-text-muted)]">(اختياري)</span>
              </label>
              <input
                id="email"
                type="email"
                value={form.email}
                onChange={(e) => updateField('email', e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="governorate" className="mb-1.5 block text-sm font-medium">المحافظة</label>
              <select
                id="governorate"
                value={form.governorate}
                onChange={(e) => updateField('governorate', e.target.value)}
                className={inputClass}
              >
                <option value="">اختاري المحافظة</option>
                {EGYPT_GOVERNORATES.map((gov) => (
                  <option key={gov} value={gov}>{gov}</option>
                ))}
              </select>
              {errors.governorate && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.governorate}</p>}
            </div>

            <div>
              <label htmlFor="address" className="mb-1.5 block text-sm font-medium">العنوان بالتفصيل</label>
              <textarea
                id="address"
                rows={3}
                placeholder="الحي، الشارع، رقم العقار، علامة مميزة..."
                value={form.address}
                onChange={(e) => updateField('address', e.target.value)}
                className={inputClass + ' h-auto resize-none py-2.5'}
              />
              {errors.address && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.address}</p>}
            </div>

            <div>
              <label htmlFor="notes" className="mb-1.5 block text-sm font-medium">
                ملاحظات على الطلب <span className="text-[var(--color-text-muted)]">(اختياري)</span>
              </label>
              <textarea
                id="notes"
                rows={2}
                placeholder="مواعيد استلام مفضّلة، تفاصيل إضافية..."
                value={form.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                className={inputClass + ' h-auto resize-none py-2.5'}
              />
            </div>

            {/* طريقة الدفع */}
            <div>
              <p className="mb-2 text-sm font-medium">طريقة الدفع</p>
              <div className="space-y-2">
                <label className="flex cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] border border-[var(--color-text)] bg-[var(--color-surface)] p-3.5">
                  <input type="radio" name="payment" checked readOnly className="accent-[var(--color-text)]" />
                  <Wallet className="size-4 text-[var(--color-text)]" strokeWidth={1.7} />
                  <span className="text-sm font-medium">الدفع عند الاستلام (COD)</span>
                </label>
                <label className="flex items-center gap-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] p-3.5 opacity-50">
                  <input type="radio" name="payment" disabled />
                  <Truck className="size-4" strokeWidth={1.7} />
                  <span className="text-sm">الدفع الإلكتروني — قريبًا</span>
                </label>
              </div>
            </div>

            <Button type="submit" variant="primary" size="lg" isLoading={isSubmitting} className="w-full lg:hidden">
              تأكيد الطلب — {formatPrice(total, currency)}
            </Button>
          </form>

          {/* ملخص الطلب */}
          <div className="h-fit rounded-[var(--radius-md)] border border-[var(--color-border)] p-6">
            <h2 className="mb-4 font-medium">ملخص الطلب ({items.length})</h2>

            <ul className="max-h-64 space-y-2 overflow-y-auto border-b border-[var(--color-border)] pb-4 text-sm">
              {items.map((item) => (
                <li key={item.key} className="flex items-center justify-between gap-2">
                  <span className="text-[var(--color-text-muted)]">
                    {item.name} × {item.quantity}
                  </span>
                  <span className="shrink-0">{formatPrice(item.price * item.quantity, currency)}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-text-muted)]">المجموع الفرعي</span>
                <span>{formatPrice(subtotal, currency)}</span>
              </div>
              {totalSavings > 0 && (
                <div className="flex items-center justify-between text-[var(--color-success)]">
                  <span>توفير</span>
                  <span>- {formatPrice(totalSavings, currency)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-text-muted)]">الشحن</span>
                <span>
                  {governorateShipping == null
                    ? 'اختاري المحافظة'
                    : formatPrice(governorateShipping, currency)}
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[var(--color-border)] pt-4 text-base font-semibold">
              <span>الإجمالي</span>
              <span>{formatPrice(total, currency)}</span>
            </div>

            <Button
              type="submit"
              form="checkout-form"
              variant="primary"
              size="lg"
              isLoading={isSubmitting}
              className="mt-6 hidden w-full lg:flex"
            >
              تأكيد الطلب
            </Button>
          </div>
        </div>
      </Container>
    </div>
  )
}
