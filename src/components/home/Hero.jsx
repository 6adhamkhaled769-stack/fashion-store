import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatPrice } from '@/utils/formatPrice'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { getHeroProducts } from '@/services/productsService'

const AUTOPLAY_MS = 5000

/**
 * Hero — قسم الافتتاح في الصفحة الرئيسية.
 *
 * تفاعلي: خلفية القسم بالكامل تتزامن لونيًا مع لون المنتج المعروض
 * على اليمين (عبر color-mix بلون الخامة الفعلي بنسبة خفيفة فوق لون
 * خلفية المتجر)، مستوحى من نمط "hero بخلفية متحركة حسب لون المنتج"،
 * لكن بدرجات هادئة (tint) تحافظ على هوية المتجر الفاخرة بدل ألوان
 * صارخة. يتبدّل تلقائيًا كل 5 ثوانٍ، ويتوقف التبديل التلقائي عند أي
 * تفاعل يدوي من الزائر أو عند تمرير الماوس فوقه.
 *
 * منتجات الـ Hero تُجلَب فعليًا من Supabase عبر getHeroProducts —
 * PHASE 9B. نص الـ Hero التسويقي (العنوان/الوصف) بقى مأخوذًا فعليًا
 * من إعدادات المتجر (tagline/description في store_settings، PHASE
 * 15) بدل نص ثابت في الكود — إصلاح PHASE 18 (كان قبل كده hardcoded
 * ولا يتغيّر حتى لو الأدمن بدّل بيانات المتجر بالكامل لعميل تاني).
 */
export default function Hero() {
  const { tagline, description, currency } = useStoreConfig()
  const [heroProducts, setHeroProducts] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [activeIndex, setActiveIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const timerRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    getHeroProducts(4).then((res) => {
      if (!cancelled) {
        setHeroProducts(res)
        setIsLoading(false)
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  const variant = heroProducts[activeIndex]

  useEffect(() => {
    if (isPaused || heroProducts.length < 2) return undefined
    timerRef.current = setInterval(() => {
      setActiveIndex((i) => (i + 1) % heroProducts.length)
    }, AUTOPLAY_MS)
    return () => clearInterval(timerRef.current)
  }, [isPaused, heroProducts.length])

  function goPrev() {
    setActiveIndex((i) => (i - 1 + heroProducts.length) % heroProducts.length)
    setIsPaused(true)
  }
  function goNext() {
    setActiveIndex((i) => (i + 1) % heroProducts.length)
    setIsPaused(true)
  }

  const eyebrow = 'مجموعتنا المختارة'
  const ctaPrimary = { label: 'تسوّقي المجموعة', to: '/products' }
  const ctaSecondary = { label: 'وصل حديثًا', to: '/products?sort=newest' }

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative isolate overflow-hidden border-b border-[var(--color-border)] bg-[var(--color-primary)]"
    >
      {/* صورة الخلفية — بتتبدّل بنعومة مع كل منتج */}
      {!isLoading && variant && (
        <img
          key={variant.id}
          src={variant.image}
          alt=""
          className="absolute inset-0 -z-20 size-full animate-[fadeIn_0.7s_ease-out] object-cover object-[center_25%]"
        />
      )}
      {/* طبقة تعتيم لقراءة النص (أغمق ناحية النص) */}
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/35 to-black/20 lg:bg-gradient-to-l lg:from-black/70 lg:via-black/35 lg:to-transparent"
        aria-hidden="true"
      />

      <Container className="flex min-h-[30rem] items-end py-12 lg:min-h-[34rem] lg:items-center lg:py-16">
        <div className="max-w-xl text-white">
          <p className="mb-4 text-xs font-medium uppercase tracking-[0.2em] text-white/80">
            {eyebrow}
          </p>
          <h1 className="font-[var(--font-heading)] text-4xl font-semibold leading-[1.15] sm:text-5xl lg:text-[3.25rem]">
            {tagline}
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-white/85">{description}</p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button as={Link} to={ctaPrimary.to} size="lg" className="!bg-white !text-[var(--color-primary)] hover:!bg-white/90">
              {ctaPrimary.label}
            </Button>
            <Button as={Link} to={ctaSecondary.to} size="lg" variant="outline" className="!border-white !text-white hover:!bg-white/10">
              {ctaSecondary.label}
            </Button>
          </div>

          {variant && (
            <p className="mt-6 text-xs text-white/70">
              {variant.colorLabel} — {variant.name} · {formatPrice(variant.price, currency)}
            </p>
          )}

          {heroProducts.length > 1 && (
            <div className="mt-5 flex items-center gap-4">
              <button type="button" onClick={goPrev} aria-label="السابق" className="flex size-9 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25">
                <ChevronRight className="size-5" />
              </button>
              <div className="flex items-center gap-2">
                {heroProducts.map((v, i) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setActiveIndex(i)
                      setIsPaused(true)
                    }}
                    aria-label={v.name}
                    aria-pressed={i === activeIndex}
                    className={`h-1.5 rounded-full transition-all ${i === activeIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/50'}`}
                  />
                ))}
              </div>
              <button type="button" onClick={goNext} aria-label="التالي" className="flex size-9 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur hover:bg-white/25">
                <ChevronLeft className="size-5" />
              </button>
            </div>
          )}
        </div>
      </Container>
    </section>
  )
}
