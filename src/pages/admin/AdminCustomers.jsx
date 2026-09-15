import { useEffect, useState } from 'react'
import { AlertCircle, Search, UserCheck, Users } from 'lucide-react'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { listCustomers } from '@/services/adminCustomersService'
import { formatPrice } from '@/utils/formatPrice'

/**
 * AdminCustomers — قائمة العملاء (PHASE 14، الجزء 1/2). مُشتقّة من
 * تجميع الطلبات (راجع التعليق في adminCustomersService.js) — تشمل
 * الحسابات المسجَّلة وطلبات الزوّار معًا.
 */
export default function AdminCustomers() {
  const { currency } = useStoreConfig()
  const [customers, setCustomers] = useState([])
  const [search, setSearch] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)

    listCustomers({ search })
      .then((res) => {
        if (!cancelled) setCustomers(res)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل العملاء')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [search, retryKey])

  return (
    <div className="space-y-6">
      <h1 className="font-[var(--font-heading)] text-2xl font-semibold">العملاء</h1>

      <div className="relative max-w-md">
        <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--color-text-muted)]" strokeWidth={1.7} />
        <input
          type="text"
          placeholder="ابحث بالاسم، الهاتف، أو الإيميل..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-10 w-full rounded-[3px] border border-[var(--color-border)] bg-[var(--color-bg)] ps-9 pe-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]"
        />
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
            <div key={i} className="h-14 animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-bg)]" />
          ))}
        </div>
      )}

      {!error && !isLoading && customers.length === 0 && (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
          <Users className="size-10 text-[var(--color-text-muted)]" strokeWidth={1.4} />
          <p className="font-medium">لا يوجد عملاء مطابقون</p>
        </div>
      )}

      {!error && !isLoading && customers.length > 0 && (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)]">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-start text-xs text-[var(--color-text-muted)]">
                <th className="p-3 font-medium">العميل</th>
                <th className="p-3 font-medium">عدد الطلبات</th>
                <th className="p-3 font-medium">إجمالي الإنفاق</th>
                <th className="p-3 font-medium">آخر طلب</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.key} className="border-b border-[var(--color-border)] last:border-0">
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      {c.userId ? (
                        <UserCheck className="size-4 shrink-0 text-[var(--color-success)]" strokeWidth={1.7} />
                      ) : (
                        <Users className="size-4 shrink-0 text-[var(--color-text-muted)]" strokeWidth={1.7} />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium">{c.name}</p>
                        <p className="truncate text-xs text-[var(--color-text-muted)]">{c.phone}{c.email ? ` — ${c.email}` : ''}</p>
                      </div>
                      <Badge tone={c.userId ? 'success' : 'muted'} className="ms-1 shrink-0">
                        {c.userId ? 'مسجّل' : 'زائر'}
                      </Badge>
                    </div>
                  </td>
                  <td className="p-3">{c.ordersCount}</td>
                  <td className="p-3 font-medium">{formatPrice(c.totalSpent, currency)}</td>
                  <td className="p-3 text-[var(--color-text-muted)]">
                    {new Date(c.lastOrderAt).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric' })}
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
