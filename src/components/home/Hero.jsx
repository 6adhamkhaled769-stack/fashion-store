import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import { useStoreConfig } from '@/context/StoreConfigContext'

/**
 * Hero — بانر بعرض الشاشة كامل: الصورة ورا كل حاجة، والنص فوقها في
 * ناحية البداية (يمين في RTL) مع تدرّج كريمي بيخفّ كل ما تتحرك ناحية
 * الصورة، فالنص يفضل مقروء والصورة تفضل باينة من غير ما نعتّمها.
 *
 * التاجلاين من store_settings؛ لو فيه "…" بنقسّمه سطرين: السطر الأول
 * بلون النص، والتاني بلون باهت — نفس تكوين العناوين الكبيرة في المتاجر
 * العالمية. لو مفيش "…" بيطلع سطر واحد.
 *
 * الصورة: Pexels — cottonbro studio (https://www.pexels.com/photo/6626749/)
 * محفوظة عندنا في /hero بدل hotlink. رخصة Pexels تسمح الاستخدام التجاري.
 */
export default function Hero() {
  const { tagline } = useStoreConfig()
  const [firstLine, secondLine] = tagline.split(/\s*(?:…|\.\.\.)\s*/)

  return (
    <section className="relative isolate overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      {/* الخلفية: الصورة + التدرّج الكريمي */}
      <div className="absolute inset-y-0 left-0 w-full lg:w-[65%]" aria-hidden="true">
        <div className="size-full lg:[mask-image:linear-gradient(to_right,#000_70%,transparent_100%)] lg:[-webkit-mask-image:linear-gradient(to_right,#000_70%,transparent_100%)]">
        <picture>
          <source type="image/avif" media="(max-width: 639px)" srcSet="/hero/hero-phone-480.avif 480w, /hero/hero-phone-780.avif 780w" sizes="100vw" />
          <source type="image/avif" media="(min-width: 640px)" srcSet="/hero/hero-desktop-1200.avif 1200w, /hero/hero-desktop-1600.avif 1600w" sizes="100vw" />
          <source type="image/webp" media="(max-width: 639px)" srcSet="/hero/hero-phone-480.webp 480w, /hero/hero-phone-780.webp 780w" sizes="100vw" />
          <source type="image/webp" srcSet="/hero/hero-desktop-1200.webp 1200w, /hero/hero-desktop-1600.webp 1600w" sizes="100vw" />
          <img
            src="/hero/hero-light-desktop.jpg"
            alt=""
            width="2000"
            height="1250"
            fetchPriority="high"
            decoding="async"
            className="size-full object-cover object-center contrast-[1.06] saturate-[1.04] lg:object-[46%_30%]"
          />
        </picture>
        </div>

        {/* موبايل: التدرّج من تحت لفوق — النص قاعد على الجزء الكريمي */}
        <div className="absolute inset-0 bg-[linear-gradient(to_top,#f8f5ef_0%,rgba(248,245,239,0.96)_15%,rgba(248,245,239,0.62)_34%,rgba(248,245,239,0.16)_54%,rgba(248,245,239,0)_72%)] lg:hidden" />

        {/* ديسكتوب: التدرّج من اليمين (ناحية النص) للشمال */}
        <div className="absolute inset-0 hidden bg-[linear-gradient(to_left,rgba(248,245,239,0.86)_0%,rgba(248,245,239,0.66)_18%,rgba(248,245,239,0.34)_32%,rgba(248,245,239,0.1)_46%,rgba(248,245,239,0)_58%)] lg:block" />
      </div>

      <Container className="relative flex min-h-[86svh] items-end pb-12 pt-32 lg:min-h-[78vh] lg:items-center lg:py-24">
        <div className="flex max-w-[30rem] flex-col items-start lg:max-w-[46rem]">
          <span className="mb-5 inline-flex items-center rounded-full border border-[var(--color-text)]/25 bg-white/45 px-4 py-1 text-[11px] font-medium tracking-[0.2em] text-[var(--color-text)]/80 backdrop-blur-sm sm:mb-6">
            جديد
          </span>

          <h1 className="font-[var(--font-heading)] font-bold leading-[0.95] tracking-tight">
            <span className="block text-[clamp(2.5rem,8.5vw,4.75rem)] lg:text-[clamp(3rem,6.2vw,4.75rem)]">
              {firstLine}
            </span>
            {secondLine && (
              <span className="mt-2 block text-[clamp(1.5rem,4.6vw,2.75rem)] text-[var(--color-text)]/65 lg:mt-3">
                {secondLine}
              </span>
            )}
          </h1>

          <p className="mt-6 max-w-md text-sm leading-relaxed text-[var(--color-text-muted)] sm:text-base">
            قطع مختارة من الكولكشن — شحن لجميع المحافظات، والدفع عند الاستلام.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3 sm:mt-10">
            <Button as={Link} to="/products" size="lg" variant="secondary" className="!rounded-full !px-8">
              تسوّقوا المجموعة
              <ArrowLeft className="size-4" strokeWidth={2} aria-hidden="true" />
            </Button>
            <Button
              as={Link}
              to="/products?sort=newest"
              size="lg"
              className="!rounded-full !border !border-[var(--color-text)]/30 !bg-transparent !px-8 !text-[var(--color-text)] hover:!bg-[var(--color-text)] hover:!text-white"
            >
              وصل حديثًا
            </Button>
          </div>
        </div>
      </Container>
    </section>
  )
}
