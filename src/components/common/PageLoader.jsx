import { Loader2 } from 'lucide-react'

/**
 * PageLoader — يظهر لحظيًا فقط أثناء تحميل chunk صفحة جديدة (PHASE
 * 17B: Code Splitting). في الاستخدام العادي على شبكة سريعة يمر بدون
 * أن يُلاحَظ عمليًا.
 */
export default function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="size-6 animate-spin text-[var(--color-text-muted)]" aria-hidden="true" />
    </div>
  )
}
