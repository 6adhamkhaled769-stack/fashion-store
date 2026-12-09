import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertCircle, ChevronDown, ImageIcon, Search, ShoppingBag } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '@/components/ui/Button'
import { useStoreConfig } from '@/context/StoreConfigContext'
import {
  listOrders,
  updateOrderStatus,
  markTransferPaid,
  markTransferNotReceived,
  updateOrderShipping,
  deleteOrder,
  getReceiptSignedUrl,
} from '@/services/adminOrdersService'
import { ORDER_STATUSES } from '@/lib/mockOrders'
import { formatDateTime } from '@/lib/orderTracking'
import { isTransferMethod, paymentMethodLabel, PAYMENT_STATUS_LABELS } from '@/lib/paymentMethods'
import { formatPrice } from '@/utils/formatPrice'
import { cn } from '@/utils/cn'

const STATUS_TONE_TEXT = {
  muted: 'text-[var(--color-text-muted)]',
  accent: 'text-[var(--color-secondary)]',
  dark: 'text-[var(--color-text)]',
  success: 'text-[var(--color-success)]',
  danger: 'text-[var(--color-danger)]',
}

/**
 * AdminOrders — إدارة الطلبات في لوحة التحكم (PHASE 13).
 * بحث + فلترة بالحالة + تغيير الحالة مباشرة + تفاصيل كاملة (منتجات،
 * عنوان، ملاحظات) قابلة للطي لكل طلب.
 */
export default function AdminOrders() {
  const { currency } = useStoreConfig()
  // الفلتر الابتدائي ممكن ييجي من اللينك (?status=pending) زي ما بيعمل
  // تنبيه "طلبات جديدة" في نظرة عامة.
  const [searchParams] = useSearchParams()
  const [orders, setOrders] = useState([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(searchParams.get('status') || '')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryKey, setRetryKey] = useState(0)
  const [expandedId, setExpandedId] = useState(null)
  const [busyId, setBusyId] = useState(null)
  // مسوّدة بيانات الشحن لكل طلب — بتتحفظ لما الأدمن يدوس "حفظ"
  const [shippingDraft, setShippingDraft] = useState({})
  // الطلب المفتوح عليه تأكيد الحذف — الحذف خطوة نهائية، فمحتاجة خطوتين
  const [confirmingDeleteId, setConfirmingDeleteId] = useState(null)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)

    listOrders({ search, status })
      .then((res) => {
        if (!cancelled) setOrders(res)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل الطلبات')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [search, status, retryKey])

  async function handleStatusChange(orderId, nextStatus) {
    setBusyId(orderId)
    try {
      await updateOrderStatus(orderId, nextStatus)
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: nextStatus,
                // السجل بيتكتب في قاعدة البيانات بـ trigger — بنضيفه هنا
                // كمان عشان اللوحة تفضل صح من غير ما نعيد تحميل القائمة
                order_status_history: [
                  ...(o.order_status_history ?? []),
                  { status: nextStatus, created_at: new Date().toISOString() },
                ],
              }
            : o,
        ),
      )
      toast.success('تم تحديث حالة الطلب')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  function shippingDraftFor(order) {
    return (
      shippingDraft[order.id] ?? {
        courierName: order.courier_name ?? '',
        trackingNumber: order.tracking_number ?? '',
      }
    )
  }

  function updateShippingDraft(order, patch) {
    setShippingDraft((prev) => ({
      ...prev,
      [order.id]: { ...shippingDraftFor(order), ...patch },
    }))
  }

  async function handleSaveShipping(order) {
    const draft = shippingDraftFor(order)
    setBusyId(order.id)
    try {
      await updateOrderShipping(order.id, draft)
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                courier_name: draft.courierName.trim() || null,
                tracking_number: draft.trackingNumber.trim() || null,
              }
            : o,
        ),
      )
      setShippingDraft((prev) => {
        const next = { ...prev }
        delete next[order.id]
        return next
      })
      toast.success('تم حفظ بيانات الشحن')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleDeleteOrder(order) {
    setBusyId(order.id)
    try {
      await deleteOrder(order.id)
      setOrders((prev) => prev.filter((o) => o.id !== order.id))
      setConfirmingDeleteId(null)
      setExpandedId(null)
      toast.success('تم حذف الطلب')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  /**
   * نص تأكيد الحذف بيتغيّر حسب حالة الطلب، عشان الأدمن يعرف بالظبط
   * المخزون هيرجع ولا لأ قبل ما يدوس.
   */
  function deleteConsequences(order) {
    if (order.status === 'cancelled') {
      return 'المخزون اترجّع وقت الإلغاء، فمش هيتغيّر تاني. استخدام الكوبون (لو كان فيه) هيتفك.'
    }
    if (order.status === 'shipped' || order.status === 'delivered') {
      return 'الطلب اتشحن/اتسلّم، يعني البضاعة خرجت من المخزن — فالمخزون مش هيرجع. استخدام الكوبون هيتفك.'
    }
    return 'كميات المنتجات هترجع للمخزون، واستخدام الكوبون (لو كان فيه) هيتفك.'
  }

  async function handleMarkTransferPaid(orderId) {
    // تحذير مقصود قبل التأكيد: صورة الإيصال وحدها ليست إثبات دفع.
    const sure = window.confirm(
      'متأكدش غير لو التحويل ظاهر فعلاً في تطبيقك (بنفس المبلغ وبيانات المرسل). تأكيد استلام التحويل؟'
    )
    if (!sure) return
    setBusyId(orderId)
    try {
      await markTransferPaid(orderId)
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, payment_status: 'paid' } : o)))
      toast.success('تم تأكيد استلام التحويل')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleTransferNotReceived(orderId) {
    const sure = window.confirm('هيتسجّل إن التحويل ماوصلش ويتلغى الطلب. متأكد؟')
    if (!sure) return
    setBusyId(orderId)
    try {
      await markTransferNotReceived(orderId)
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, payment_status: 'failed', status: 'cancelled' } : o))
      )
      toast.success('تم تسجيل إن التحويل لم يصل وإلغاء الطلب')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
    }
  }

  async function handleViewReceipt(path) {
    try {
      const url = await getReceiptSignedUrl(path)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (err) {
      toast.error(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-[var(--font-heading)] text-2xl font-semibold">الطلبات</h1>

      {/* أدوات الفلترة */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--color-text-muted)]" strokeWidth={1.7} />
          <input
            type="text"
            placeholder="ابحث برقم الطلب، اسم العميل، أو الهاتف..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-10 w-full rounded-[3px] border border-[var(--color-border)] bg-[var(--color-bg)] ps-9 pe-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="h-10 rounded-[3px] border border-[var(--color-border)] bg-[var(--color-bg)] px-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]"
        >
          <option value="">كل الحالات</option>
          {Object.entries(ORDER_STATUSES).map(([key, s]) => (
            <option key={key} value={key}>{s.label}</option>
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
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-20 animate-pulse rounded-[var(--radius-md)] bg-[var(--color-bg)]" />
          ))}
        </div>
      )}

      {!error && !isLoading && orders.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <ShoppingBag className="size-10 text-[var(--color-text-muted)]" strokeWidth={1.4} />
          <p className="font-medium">لا توجد طلبات مطابقة</p>
        </div>
      )}

      {!error && !isLoading && orders.length > 0 && (
        <div className="space-y-3">
          {orders.map((order) => {
            const isExpanded = expandedId === order.id
            // الطلبات اللي عليها كود خصم بنفصّل لها الحساب: منتجات + شحن − خصم = الإجمالي
            const hasCouponDiscount = Number(order.discount_amount) > 0 || Boolean(order.coupon_code)
            return (
              <div key={order.id} className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)]">
                <button
                  type="button"
                  onClick={() => setExpandedId(isExpanded ? null : order.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-start"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{order.order_number}</p>
                    <p className="truncate text-xs text-[var(--color-text-muted)]">
                      {order.customer_name} — {order.phone}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {isTransferMethod(order.payment_method) && (
                      <span
                        className={cn(
                          'rounded-[3px] px-2 py-0.5 text-[11px] font-medium',
                          order.payment_status === 'paid'
                            ? 'bg-[var(--color-success)]/10 text-[var(--color-success)]'
                            : order.payment_status === 'failed'
                              ? 'bg-[var(--color-danger)]/10 text-[var(--color-danger)]'
                              : 'bg-[var(--color-secondary)]/10 text-[var(--color-secondary)]'
                        )}
                      >
                        تحويل: {PAYMENT_STATUS_LABELS[order.payment_status] ?? order.payment_status}
                      </span>
                    )}
                    <span className="text-xs text-[var(--color-text-muted)]">
                      {new Date(order.created_at).toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })}
                    </span>
                    <span className="font-medium">{formatPrice(order.total, currency)}</span>
                    <ChevronDown className={cn('size-4 shrink-0 transition-transform text-[var(--color-text-muted)]', isExpanded && 'rotate-180')} strokeWidth={1.8} />
                  </div>
                </button>

                <div className="flex items-center gap-2 px-4 pb-4">
                  <span className="text-xs text-[var(--color-text-muted)]">الحالة:</span>
                  <select
                    value={order.status}
                    disabled={busyId === order.id}
                    onChange={(e) => handleStatusChange(order.id, e.target.value)}
                    className={cn(
                      'h-8 rounded-[3px] border border-[var(--color-border)] bg-transparent px-2 text-xs font-medium outline-none focus-visible:border-[var(--color-secondary)]',
                      STATUS_TONE_TEXT[ORDER_STATUSES[order.status]?.tone]
                    )}
                  >
                    {Object.entries(ORDER_STATUSES).map(([key, s]) => (
                      <option key={key} value={key}>{s.label}</option>
                    ))}
                  </select>
                </div>

                {isExpanded && (
                  <div className="space-y-4 border-t border-[var(--color-border)] p-4">
                    <div>
                      <p className="mb-1.5 text-xs font-medium text-[var(--color-text-muted)]">المنتجات</p>
                      <ul className="space-y-1 text-sm">
                        {order.items.map((item) => (
                          <li key={item.id} className="flex items-center justify-between gap-2">
                            <span>
                              {item.product_name}
                              {(item.size || item.color_name) && (
                                <span className="text-xs text-[var(--color-text-muted)]"> ({[item.color_name, item.size].filter(Boolean).join(' — ')})</span>
                              )}
                              {' '}× {item.quantity}
                            </span>
                            <span className="shrink-0 text-[var(--color-text-muted)]">{formatPrice(item.line_total, currency)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="mb-1 text-xs font-medium text-[var(--color-text-muted)]">عنوان الشحن</p>
                      <p className="text-sm">{order.address}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {[order.city, order.governorate].filter(Boolean).join('، ')}
                      </p>
                    </div>

                    <div>
                      <p className="mb-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                        بيانات الشحن — بتظهر للعميل في صفحة تتبّع الطلب
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          value={shippingDraftFor(order).courierName}
                          onChange={(e) => updateShippingDraft(order, { courierName: e.target.value })}
                          placeholder="شركة التوصيل"
                          aria-label="شركة التوصيل"
                          className="h-9 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-2.5 text-sm outline-none focus-visible:border-[var(--color-secondary)]"
                        />
                        <input
                          dir="ltr"
                          value={shippingDraftFor(order).trackingNumber}
                          onChange={(e) => updateShippingDraft(order, { trackingNumber: e.target.value })}
                          placeholder="رقم البوليصة"
                          aria-label="رقم البوليصة"
                          className="h-9 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-2.5 text-sm outline-none focus-visible:border-[var(--color-secondary)]"
                        />
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2"
                        isLoading={busyId === order.id}
                        onClick={() => handleSaveShipping(order)}
                      >
                        حفظ بيانات الشحن
                      </Button>
                    </div>

                    {order.order_status_history?.length > 0 && (
                      <div>
                        <p className="mb-1 text-xs font-medium text-[var(--color-text-muted)]">سجل الحالة</p>
                        <ul className="space-y-1 text-xs text-[var(--color-text-muted)]">
                          {[...order.order_status_history]
                            .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
                            .map((entry, index) => (
                              <li key={`${entry.status}-${index}`}>
                                {ORDER_STATUSES[entry.status]?.label ?? entry.status} — {formatDateTime(entry.created_at)}
                              </li>
                            ))}
                        </ul>
                      </div>
                    )}

                    {order.notes && (
                      <div>
                        <p className="mb-1 text-xs font-medium text-[var(--color-text-muted)]">ملاحظات العميل</p>
                        <p className="text-sm">{order.notes}</p>
                      </div>
                    )}

                    {isTransferMethod(order.payment_method) && (
                      <div className="space-y-2.5 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="font-medium">{paymentMethodLabel(order.payment_method)}</span>
                          <span
                            className={cn(
                              'text-xs font-medium',
                              order.payment_status === 'paid'
                                ? 'text-[var(--color-success)]'
                                : order.payment_status === 'failed'
                                  ? 'text-[var(--color-danger)]'
                                  : 'text-[var(--color-secondary)]'
                            )}
                          >
                            {PAYMENT_STATUS_LABELS[order.payment_status] ?? order.payment_status}
                          </span>
                        </div>
                        <p className="text-sm">
                          <span className="text-xs text-[var(--color-text-muted)]">
                            {order.payment_method === 'transfer_wallet' ? 'رقم محفظة المرسل: ' : 'عنوان إنستا باي للمرسل: '}
                          </span>
                          <span dir="ltr" className="font-medium">{order.transfer_reference || '—'}</span>
                        </p>
                        <p className="text-xs text-[var(--color-text-muted)]">
                          المبلغ المتوقع: <span className="font-semibold text-[var(--color-text)]">{formatPrice(order.total, currency)}</span>
                          {' '}— طابقه مع إشعار تطبيقك (المبلغ + المرسل + الوقت) قبل التأكيد.
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {order.transfer_receipt_path && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleViewReceipt(order.transfer_receipt_path)}
                            >
                              <ImageIcon className="size-4" strokeWidth={1.7} />
                              عرض صورة الإيصال
                            </Button>
                          )}
                          {order.payment_status === 'pending' && (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                isLoading={busyId === order.id}
                                onClick={() => handleMarkTransferPaid(order.id)}
                              >
                                تأكيد استلام التحويل
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                isLoading={busyId === order.id}
                                onClick={() => handleTransferNotReceived(order.id)}
                              >
                                التحويل ماوصلش
                              </Button>
                            </>
                          )}
                        </div>
                        {order.payment_status === 'pending' && (
                          <p className="text-[11px] text-[var(--color-danger)]">
                            صورة الإيصال وحدها مش إثبات دفع — متأكدش غير من تطبيقك أنت.
                          </p>
                        )}
                      </div>
                    )}

                    {/* حذف الطلب نهائيًا — بتأكيد واضح، ومش من أول دوسة */}
                    <div className="border-t border-[var(--color-border)] pt-3">
                      {confirmingDeleteId === order.id ? (
                        <div className="rounded-[var(--radius-sm)] border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/5 p-3">
                          <p className="text-sm font-medium text-[var(--color-danger)]">
                            حذف الطلب {order.order_number} نهائيًا؟
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--color-text-muted)]">
                            هيتشال الطلب ومنتجاته وسجل حالاته من النظام، {deleteConsequences(order)} ومش هينفع الرجوع في الخطوة دي.
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-2">
                            <Button
                              variant="danger"
                              size="sm"
                              isLoading={busyId === order.id}
                              onClick={() => handleDeleteOrder(order)}
                            >
                              نعم، احذف نهائيًا
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setConfirmingDeleteId(null)}>
                              تراجع
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingDeleteId(order.id)}
                          className="text-xs font-medium text-[var(--color-danger)] hover:underline"
                        >
                          حذف الطلب نهائيًا
                        </button>
                      )}
                    </div>

                    <div className="border-t border-[var(--color-border)] pt-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[var(--color-text-muted)]">
                          {order.email && <>{order.email} — </>}
                          الدفع: {paymentMethodLabel(order.payment_method)}
                        </span>
                        {!hasCouponDiscount && (
                          <span className="font-semibold">الإجمالي: {formatPrice(order.total, currency)}</span>
                        )}
                      </div>

                      {hasCouponDiscount && (
                        <div className="mt-2.5 max-w-xs space-y-1.5 me-auto">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[var(--color-text-muted)]">المجموع الفرعي</span>
                            <span>{formatPrice(order.subtotal, currency)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[var(--color-text-muted)]">الشحن</span>
                            <span>{formatPrice(order.shipping_fee ?? 0, currency)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[var(--color-success)]">
                            <span>خصم{order.coupon_code ? ` (${order.coupon_code})` : ''}</span>
                            <span>- {formatPrice(order.discount_amount, currency)}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 border-t border-[var(--color-border)] pt-1.5 font-semibold">
                            <span>الإجمالي</span>
                            <span>{formatPrice(order.total, currency)}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
