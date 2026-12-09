import { Link } from 'react-router-dom'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import { useStoreConfig } from '@/context/StoreConfigContext'

/**
 * Hero — بانر رئيسي على نفس بنية Overstep: صورة واحدة full-bleed بتاخد
 * 85% من طول الشاشة على الديسكتوب و60% على الموبايل، والنص الكبير فوق
 * الناحية الغامقة (يمين الشاشة في RTL)، وفوقه زرارين pill.
 *
 * الصورة: Pexels — cottonbro studio
 * https://www.pexels.com/photo/6626749/
 * رخصة Pexels: استخدام تجاري مسموح، والإسناد مش إلزامي (مسجّل في CREDITS.md).
 * الصورة محفوظة عندنا في /hero بدل hotlink.
 *
 * التاجلاين بييجي من store_settings، فتبديله بيحصل من صفحة الإعدادات
 * من غير أي تعديل كود. عرض العمود محدود عشان يتكسر سطرين طبيعيين عند "…".
 */
export default function Hero() {
  const { tagline } = useStoreConfig()

  return (
    <section className="relative isolate flex min-h-[60vh] items-end overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-surface)] lg:min-h-[85vh] lg:items-center">
      <picture>
        <source media="(max-width: 639px)" srcSet="/hero/hero-light-phone.jpg" />
        <img
          src="/hero/hero-light-desktop.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-20 size-full object-cover object-center [filter:saturate(1.06)_contrast(1.03)]"
        />
      </picture>

      <div
        className="absolute inset-0 -z-10 bg-gradient-to-t from-white via-white/72 to-white/5 lg:bg-gradient-to-l lg:from-white lg:via-white/42 lg:to-transparent"
        aria-hidden="true"
      />

      <Container className="relative flex py-14 lg:py-0">
        <div className="flex max-w-xl flex-col items-start text-[var(--color-text)] lg:max-w-3xl">
          <span className="mb-6 inline-flex items-center rounded-full border border-[var(--color-primary)]/40 px-4 py-1 text-xs tracking-widest text-[var(--color-primary)]">
            جديد
          </span>

          <h1 className="font-[var(--font-heading)] text-[2.25rem] font-bold leading-[1.05] sm:text-5xl lg:text-6xl xl:text-[5.5rem]">
            {tagline}
          </h1>

          <div className="mt-9 flex flex-wrap items-center gap-3">
            <Button
              as={Link}
              to="/products"
              size="lg"
              className="!rounded-full"
            >
              تسوّقوا المجموعة
            </Button>
            <Button
              as={Link}
              to="/products?sort=newest"
              size="lg"
              variant="ghost"
              className="!rounded-full !border !border-[var(--color-text)]/30 !text-[var(--color-text)] hover:!bg-[var(--color-text)] hover:!text-white"
            >
              وصل حديثًا
            </Button>
          </div>
        </div>
      </Container>
    </section>
  )
}
