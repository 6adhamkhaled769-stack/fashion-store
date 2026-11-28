import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertCircle, ChevronDown, Search, ShoppingBag } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '@/components/ui/Button'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { listOrders, updateOrderStatus } from '@/services/adminOrdersService'
import { ORDER_STATUSES } from '@/lib/mockOrders'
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
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o)))
      toast.success('تم تحديث حالة الطلب')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusyId(null)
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
                      <p className="text-sm">{order.address} — {order.city}</p>
                    </div>

                    {order.notes && (
                      <div>
                        <p className="mb-1 text-xs font-medium text-[var(--color-text-muted)]">ملاحظات العميل</p>
                        <p className="text-sm">{order.notes}</p>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3 text-sm">
                      <span className="text-[var(--color-text-muted)]">
                        {order.email && <>{order.email} — </>}
                        الدفع: {order.payment_method === 'cod' ? 'عند الاستلام' : order.payment_method}
                      </span>
                      <span className="font-semibold">الإجمالي: {formatPrice(order.total, currency)}</span>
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
