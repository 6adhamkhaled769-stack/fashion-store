import { useEffect, useState } from 'react'
import { AlertCircle, Copy, Mail } from 'lucide-react'
import toast from 'react-hot-toast'
import Button from '@/components/ui/Button'
import { listNewsletterSubscribers } from '@/services/newsletterService'

const SOURCE_LABEL = {
  home: 'الرئيسية',
  footer: 'الفوتر',
  site: 'الموقع',
}

/**
 * AdminNewsletter — قائمة إيميلات النشرة البريدية.
 *
 * الاشتراك نفسه بيتم من الرئيسية والفوتر، والصفحة دي بتعرض الإيميلات
 * اللي اتسجلت فعلًا في جدول newsletter_subscribers مع زرار "نسخ كل
 * الإيميلات" لتستخدميها في أي أداة إرسال بريد.
 */
export default function AdminNewsletter() {
  const [subscribers, setSubscribers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)

    listNewsletterSubscribers()
      .then((rows) => {
        if (!cancelled) setSubscribers(rows)
      })
      .catch(() => {
        if (!cancelled) setError('تعذّر تحميل قائمة المشتركين')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [retryKey])

  async function handleCopyAll() {
    const emails = subscribers.map((s) => s.email).join(', ')
    try {
      await navigator.clipboard.writeText(emails)
      toast.success('تم نسخ كل الإيميلات')
    } catch {
      toast.error('تعذّر النسخ من المتصفح')
    }
  }

  if (isLoading) {
    return <div className="h-64 animate-pulse rounded-[var(--radius-md)] bg-[var(--color-bg)]" />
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-[var(--font-heading)] text-2xl font-semibold">النشرة البريدية</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            {subscribers.length === 0
              ? 'لسه مفيش مشتركين'
              : `${subscribers.length} مشترك في القائمة`}
          </p>
        </div>
        {subscribers.length > 0 && (
          <Button variant="outline" size="sm" onClick={handleCopyAll}>
            <Copy className="size-4" strokeWidth={1.8} />
            نسخ كل الإيميلات
          </Button>
        )}
      </div>

      {subscribers.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)] py-16 text-center">
          <Mail className="size-10 text-[var(--color-text-muted)]" strokeWidth={1.4} />
          <p className="font-medium">مفيش اشتراكات لحد دلوقتي</p>
          <p className="max-w-xs text-sm text-[var(--color-text-muted)]">
            لما حد يشترك من الرئيسية أو الفوتر، إيميله هيظهر هنا.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg)]">
          <table className="w-full text-sm">
            <thead className="border-b border-[var(--color-border)] text-xs text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 text-start font-medium">الإيميل</th>
                <th className="px-4 py-3 text-start font-medium">المصدر</th>
                <th className="px-4 py-3 text-start font-medium">التاريخ</th>
              </tr>
            </thead>
            <tbody>
              {subscribers.map((row) => (
                <tr key={row.id} className="border-b border-[var(--color-border)] last:border-0">
                  <td className="px-4 py-3" dir="ltr">{row.email}</td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">
                    {SOURCE_LABEL[row.source] ?? row.source ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">
                    {new Date(row.created_at).toLocaleDateString('ar-EG')}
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
