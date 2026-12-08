import { Link } from 'react-router-dom'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import { useStoreConfig } from '@/context/StoreConfigContext'

/**
 * Hero — بانر رئيسي على نفس بنية Overstep: صورة واحدة full-bleed بتاخد
 * 85% من طول الشاشة على الديسكتوب و60% على الموبايل، والنص الكبير فوق
 * الناحية الغامقة (يمين الشاشة في RTL)، وفوقه زرارين pill.
 *
 * الصورة: Pexels #12268081 — Victor Manuel Martínez García
 * https://www.pexels.com/photo/12268081/
 * رخصة Pexels: استخدام تجاري مسموح، والإسناد مش إلزامي (مسجّل في CREDITS.md).
 * الصورة محفوظة عندنا في /hero بدل hotlink.
 *
 * التاجلاين بييجي من store_settings، فتبديله بيحصل من صفحة الإعدادات
 * من غير أي تعديل كود. التاجلاين الحالي فيه "…" فبنقسمه سطرين عشان
 * يطلع بنفس حجم خط Overstep من غير ما يتكسر بشكل عشوائي.
 */
const SUBLINE = 'قطع شتوية مختارة بعناية'

export default function Hero() {
  const { tagline } = useStoreConfig()
  const parts = tagline.split('…')

  return (
    <section className="relative isolate flex min-h-[60vh] items-end overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-primary)] lg:min-h-[85vh] lg:items-center">
      <picture>
        <source media="(max-width: 767px)" srcSet="/hero/hero-phone.jpg" />
        <img
          src="/hero/hero-desktop.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-20 size-full object-cover object-center"
        />
      </picture>

      <div
        className="absolute inset-0 -z-10 bg-gradient-to-t from-black/90 via-black/65 to-black/35 lg:bg-gradient-to-l lg:from-black/90 lg:via-black/50 lg:to-transparent"
        aria-hidden="true"
      />

      <Container className="relative flex py-14 lg:py-0">
        <div className="flex max-w-xl flex-col items-start text-white lg:max-w-3xl">
          <span className="mb-6 inline-flex items-center rounded-full border border-white/40 px-4 py-1 text-xs tracking-widest text-white/90">
            جديد
          </span>

          <h1 className="font-[var(--font-heading)] text-[2.25rem] font-bold leading-[1.05] sm:text-5xl lg:text-6xl xl:text-[5.5rem]">
            {parts.map((part, i) => (
              <span key={i} className="block">
                {part}
                {i < parts.length - 1 ? '…' : ''}
              </span>
            ))}
          </h1>

          <p className="mt-6 text-base leading-relaxed text-white/80 sm:text-lg">{SUBLINE}</p>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Button
              as={Link}
              to="/products"
              size="lg"
              className="!rounded-full !bg-white !text-[var(--color-primary)] hover:!bg-white/90"
            >
              تسوّقوا المجموعة
            </Button>
            <Button
              as={Link}
              to="/products?sort=newest"
              size="lg"
              variant="ghost"
              className="!rounded-full !border !border-white/70 !text-white hover:!bg-white/10 hover:!text-white"
            >
              وصل حديثًا
            </Button>
          </div>
        </div>
      </Container>
    </section>
  )
}
