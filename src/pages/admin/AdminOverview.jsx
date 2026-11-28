import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertCircle, Wallet, ShoppingBag, Package, Users, TrendingUp } from 'lucide-react'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { getOverviewStats, getBestSellingProducts } from '@/services/adminStatsService'
import { ORDER_STATUSES } from '@/lib/mockOrders'
import { formatPrice } from '@/utils/formatPrice'

const STAT_CARDS = [
  { key: 'totalSales', label: 'إجمالي المبيعات', icon: Wallet, isMoney: true },
  { key: 'totalOrders', label: 'إجمالي الطلبات', icon: ShoppingBag },
  { key: 'totalProducts', label: 'إجمالي المنتجات', icon: Package },
  { key: 'totalCustomers', label: 'إجمالي العملاء', icon: Users },
]

/**
 * AdminOverview — الصفحة الرئيسية للوحة التحكم (PHASE 11، الجزء 2/2).
 * أرقام وبيانات حقيقية بالكامل من Supabase.
 */
export default function AdminOverview() {
  const { currency } = useStoreConfig()
  const [stats, setStats] = useState(null)
  const [bestSellers, setBestSellers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)

    Promise.all([getOverviewStats(), getBestSellingProducts()])
      .then(([statsRes, bestSellersRes]) => {
        if (cancelled) return
        setStats(statsRes)
        setBestSellers(bestSellersRes)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل بيانات لوحة التحكم')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [retryKey])

  if (isLoading) {
    return (
      <div className="grid animate-pulse grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-[var(--radius-md)] bg-[var(--color-bg)]" />
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
        <AlertCircle className="size-10 text-[var(--color-danger)]" strokeWidth={1.4} />
        <p className="font-medium">{error}</p>
        <Button variant="outline" size="sm" onClick={() => setRetryKey((k) => k + 1)}>
          إعادة المحاولة
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <h1 className="font-[var(--font-heading)] text-2xl font-semibold">نظرة عامة</h1>

      {/* طلبات جديدة محتاجة تأكيد — أهم حاجة في الصفحة لو موجودة */}
      {stats.pendingOrders > 0 && (
        <Link
          to="/admin/orders?status=pending"
          className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-secondary)] bg-[var(--color-surface)] px-5 py-4 transition-colors hover:bg-[var(--color-bg)]"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-[var(--color-secondary)] text-[var(--color-bg)]">
              <ShoppingBag className="size-4" strokeWidth={1.9} />
            </span>
            <div>
              <p className="font-medium">
                عندك {stats.pendingOrders} {stats.pendingOrders === 1 ? 'طلب جديد' : 'طلبات جديدة'} مستنية تأكيد
              </p>
              <p className="text-xs text-[var(--color-text-muted)]">اتأكدي من الطلب وكلّمي العميلة قبل الشحن</p>
            </div>
          </div>
          <span className="text-sm font-medium text-[var(--color-secondary)]">افتح الطلبات ←</span>
        </Link>
      )}

      {/* بطاقات الأرقام */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STAT_CARDS.map(({ key, label, icon: Icon, isMoney }) => (
          <div key={key} className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
            <div className="mb-3 inline-flex size-9 items-center justify-center rounded-full bg-[var(--color-surface)]">
              <Icon className="size-4 text-[var(--color-text)]" strokeWidth={1.7} />
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">{label}</p>
            <p className="mt-1 text-xl font-semibold">
              {isMoney ? formatPrice(stats[key], currency) : stats[key]}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* أحدث الطلبات */}
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-medium">أحدث الطلبات</h2>
            <Link to="/admin/orders" className="text-xs text-[var(--color-secondary)] hover:underline">
              عرض الكل
            </Link>
          </div>

          {stats.recentOrders.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">لا توجد طلبات بعد</p>
          ) : (
            <ul className="space-y-3">
              {stats.recentOrders.map((order) => {
                const status = ORDER_STATUSES[order.status] ?? ORDER_STATUSES.pending
                return (
                  <li key={order.id} className="flex items-center justify-between gap-2 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{order.order_number}</p>
                      <p className="truncate text-xs text-[var(--color-text-muted)]">{order.customer_name}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-medium">{formatPrice(order.total, currency)}</span>
                      <Badge tone={status.tone}>{status.label}</Badge>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {/* الأكثر مبيعًا */}
        <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
          <div className="mb-4 flex items-center gap-2">
            <TrendingUp className="size-4 text-[var(--color-text-muted)]" strokeWidth={1.7} />
            <h2 className="font-medium">الأكثر مبيعًا</h2>
          </div>

          {bestSellers.length === 0 ? (
            <p className="py-8 text-center text-sm text-[var(--color-text-muted)]">لا توجد مبيعات بعد</p>
          ) : (
            <ul className="space-y-3">
              {bestSellers.map((product, i) => (
                <li key={i} className="flex items-center justify-between gap-2 text-sm">
                  <span className="truncate">{i + 1}. {product.name}</span>
                  <span className="shrink-0 text-[var(--color-text-muted)]">{product.quantity} قطعة</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
