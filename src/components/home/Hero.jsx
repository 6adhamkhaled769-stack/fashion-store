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

  return (
    <section className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="grid lg:min-h-[82vh] lg:grid-cols-2">
        <picture className="order-1 block w-full lg:order-2 lg:h-full">
          <source media="(max-width: 639px)" srcSet="/hero/hero-light-phone.jpg" />
          <img
            src="/hero/hero-light-desktop.jpg"
            alt=""
            aria-hidden="true"
            className="h-[54vh] min-h-[340px] w-full object-cover object-top lg:h-full lg:min-h-[82vh] lg:object-center"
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
