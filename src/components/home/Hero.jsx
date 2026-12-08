import { Link } from 'react-router-dom'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import { useStoreConfig } from '@/context/StoreConfigContext'

/**
 * Hero — صورة واحدة ثابتة (مش كاروسيل) مركّبة من صور المنتجات الحقيقية
 * على نفس خلفية الاستوديو، بنسختين: عريضة للديسكتوب وطولية للموبايل.
 * الصورة نفسها فيها تظليل ناحية النص، وفوقها تدرّج CSS إضافي عشان
 * الكلام يفضل مقروء على أي شاشة.
 *
 * النص التسويقي (العنوان/الوصف) بييجي من store_settings زي باقي الموقع،
 * فتبديل التاجلاين بيحصل من الإعدادات من غير أي تعديل كود.
 */
export default function Hero() {
  const { tagline, description } = useStoreConfig()

  return (
    <section className="relative isolate overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-primary)]">
      <picture>
        <source media="(max-width: 767px)" srcSet="/hero/hero-phone.jpg" />
        <img
          src="/hero/hero-desktop.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 -z-20 size-full object-cover object-[40%_center]"
        />
      </picture>

      <div
        className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/50 to-black/20 lg:bg-gradient-to-l lg:from-black/80 lg:via-black/40 lg:to-transparent"
        aria-hidden="true"
      />

      <Container className="flex min-h-[30rem] items-end py-12 lg:min-h-[34rem] lg:items-center lg:py-16">
        <div className="max-w-xl text-white">
          <p className="mb-4 text-xs font-medium text-white/80">مجموعتنا المختارة</p>
          <h1 className="font-[var(--font-heading)] text-4xl font-semibold leading-[1.15] sm:text-5xl lg:text-[3.25rem]">
            {tagline}
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-white/85">{description}</p>
          <div className="mt-8">
            <Button
              as={Link}
              to="/products"
              size="lg"
              className="!bg-white !text-[var(--color-primary)] hover:!bg-white/90"
            >
              تسوّقوا المجموعة
            </Button>
          </div>
        </div>
      </Container>
    </section>
  )
}
