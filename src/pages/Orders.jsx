import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, PackageSearch, Truck } from 'lucide-react'
import toast from 'react-hot-toast'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import Seo from '@/components/common/Seo'
import { useAuth } from '@/context/AuthContext'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { getOrdersForUser, cancelOrder } from '@/services/ordersService'
import { ORDER_STATUSES } from '@/lib/mockOrders'
import { formatPrice } from '@/utils/formatPrice'

/**
 * Orders — صفحة "طلباتي" (PHASE 10، الجزء 2/2).
 * محمية بـ ProtectedRoute. تعرض طلبات المستخدم الحالي من Supabase
 * فعليًا (بدل البيانات التجريبية في PHASE 7)، مع إمكانية إلغاء أي
 * طلب لا يزال "قيد الانتظار".
 */
export default function Orders() {
  const { user } = useAuth()
  const { currency } = useStoreConfig()
  const [orders, setOrders] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryKey, setRetryKey] = useState(0)
  const [cancellingId, setCancellingId] = useState(null)
  const [confirmingCancelId, setConfirmingCancelId] = useState(null)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)

    getOrdersForUser(user.id)
      .then((res) => {
        if (!cancelled) setOrders(res)
      })
      .catch(() => {
        if (!cancelled) setError('حدث خطأ أثناء تحميل الطلبات')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user.id, retryKey])

  async function handleCancel(orderId) {
    setCancellingId(orderId)
    try {
      await cancelOrder(orderId)
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: 'cancelled' } : o)))
      toast.success('تم إلغاء الطلب')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setCancellingId(null)
      setConfirmingCancelId(null)
    }
  }

  return (
    <div className="py-8 sm:py-12">
      <Seo title="طلباتي" noIndex />
      <Container className="max-w-3xl">
        <h1 className="mb-8 font-[var(--font-heading)] text-2xl font-semibold sm:text-3xl">طلباتي</h1>

        {isLoading && (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
            ))}
          </div>
        )}

        {!isLoading && error && (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <AlertCircle className="size-10 text-[var(--color-danger)]" strokeWidth={1.4} />
            <p className="font-medium text-[var(--color-text)]">{error}</p>
            <Button variant="outline" size="sm" onClick={() => setRetryKey((k) => k + 1)}>
              إعادة المحاولة
            </Button>
          </div>
        )}

        {!isLoading && !error && orders.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <PackageSearch className="size-10 text-[var(--color-text-muted)]" strokeWidth={1.4} />
            <p className="font-medium text-[var(--color-text)]">لسه معملتيش أي طلب</p>
            <p className="max-w-xs text-sm text-[var(--color-text-muted)]">
              كل طلباتك هتظهر هنا بمجرد إتمام أول عملية شراء.
            </p>
            <Button as={Link} to="/products" variant="primary" size="sm" className="mt-2">
              تصفّحوا المنتجات
            </Button>
          </div>
        )}

        {!isLoading && !error && orders.length > 0 && (
          <div className="space-y-4">
            {orders.map((order) => {
              const status = ORDER_STATUSES[order.status] ?? ORDER_STATUSES.pending
              const canCancel = order.status === 'pending'

              return (
                <div key={order.id} className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">{order.order_number}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {new Date(order.created_at).toLocaleDateString('ar-EG', { year: 'numeric', month: 'long', day: 'numeric' })}
                      </p>
                    </div>
                    <Badge tone={status.tone}>{status.label}</Badge>
                  </div>

                  <ul className="mt-3 space-y-1 border-t border-[var(--color-border)] pt-3 text-sm text-[var(--color-text-muted)]">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-2">
                        <span>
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

                  <div className="mt-3 flex items-center justify-between border-t border-[var(--color-border)] pt-3 text-sm font-semibold">
                    <span>الإجمالي</span>
                    <span>{formatPrice(order.total, currency)}</span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3">
                    <Link
                      to={`/track?order=${encodeURIComponent(order.order_number)}`}
                      state={{ phone: user.phone }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-secondary)] hover:underline"
                    >
                      <Truck className="size-3.5" strokeWidth={1.8} />
                      تتبّع الطلب
                    </Link>

                    {canCancel &&
                      (confirmingCancelId === order.id ? (
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-[var(--color-text-muted)]">تأكيد إلغاء الطلب؟</span>
                          <button
                            type="button"
                            onClick={() => handleCancel(order.id)}
                            disabled={cancellingId === order.id}
                            className="font-medium text-[var(--color-danger)] hover:underline disabled:opacity-50"
                          >
                            نعم، إلغاء
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingCancelId(null)}
                            className="text-[var(--color-text-muted)] hover:underline"
                          >
                            تراجع
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmingCancelId(order.id)}
                          className="text-xs font-medium text-[var(--color-danger)] hover:underline"
                        >
                          إلغاء الطلب
                        </button>
                      ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </Container>
    </div>
  )
}
