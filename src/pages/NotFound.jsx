import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import Seo from '@/components/common/Seo'

/**
 * NotFound — صفحة 404 (PHASE 17A). noIndex دايمًا حتى لا تُفهرَس
 * صفحات غير موجودة عن طريق الخطأ في نتائج البحث.
 */
export default function NotFound() {
  return (
    <Container className="flex flex-col items-center justify-center gap-3 py-24 text-center">
      <Seo title="الصفحة غير موجودة" noIndex />
      <Compass className="size-10 text-[var(--color-text-muted)]" strokeWidth={1.4} />
      <h1 className="font-[var(--font-heading)] text-2xl font-semibold">الصفحة غير موجودة</h1>
      <p className="max-w-xs text-sm text-[var(--color-text-muted)]">
        الرابط اللي دخلتي عليه غير صحيح أو تم نقل الصفحة.
      </p>
      <Button as={Link} to="/" variant="primary" size="md" className="mt-2">
        الرجوع للرئيسية
      </Button>
    </Container>
  )
}
