import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ImagePlus, Loader2, MapPin, ShoppingBag, Wallet } from 'lucide-react'
import toast from 'react-hot-toast'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import Seo from '@/components/common/Seo'
import { useCart } from '@/context/CartContext'
import { useAuth } from '@/context/AuthContext'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { createOrder, uploadTransferReceipt } from '@/services/ordersService'
import { findCouponByCode } from '@/services/productsService'
import { EGYPT_GOVERNORATES } from '@/lib/egyptGovernorates'
import { getCitiesForGovernorate, matchCity } from '@/lib/egyptCities'
import { isTransferMethod } from '@/lib/paymentMethods'
import { formatPrice } from '@/utils/formatPrice'
import { formatCoordinates, getCurrentCoordinates, mapsLink, reverseGeocode } from '@/lib/location'

const inputClass =
  'h-11 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]'

const PHONE_REGEX = /^01[0125][0-9]{8}$/

// قيمة اختيار "مدينة تانية" في قائمة المدن — بتفتح خانة كتابة حرّة
const OTHER_CITY = '__other__'

/**
 * Checkout — صفحة إتمام الطلب (PHASE 10، الجزء 1/2).
 *
 * طرق الدفع: الدفع عند الاستلام (COD) دائمًا متاح، وبجانبه الدفع
 * بالتحويل (محفظة إلكترونية / إنستا باي) عند تفعيله من إعدادات
 * المتجر — خيار التحويل لا يظهر للعميل إلا إذا فعّله الأدمن وملأ
 * بيانات التحويل (رقم المحفظة / عنوان إنستا باي) من لوحة التحكم.
 * طلب التحويل يُسجَّل بحالة دفع "بانتظار التأكيد" حتى يطابق الأدمن
 * التحويل يدويًا (راجع lib/paymentMethods.js وقسم 13 في schema.sql).
 * يدعم الزائر غير المسجَّل (Guest Checkout) والمستخدم المسجَّل معًا.
 */
export default function Checkout() {
  const { items, subtotal, totalSavings, clearCart } = useCart()
  const { user, isAuthenticated } = useAuth()
  const { currency, getShippingFee, transfer, contact } = useStoreConfig()

  const [form, setForm] = useState({
    name: user?.name ?? '',
    phone: user?.phone ?? '',
    email: user?.email ?? '',
    governorate: '',
    city: '',
    cityOther: '',
    address: '',
    notes: '',
  })
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [transferReference, setTransferReference] = useState('')
  const [receiptFile, setReceiptFile] = useState(null)
  const [errors, setErrors] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [placedOrder, setPlacedOrder] = useState(null)
  const [isLocating, setIsLocating] = useState(false)
  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState(null)
  const [couponError, setCouponError] = useState(null)
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false)

  // خيارات الدفع بالتحويل تظهر فقط عند تفعيلها وملء بياناتها من لوحة التحكم
  const walletName = transfer?.walletName || 'المحفظة الإلكترونية'
  const paymentOptions = [
    { id: 'cod', label: 'الدفع عند الاستلام (كاش)' },
    transfer?.enabled && transfer?.walletNumber
      ? { id: 'transfer_wallet', label: `تحويل ${walletName}` }
      : null,
    transfer?.enabled && transfer?.instapayHandle
      ? { id: 'transfer_instapay', label: 'تحويل إنستا باي (InstaPay)' }
      : null,
  ].filter(Boolean)

  // الشحن بيتحدد حسب المحافظة المختارة — قبل ما يختارها مفيش رقم شحن بعد
  const governorateShipping = getShippingFee(form.governorate)
  const discount = appliedCoupon?.discount ?? 0
  const total = Math.max(subtotal - discount, 0) + (governorateShipping ?? 0)

  /**
   * تطبيق الكود هنا للمعاينة بس (عشان العميل يشوف الخصم قبل ما يطلب).
   * الحساب النهائي والتحقق الحقيقي بيحصلوا في قاعدة البيانات وقت
   * إنشاء الطلب — لو الكود اتغيّر أو انتهى، الطلب بيترفض برسالة واضحة.
   */
  async function handleApplyCoupon() {
    const code = couponInput.trim().toUpperCase()
    if (!code) return
    setCouponError(null)
    setIsApplyingCoupon(true)
    try {
      const coupon = await findCouponByCode(code)
      if (!coupon) throw new Error('كود الخصم غير صحيح')
      if (coupon.min_order_amount && subtotal < Number(coupon.min_order_amount)) {
        throw new Error(`الكود يحتاج طلب بقيمة ${Number(coupon.min_order_amount)} ج.م أو أكثر`)
      }
      const value = Number(coupon.value) || 0
      const amount =
        coupon.type === 'percentage'
          ? Math.round(subtotal * Math.min(value, 100)) / 100
          : Math.min(value, subtotal)
      setAppliedCoupon({ code: coupon.code, discount: Math.round(amount * 100) / 100 })
      setCouponInput(coupon.code)
    } catch (err) {
      setAppliedCoupon(null)
      setCouponError(err.message)
    } finally {
      setIsApplyingCoupon(false)
    }
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null)
    setCouponInput('')
    setCouponError(null)
  }

  function updateField(field, value) {
    setForm((prev) => {
      // تغيير المحافظة بيفرّغ المدينة — قائمة المدن بتاعة محافظة تانية
      if (field === 'governorate' && value !== prev.governorate) {
        return { ...prev, governorate: value, city: '', cityOther: '' }
      }
      return { ...prev, [field]: value }
    })
  }

  // المدن المتاحة للمحافظة المختارة — القائمة بتظهر بعد اختيار المحافظة
  const cities = getCitiesForGovernorate(form.governorate)
  // الاسم اللي هيتخزّن فعلًا: من القائمة، أو اللي العميل كتبه في "مدينة تانية"
  const cityName = form.city === OTHER_CITY ? form.cityOther.trim() : form.city

  /**
   * زرار "استخدم موقعي الحالي": بياخد إحداثيات الجهاز، ويحاول يعرف
   * المحافظة منها عشان رسوم الشحن تظهر على طول، وبيضيف دبوس الموقع
   * على العنوان عشان المندوب يلاقي المكان بسهولة.
   */
  async function handleUseLocation() {
    if (isLocating) return
    setIsLocating(true)
    try {
      const { lat, lng } = await getCurrentCoordinates()
      const pin = `📍 موقع GPS: ${formatCoordinates(lat, lng)}\n${mapsLink(lat, lng)}`

      let detectedGovernorate = ''
      let detectedCity = ''
      try {
        const geo = await reverseGeocode(lat, lng)
        detectedGovernorate = geo.governorate || ''
        detectedCity = geo.city || ''
      } catch {
        // مش عارفين المحافظة من الإحداثيات — بنكمّل بالدبوس لوحده
      }

      setForm((prev) => {
        const governorate = prev.governorate || detectedGovernorate
        return {
          ...prev,
          governorate,
          // لو اسم المدينة اللي رجع من الخدمة موجود في قائمة المحافظة، بنختاره
          city: prev.city || (governorate ? matchCity(governorate, detectedCity) : ''),
          address: prev.address.includes('موقع GPS')
          ? prev.address
          : prev.address.trim()
            ? `${prev.address.trim()}\n${pin}`
            : pin,
        }
      })

      toast.success(
        detectedGovernorate
          ? `تم تحديد موقعك — المحافظة: ${detectedGovernorate}. كمّل اسم الشارع والعقار.`
          : 'تم تحديد موقعك. اختار المحافظة وكمّل اسم الشارع والعقار.',
      )
    } catch (err) {
      toast.error(err.message || 'تعذّر تحديد موقعك')
    } finally {
      setIsLocating(false)
    }
  }

  function validate() {
    const next = {}
    if (!form.name.trim()) next.name = 'الاسم مطلوب'
    if (!PHONE_REGEX.test(form.phone.trim())) next.phone = 'رقم هاتف مصري غير صحيح (مثال: 01012345678)'
    if (!form.governorate) next.governorate = 'اختاروا المحافظة'
    if (!form.city) next.city = 'اختاروا المدينة'
    else if (form.city === OTHER_CITY && cityName.length < 2) next.city = 'اكتبوا اسم المدينة'
    if (!form.address.trim() || form.address.trim().length < 8) next.address = 'اكتبوا عنوانًا تفصيليًا (شارع، رقم عقار...)'

    // بيانات مرسل التحويل إجبارية مع طرق التحويل — بنطابقها مع
    // إشعار التحويل (المبلغ + المرسل + الوقت) قبل تأكيد الطلب.
    if (paymentMethod === 'transfer_wallet') {
      const digits = transferReference.replace(/[^0-9]/g, '')
      if (digits.length < 8 || digits.length > 15) {
        next.transferReference = 'اكتبوا رقم المحفظة اللي حوّلتم منها (مثال: 01112345678)'
      }
    }
    if (paymentMethod === 'transfer_instapay' && !/^\S+@\S+$/.test(transferReference.trim())) {
      next.transferReference = 'اكتبوا عنوان إنستا باي بتاعكم (مثال: name@instapay)'
    }

    setErrors(next)
    return Object.keys(next).length === 0
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!validate()) return

    setIsSubmitting(true)
    try {
      // صورة الإيصال اختيارية — نرفعها قبل إنشاء الطلب ونرسل مسارها
      // فقط (bucket خاص، يقرأه الأدمن برابط موقَّت).
      let receiptPath = null
      if (isTransferMethod(paymentMethod) && receiptFile) {
        receiptPath = await uploadTransferReceipt(receiptFile)
      }

      const order = await createOrder({
        couponCode: appliedCoupon?.code,
        customer: { ...form, city: cityName },
        items,
        paymentMethod,
        transferReference,
        transferReceiptPath: receiptPath,
      })
      // نحفظ الإجمالي وقت الطلب لأن clearCart هتصفر subtotal بعدها
      setPlacedOrder({ ...order, totalAmount: total })
      await clearCart()
      toast.success('تم استلام طلبكم بنجاح')
    } catch (err) {
      toast.error(err.message || 'حدث خطأ أثناء إرسال الطلب')
    } finally {
      setIsSubmitting(false)
    }
  }

  // شاشة التأكيد بعد نجاح الطلب — أهم حاجة فيها رقم الطلب وطريق التتبّع
  if (placedOrder) {
    const whatsapp = (contact?.whatsapp ?? '').replace(/[^0-9]/g, '')
    const supportHref = whatsapp
      ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`أهلاً، بخصوص طلبي رقم ${placedOrder.order_number}`)}`
      : null

    return (
      <Container className="flex flex-col items-center justify-center gap-3 py-20 text-center">
        <Seo title="تم استلام الطلب" noIndex />
        <CheckCircle2 className="size-12 text-[var(--color-success)]" strokeWidth={1.4} />
        <h1 className="font-[var(--font-heading)] text-2xl font-semibold">تم استلام طلبكم بنجاح</h1>

        <div className="mt-1 rounded-[var(--radius-md)] border border-[var(--color-border)] px-8 py-4">
          <p className="text-xs text-[var(--color-text-muted)]">رقم الطلب</p>
          <p dir="ltr" className="font-[var(--font-heading)] text-2xl font-semibold tracking-wide">
            {placedOrder.order_number}
          </p>
        </div>
        <p className="max-w-sm text-xs text-[var(--color-text-muted)]">
          احفظوا الرقم ده — بيه تتابعوا الطلب في أي وقت من صفحة "تتبّع طلبك".
        </p>

        {isTransferMethod(paymentMethod) ? (
          <div className="max-w-sm space-y-2 text-sm text-[var(--color-text-muted)]">
            <p>
              طلبكم قيد الانتظار لحد ما نتأكد من تحويل{' '}
              <span className="font-semibold text-[var(--color-text)]">{formatPrice(placedOrder.totalAmount, currency)}</span>.
            </p>
            <p>
              لو لسه محوّلتمش، حوّلي على:{' '}
              <span dir="ltr" className="font-semibold text-[var(--color-text)]">
                {paymentMethod === 'transfer_wallet' ? transfer.walletNumber : transfer.instapayHandle}
              </span>
            </p>
            <p>أول ما يوصل التحويل هنجهّز طلبكم ونتواصل معاكم.</p>
          </div>
        ) : (
          <p className="max-w-sm text-sm text-[var(--color-text-muted)]">
            هنتواصل معاكم على رقم الهاتف لتأكيد الطلب قبل الشحن. الدفع عند الاستلام.
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
          <Button
            as={Link}
            to={`/track?order=${encodeURIComponent(placedOrder.order_number)}`}
            state={{ phone: form.phone }}
            variant="primary"
            size="md"
          >
            تتبّع الطلب
          </Button>
          <Button as={Link} to="/products" variant="outline" size="md">
            متابعة التسوق
          </Button>
          {isAuthenticated && (
            <Button as={Link} to="/orders" variant="ghost" size="md">
              عرض طلباتي
            </Button>
          )}
        </div>

        {supportHref && (
          <a
            href={supportHref}
            target="_blank"
            rel="noreferrer"
            className="mt-1 text-xs font-medium text-[var(--color-secondary)] hover:underline"
          >
            عندكم سؤال؟ كلّمونا على واتساب
          </a>
        )}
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
          ضيفوا منتجات للسلة الأول عشان تقدروا تكمّلوا الطلب.
        </p>
        <Button as={Link} to="/products" variant="primary" size="md" className="mt-2">
          تصفّحوا المنتجات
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
                <option value="">اختاروا المحافظة</option>
                {EGYPT_GOVERNORATES.map((gov) => (
                  <option key={gov} value={gov}>{gov}</option>
                ))}
              </select>
              {errors.governorate && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.governorate}</p>}
            </div>

            {/* المدينة: القائمة بتظهر بعد اختيار المحافظة، وفيها مدن المحافظة بس.
                قائمة منسدلة أصلية (select) لأنها أسهل حاجة على الموبايل. */}
            {form.governorate && (
              <div>
                <label htmlFor="city" className="mb-1.5 block text-sm font-medium">المدينة / المركز</label>
                <select
                  id="city"
                  value={form.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  className={inputClass}
                >
                  <option value="">اختاروا المدينة</option>
                  {cities.map((city) => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                  <option value={OTHER_CITY}>مدينة تانية (اكتبوها)</option>
                </select>

                {form.city === OTHER_CITY && (
                  <input
                    value={form.cityOther}
                    onChange={(e) => updateField('cityOther', e.target.value)}
                    placeholder="اسم المدينة أو المركز"
                    aria-label="اسم المدينة"
                    className={inputClass + ' mt-2'}
                  />
                )}

                {errors.city && <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.city}</p>}
              </div>
            )}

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
              <button
                type="button"
                onClick={handleUseLocation}
                disabled={isLocating}
                className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-secondary)] hover:underline disabled:opacity-60"
              >
                {isLocating ? (
                  <Loader2 className="size-3.5 animate-spin" strokeWidth={1.8} />
                ) : (
                  <MapPin className="size-3.5" strokeWidth={1.8} />
                )}
                {isLocating ? 'بنجيب موقعك...' : 'استخدم موقعي الحالي'}
              </button>
              <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                بيحدد المحافظة ويضيف دبوس الموقع على العنوان.
              </p>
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
                {paymentOptions.map((option) => {
                  const isSelected = paymentMethod === option.id
                  return (
                    <label
                      key={option.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] border p-3.5 ${
                        isSelected
                          ? 'border-[var(--color-text)] bg-[var(--color-surface)]'
                          : 'border-[var(--color-border)]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment"
                        value={option.id}
                        checked={isSelected}
                        onChange={() => setPaymentMethod(option.id)}
                        className="accent-[var(--color-text)]"
                      />
                      <Wallet className="size-4 text-[var(--color-text)]" strokeWidth={1.7} />
                      <span className="text-sm font-medium">{option.label}</span>
                    </label>
                  )
                })}
              </div>

              {/* بوكس التحويل: الوجهة + الخطوات + مرجع المرسل + إيصال اختياري */}
              {isTransferMethod(paymentMethod) && (
                <div className="mt-3 space-y-3 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                  <div>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      حوّلي <span className="font-semibold text-[var(--color-text)]">{formatPrice(total, currency)}</span> على:
                    </p>
                    <p dir="ltr" className="mt-1 text-center text-lg font-semibold tracking-wide">
                      {paymentMethod === 'transfer_wallet' ? transfer.walletNumber : transfer.instapayHandle}
                    </p>
                  </div>

                  <ol className="list-decimal space-y-1 pe-4 text-xs text-[var(--color-text-muted)]">
                    <li>حوّلي المبلغ من تطبيقك على {paymentMethod === 'transfer_wallet' ? 'الرقم' : 'العنوان'} اللي فوق.</li>
                    <li>اكتبوا {paymentMethod === 'transfer_wallet' ? 'رقم المحفظة اللي حوّلتم منها' : 'عنوان إنستا باي بتاعكم'} في الخانة تحت.</li>
                    <li>أكّدوا الطلب — وهنراجع التحويل ونجهّز طلبكم.</li>
                  </ol>

                  <div>
                    <label htmlFor="transfer-reference" className="mb-1.5 block text-sm font-medium">
                      {paymentMethod === 'transfer_wallet' ? 'رقم المحفظة اللي حوّلتم منها' : 'عنوان إنستا باي بتاعكم'}
                    </label>
                    <input
                      id="transfer-reference"
                      dir="ltr"
                      placeholder={paymentMethod === 'transfer_wallet' ? '01112345678' : 'name@instapay'}
                      value={transferReference}
                      onChange={(e) => setTransferReference(e.target.value)}
                      className={inputClass}
                    />
                    {errors.transferReference && (
                      <p className="mt-1 text-xs text-[var(--color-danger)]">{errors.transferReference}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="transfer-receipt" className="mb-1.5 block text-sm font-medium">
                      صورة إيصال التحويل <span className="text-[var(--color-text-muted)]">(اختياري)</span>
                    </label>
                    <label
                      htmlFor="transfer-receipt"
                      className="flex cursor-pointer items-center gap-2 rounded-[3px] border border-dashed border-[var(--color-border)] px-3 py-2.5 text-sm text-[var(--color-text-muted)]"
                    >
                      <ImagePlus className="size-4" strokeWidth={1.7} />
                      <span dir="auto">{receiptFile ? receiptFile.name : 'اختاروا صورة من موبايلك'}</span>
                    </label>
                    <input
                      id="transfer-receipt"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                    />
                  </div>

                  <p className="text-xs text-[var(--color-text-muted)]">
                    طلبكم هيفضل "قيد الانتظار" لحد ما نتأكد إن التحويل وصل، وبعدها بنبدأ التجهيز على طول.
                  </p>
                </div>
              )}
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
              {discount > 0 && (
                <div className="flex items-center justify-between text-[var(--color-success)]">
                  <span>خصم ({appliedCoupon.code})</span>
                  <span>- {formatPrice(discount, currency)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-[var(--color-text-muted)]">الشحن</span>
                <span>
                  {governorateShipping == null
                    ? 'اختاروا المحافظة'
                    : formatPrice(governorateShipping, currency)}
                </span>
              </div>
            </div>

            <div className="mt-4 border-t border-[var(--color-border)] pt-4">
              <label htmlFor="coupon" className="mb-1.5 block text-sm font-medium">كود الخصم</label>
              <div className="flex gap-2">
                <input
                  id="coupon"
                  dir="ltr"
                  value={couponInput}
                  onChange={(e) => { setCouponInput(e.target.value); setCouponError(null) }}
                  placeholder="مثال: WELCOME10"
                  className="h-10 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]"
                />
                {appliedCoupon ? (
                  <button
                    type="button"
                    onClick={handleRemoveCoupon}
                    className="h-10 shrink-0 rounded-[3px] border border-[var(--color-border)] px-3 text-xs font-medium text-[var(--color-text-muted)] hover:text-[var(--color-danger)]"
                  >
                    إزالة
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    disabled={isApplyingCoupon || !couponInput.trim()}
                    className="h-10 shrink-0 rounded-[3px] border border-[var(--color-border)] px-3 text-xs font-medium hover:border-[var(--color-text)] disabled:opacity-50"
                  >
                    {isApplyingCoupon ? 'جارٍ التحقق...' : 'تطبيق'}
                  </button>
                )}
              </div>
              {couponError && <p className="mt-1.5 text-xs text-[var(--color-danger)]">{couponError}</p>}
              {appliedCoupon && (
                <p className="mt-1.5 text-xs text-[var(--color-success)]">تم تطبيق كود {appliedCoupon.code}</p>
              )}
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
