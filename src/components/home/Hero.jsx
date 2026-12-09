import { Link } from 'react-router-dom'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import { useStoreConfig } from '@/context/StoreConfigContext'

/**
 * Hero — بانر مقسوم نصين: الصورة في عمود والنص في عمود على خلفية كريمي،
 * عشان الصورة تبان كاملة من غير أي تعتيم، والنص ياخد مساحته لوحده.
 * الموبايل: الصورة فوق والنص تحتها.
 *
 * الصورة: Pexels — cottonbro studio (https://www.pexels.com/photo/6626749/)
 * محفوظة عندنا في /hero بدل hotlink. رخصة Pexels تسمح الاستخدام التجاري.
 *
 * التاجلاين بييجي من store_settings، فتبديله بيحصل من صفحة الإعدادات
 * من غير أي تعديل كود.
 */
export default function Hero() {
  const { tagline } = useStoreConfig()
  // اختيار نسخة الهيرو من الرابط (?hero=a|b|c) — للتجربة والمراجعة بس.
  // من غير الباراميتر بيظهر الهيرو الحالي.
  const params = new URLSearchParams(window.location.search)
  const heroVariant = ['a', 'b', 'c'].includes(params.get('hero')) ? params.get('hero') : null

  return (
    <section className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="grid lg:min-h-[82vh] lg:grid-cols-2">
        <picture className="order-1 block w-full lg:order-2 lg:h-full">
          {heroVariant ? (
            <>
              <source type="image/avif" media="(max-width: 639px)" srcSet={`/hero/${heroVariant}-phone.avif`} />
              <source type="image/avif" srcSet={`/hero/${heroVariant}-desktop.avif`} />
              <source type="image/webp" media="(max-width: 639px)" srcSet={`/hero/${heroVariant}-phone.webp`} />
              <source type="image/webp" srcSet={`/hero/${heroVariant}-desktop.webp`} />
            </>
          ) : (
            <>
              <source type="image/avif" media="(max-width: 639px)" srcSet="/hero/hero-phone-480.avif 480w, /hero/hero-phone-780.avif 780w" sizes="100vw" />
              <source type="image/avif" media="(min-width: 640px)" srcSet="/hero/hero-desktop-1200.avif 1200w, /hero/hero-desktop-1600.avif 1600w" sizes="(min-width: 1024px) 50vw, 100vw" />
              <source type="image/webp" media="(max-width: 639px)" srcSet="/hero/hero-phone-480.webp 480w, /hero/hero-phone-780.webp 780w" sizes="100vw" />
              <source type="image/webp" srcSet="/hero/hero-desktop-1200.webp 1200w, /hero/hero-desktop-1600.webp 1600w" sizes="(min-width: 1024px) 50vw, 100vw" />
            </>
          )}
          <img
            src={heroVariant ? `/hero/${heroVariant}-desktop.webp` : '/hero/hero-light-desktop.jpg'}
            alt=""
            aria-hidden="true"
            width="2000"
            height="1250"
            fetchPriority="high"
            decoding="async"
            className={
              heroVariant && heroVariant !== 'b'
                ? 'h-[54vh] min-h-[340px] w-full object-contain lg:h-full lg:min-h-[82vh]'
                : 'h-[54vh] min-h-[340px] w-full object-cover object-top lg:h-full lg:min-h-[82vh] lg:object-center'
            }
          />
        </picture>

        <Container className="order-2 flex items-center lg:order-1">
          <div className="flex max-w-xl flex-col items-start py-14 lg:py-24">
            <span className="mb-6 inline-flex items-center rounded-full border border-[var(--color-primary)]/40 px-4 py-1 text-xs tracking-widest text-[var(--color-primary)]">
              جديد
            </span>

            <h1 className="font-[var(--font-heading)] text-[2.25rem] font-bold leading-[1.05] sm:text-5xl lg:text-6xl xl:text-[5rem]">
              {tagline}
            </h1>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button as={Link} to="/products" size="lg" className="!rounded-full">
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
      </div>
    </section>
  )
}
