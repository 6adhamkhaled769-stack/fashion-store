import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  Loader2,
  MessageCircle,
  PackageSearch,
  Search,
  Truck,
} from 'lucide-react'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import Seo from '@/components/common/Seo'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { trackOrder } from '@/services/ordersService'
import { ORDER_STATUSES } from '@/lib/mockOrders'
import { isTransferMethod, paymentMethodLabel, PAYMENT_STATUS_LABELS } from '@/lib/paymentMethods'
import {
  TRACKING_STEPS,
  deliveryEstimate,
  formatDateTime,
  formatShortDateTime,
  historyByStatus,
  statusHint,
  stepIndex,
} from '@/lib/orderTracking'
import { formatPrice } from '@/utils/formatPrice'
import { cn } from '@/utils/cn'

const inputClass =
  'h-11 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]'

// آخر رقم طلب اتتبّع في نفس التاب — عشان لو حد عمل تحديث للصفحة ما يكتبش
// البيانات تاني. sessionStorage بيتفضّى مع قفل التاب.
const STORAGE_KEY = 'nuqta:track'

/**
 * TrackOrder — صفحة تتبّع الطلب (متاحة للزائر وللمسجَّل).
 *
 * الزائر مالوش حساب ولا جلسة، وسياسة RLS بتمنع قراءة orders مباشرة،
 * فالتتبّع بيمشي على دالة track_order في قاعدة البيانات: لازم رقم الطلب
 * ورقم التليفون اللي اتطلب بيه مع بعض. الدالة بترجع بيانات الطلب
 * وسطوره وسجل حالاته، ومش بترجع حاجة لو الاتنين مش مطابقين.
 */
export default function TrackOrder() {
  const { currency, contact } = useStoreConfig()
  const [searchParams] = useSearchParams()
  const location = useLocation()

  // القيم الأولية: من اللينك (?order=)، أو من شاشة تأكيد الطلب/طلباتي،
  // أو من آخر تتبّع في نفس التاب — عشان التتبّع يبدأ من غير كتابة.
  const [initial] = useState(() => {
    let stored = null
    try {
      stored = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || 'null')
    } catch {
      stored = null
    }
    return {
      orderNumber: searchParams.get('order') || location.state?.orderNumber || stored?.order || '',
      phone: location.state?.phone || stored?.phone || '',
    }
  })

  const [orderNumber, setOrderNumber] = useState(initial.orderNumber)
  const [phone, setPhone] = useState(initial.phone)
  const [result, setResult] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const autoRan = useRef(false)

  const lookup = useCallback(
    async (number, phoneValue) => {
      const cleanNumber = number.trim()
      const cleanPhone = phoneValue.trim()
      if (!cleanNumber || !cleanPhone) return

      setIsLoading(true)
      setError(null)
      try {
        const data = await trackOrder(cleanNumber, cleanPhone)
        if (!data?.order) {
          setResult(null)
          setError('not_found')
          return
        }
        setResult(data)
        try {
          window.sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ order: cleanNumber, phone: cleanPhone }),
          )
        } catch {
          // التخزين المحلي ممكن يكون مقفول — مش مشكلة، العميل بيكتب تاني
        }
      } catch {
        setResult(null)
        setError('network')
      } finally {
        setIsLoading(false)
      }
    },
    [],
  )

  // تتبّع تلقائي أول ما الصفحة تفتح لو البيانات جاهزة (من اللينك أو من
  // الشاشة اللي بعتت للصفحة).
  useEffect(() => {
    if (autoRan.current) return
    autoRan.current = true
    if (initial.orderNumber && initial.phone) lookup(initial.orderNumber, initial.phone)
  }, [initial, lookup])

  function handleSubmit(e) {
    e.preventDefault()
    lookup(orderNumber, phone)
  }

  function handleReset() {
    setResult(null)
    setError(null)
    setOrderNumber('')
    setPhone('')
    try {
      window.sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // تجاهل
    }
  }

  const whatsapp = (contact?.whatsapp ?? '').replace(/[^0-9]/g, '')

  return (
    <div className="py-8 sm:py-12">
      <Seo title="تتبّع طلبك" />
      <Container className="max-w-3xl">
        <h1 className="font-[var(--font-heading)] text-2xl font-semibold sm:text-3xl">تتبّع طلبك</h1>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">
          اكتبوا رقم الطلب ورقم التليفون اللي طلبتم بيه، وهتشوفوا الطلب وصل لفين.
        </p>

        {/* نموذج البحث */}
        <form
          onSubmit={handleSubmit}
          className="mt-6 rounded-[var(--radius-md)] border border-[var(--color-border)] p-5"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="track-order" className="mb-1.5 block text-sm font-medium">رقم الطلب</label>
              <input
                id="track-order"
                dir="ltr"
                placeholder="ORD-000001"
                value={orderNumber}
                onChange={(e) => { setOrderNumber(e.target.value); setError(null) }}
                className={inputClass + ' text-start'}
              />
            </div>
            <div>
              <label htmlFor="track-phone" className="mb-1.5 block text-sm font-medium">رقم التليفون</label>
              <input
                id="track-phone"
                type="tel"
                dir="ltr"
                placeholder="01012345678"
                value={phone}
                onChange={(e) => { setPhone(e.target.value); setError(null) }}
                className={inputClass + ' text-start'}
              />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={isLoading}
            disabled={!orderNumber.trim() || !phone.trim()}
            className="mt-4 w-full sm:w-auto"
          >
            <Search className="size-4" strokeWidth={1.8} />
            اعرض حالة الطلب
          </Button>

          {error === 'not_found' && (
            <div className="mt-4 flex items-start gap-2 rounded-[3px] bg-[var(--color-danger)]/8 p-3 text-sm text-[var(--color-danger)]">
              <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.8} />
              <span>
                مفيش طلب بالرقم والتليفون دول. راجعوا البيانات، أو كلّمونا على واتساب ونساعدكم.
              </span>
            </div>
          )}
          {error === 'network' && (
            <div className="mt-4 flex items-start gap-2 rounded-[3px] bg-[var(--color-danger)]/8 p-3 text-sm text-[var(--color-danger)]">
              <AlertCircle className="mt-0.5 size-4 shrink-0" strokeWidth={1.8} />
              <span>تعذّر جلب حالة الطلب. جرّبوا تاني بعد شوية.</span>
            </div>
          )}
        </form>

        {isLoading && !result && (
          <div className="mt-6 flex items-center justify-center gap-2 py-10 text-sm text-[var(--color-text-muted)]">
            <Loader2 className="size-4 animate-spin" strokeWidth={1.8} />
            بنجيب حالة الطلب...
          </div>
        )}

        {result && (
          <OrderTracking
            data={result}
            currency={currency}
            whatsapp={whatsapp}
            onReset={handleReset}
          />
        )}

        {!result && !isLoading && (
          <div className="mt-10 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] p-6 text-center">
            <PackageSearch className="mx-auto size-8 text-[var(--color-text-muted)]" strokeWidth={1.4} />
            <p className="mt-3 text-sm font-medium">رقم الطلب في إيميل التأكيد أو في رسالة الواتساب</p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              مسجّلين دخول؟ تقدر تلاقي كل طلباتكم في{' '}
              <Link to="/orders" className="font-medium text-[var(--color-secondary)] hover:underline">
                طلباتي
              </Link>
              .
            </p>
          </div>
        )}
      </Container>
    </div>
  )
}

/** تفاصيل تتبّع الطلب — مخطط الحالة + البيانات + المنتجات. */
function OrderTracking({ data, currency, whatsapp, onReset }) {
  const order = data.order
  const items = data.items ?? []
  const times = historyByStatus(data.history)
  const currentIndex = stepIndex(order.status)
  const isCancelled = order.status === 'cancelled'
  const status = ORDER_STATUSES[order.status] ?? ORDER_STATUSES.pending
  const estimate = deliveryEstimate(order.governorate)
  const isFinished = order.status === 'delivered' || isCancelled

  const supportHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`أهلاً، بخصوص طلبي رقم ${order.order_number}`)}`
    : null

  return (
    <div className="mt-8 space-y-5">
      {/* رأس الطلب */}
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-[var(--color-text-muted)]">رقم الطلب</p>
            <p dir="ltr" className="font-[var(--font-heading)] text-xl font-semibold tracking-wide">
              {order.order_number}
            </p>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              اتعمل في {formatDateTime(order.created_at)}
            </p>
          </div>
          <Badge tone={status.tone}>{status.label}</Badge>
        </div>

        <p className="mt-4 border-t border-[var(--color-border)] pt-4 text-sm text-[var(--color-text-muted)]">
          {statusHint(order.status, { hasCourier: Boolean(order.courier_name) })}
        </p>
      </div>

      {/* مخطط الرحلة */}
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-5">
        <h2 className="mb-5 text-sm font-semibold">الطلب وصل لفين</h2>

        <ol className="relative ms-2.5 space-y-5 border-s border-[var(--color-border)] ps-6">
          {TRACKING_STEPS.map((step, index) => {
            const done = index <= currentIndex || Boolean(times[step.key])
            const isCurrent = !isCancelled && index === currentIndex
            const reachedAt = times[step.key]

            return (
              <li key={step.key} className="relative">
                <span
                  className={cn(
                    'absolute -start-[35px] top-0.5 flex size-5 items-center justify-center rounded-full border',
                    done
                      ? 'border-[var(--color-secondary)] bg-[var(--color-secondary)] text-[var(--color-secondary-foreground)]'
                      : 'border-[var(--color-border)] bg-[var(--color-bg)]',
                    isCurrent && 'ring-4 ring-[var(--color-secondary)]/15',
                  )}
                >
                  {done ? (
                    <Check className="size-3" strokeWidth={3} />
                  ) : (
                    <span className="size-1.5 rounded-full bg-[var(--color-border)]" />
                  )}
                </span>

                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className={cn('text-sm', done ? 'font-medium' : 'text-[var(--color-text-muted)]')}>
                    {step.label}
                  </p>
                  {reachedAt && (
                    <span className="text-xs text-[var(--color-text-muted)]">
                      {formatShortDateTime(reachedAt)}
                    </span>
                  )}
                </div>

                {isCurrent && (
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
                    {step.description}
                  </p>
                )}
              </li>
            )
          })}

          {isCancelled && (
            <li className="relative">
              <span className="absolute -start-[35px] top-0.5 flex size-5 items-center justify-center rounded-full border border-[var(--color-danger)] bg-[var(--color-danger)] text-white">
                <AlertCircle className="size-3" strokeWidth={2.4} />
              </span>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-sm font-medium text-[var(--color-danger)]">الطلب اتلغى</p>
                {times.cancelled && (
                  <span className="text-xs text-[var(--color-text-muted)]">
                    {formatShortDateTime(times.cancelled)}
                  </span>
                )}
              </div>
            </li>
          )}
        </ol>

        {!isFinished && estimate && (
          <p className="mt-5 flex items-center gap-2 border-t border-[var(--color-border)] pt-4 text-xs text-[var(--color-text-muted)]">
            <Truck className="size-4 shrink-0" strokeWidth={1.7} />
            مدة التوصيل المتوقعة لمحافظة {order.governorate}: <span className="font-medium text-[var(--color-text)]">{estimate}</span>
          </p>
        )}

        {!isFinished && (order.courier_name || order.tracking_number) && (
          <div className="mt-4 rounded-[3px] bg-[var(--color-surface)] p-3 text-sm">
            <p className="text-xs text-[var(--color-text-muted)]">بيانات الشحن</p>
            <p className="mt-1 font-medium">
              {order.courier_name || 'شركة التوصيل'}
              {order.tracking_number && (
                <span dir="ltr" className="ms-2 font-normal text-[var(--color-text-muted)]">
                  {order.tracking_number}
                </span>
              )}
            </p>
          </div>
        )}
      </div>

      {/* المنتجات والإجمالي */}
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-5">
        <h2 className="mb-3 text-sm font-semibold">الطلب ({items.length})</h2>

        <ul className="space-y-2 border-b border-[var(--color-border)] pb-4 text-sm">
          {items.map((item, index) => (
            <li key={index} className="flex items-start justify-between gap-3">
              <span className="text-[var(--color-text-muted)]">
                {item.product_name}
                {(item.size || item.color_name) && (
                  <span className="text-xs"> ({[item.color_name, item.size].filter(Boolean).join(' — ')})</span>
                )}
                {' '}× {item.quantity}
              </span>
              <span className="shrink-0">{formatPrice(item.line_total, currency)}</span>
            </li>
          ))}
        </ul>

        <div className="mt-4 space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-[var(--color-text-muted)]">المجموع الفرعي</span>
            <span>{formatPrice(order.subtotal, currency)}</span>
          </div>
          {Number(order.discount_amount) > 0 && (
            <div className="flex items-center justify-between text-[var(--color-success)]">
              <span>خصم{order.coupon_code ? ` (${order.coupon_code})` : ''}</span>
              <span>- {formatPrice(order.discount_amount, currency)}</span>
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-[var(--color-text-muted)]">الشحن</span>
            <span>{formatPrice(order.shipping_fee ?? 0, currency)}</span>
          </div>
          <div className="flex items-center justify-between border-t border-[var(--color-border)] pt-2 text-base font-semibold">
            <span>الإجمالي</span>
            <span>{formatPrice(order.total, currency)}</span>
          </div>
        </div>

        <div className="mt-4 border-t border-[var(--color-border)] pt-4 text-sm">
          <p className="text-xs text-[var(--color-text-muted)]">طريقة الدفع</p>
          <p className="mt-1 font-medium">
            {paymentMethodLabel(order.payment_method)}
            {isTransferMethod(order.payment_method) && (
              <span
                className={cn(
                  'ms-2 text-xs font-medium',
                  order.payment_status === 'paid'
                    ? 'text-[var(--color-success)]'
                    : order.payment_status === 'failed'
                      ? 'text-[var(--color-danger)]'
                      : 'text-[var(--color-secondary)]',
                )}
              >
                — {PAYMENT_STATUS_LABELS[order.payment_status] ?? order.payment_status}
              </span>
            )}
          </p>
          {order.payment_method === 'cod' && order.status !== 'delivered' && !isCancelled && (
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              جهّزوا {formatPrice(order.total, currency)} للمندوب وقت التسليم.
            </p>
          )}
        </div>
      </div>

      {/* عنوان الشحن */}
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-5 text-sm">
        <h2 className="mb-3 text-sm font-semibold">عنوان الشحن</h2>
        <p className="font-medium">{order.customer_name}</p>
        <p className="mt-1 text-[var(--color-text-muted)]">
          {[order.city, order.governorate].filter(Boolean).join('، ')}
        </p>
        <p className="mt-1 whitespace-pre-line text-[var(--color-text-muted)]">{order.address}</p>
      </div>

      {/* التواصل */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {supportHref ? (
          <a
            href={supportHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-[3px] border border-[var(--color-border)] px-4 text-sm font-medium hover:border-[var(--color-text)]"
          >
            <MessageCircle className="size-4" strokeWidth={1.8} />
            كلّمونا على واتساب
          </a>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
        >
          تتبّع طلب تاني
          <ChevronLeft className="size-4" strokeWidth={1.8} />
        </button>
      </div>
    </div>
  )
}
