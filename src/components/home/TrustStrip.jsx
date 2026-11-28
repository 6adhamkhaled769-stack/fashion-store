import { Link } from 'react-router-dom'
import { Banknote, Truck, Repeat } from 'lucide-react'
import Container from '@/components/ui/Container'

/**
 * TrustStrip — شريط ثقة تحت الـ Hero: دفع عند الاستلام، توصيل، استبدال.
 * الكلام هنا مطابق لصفحات السياسات (/shipping و /returns).
 */
const ITEMS = [
  { icon: Banknote, title: 'الدفع عند الاستلام', text: 'ادفعي لما الطلب يوصلك', to: '/shipping' },
  { icon: Truck, title: 'توصيل لكل المحافظات', text: 'الشحن حسب محافظتك', to: '/shipping' },
  { icon: Repeat, title: 'استبدال واسترجاع', text: 'خلال 14 يوم من الاستلام', to: '/returns' },
]

export default function TrustStrip() {
  return (
    <section className="border-b border-[var(--color-border)] bg-[var(--color-bg)]">
      <Container className="grid grid-cols-1 gap-4 py-6 sm:grid-cols-3">
        {ITEMS.map(({ icon: Icon, title, text, to }) => (
          <Link key={title} to={to} className="flex items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface)]">
              <Icon className="size-5 text-[var(--color-secondary)]" />
            </span>
            <span>
              <span className="block text-sm font-medium">{title}</span>
              <span className="block text-xs text-[var(--color-text-muted)]">{text}</span>
            </span>
          </Link>
        ))}
      </Container>
    </section>
  )
}
