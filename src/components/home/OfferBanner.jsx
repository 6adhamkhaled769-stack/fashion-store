import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import ImageWithFallback from '@/components/common/ImageWithFallback'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { getActivePromoCoupon } from '@/services/productsService'
import { formatPrice } from '@/utils/formatPrice'

const BANNER_IMAGE = 'https://loremflickr.com/1400/1000/fashion,sale,studio?lock=601'

/**
 * OfferBanner — بانر عروض بعرض كامل، مبني على **كوبون نشط حقيقي**
 * فعليًا من قاعدة البيانات (PHASE 18: كان قبل كده نص وهمي ثابت
 * "خصم 30٪" من mockData.js حتى لو مفيش أي عرض حقيقي — مشكلة ثقة
 * حقيقية مع العميل، مش مجرد بيانات تجريبية). لو مفيش كوبون نشط، يختفي
 * القسم بالكامل بدل ما يعرض عرضًا وهميًا.
 */
export default function OfferBanner() {
  const { currency } = useStoreConfig()
  const [coupon, setCoupon] = useState(undefined) // undefined = لسه بيحمّل، null = مفيش عرض

  useEffect(() => {
    let cancelled = false
    getActivePromoCoupon().then((res) => {
      if (!cancelled) setCoupon(res)
    })
    return () => {
      cancelled = true
    }
  }, [])

  if (!coupon) return null

  const discountLabel = coupon.type === 'percentage' ? `${coupon.value}٪` : formatPrice(coupon.value, currency)
  const minOrderNote = coupon.min_order_amount > 0 ? ` على الطلبات فوق ${formatPrice(coupon.min_order_amount, currency)}` : ''

  return (
    <section className="py-14 sm:py-20">
      <Container>
        <div className="relative overflow-hidden rounded-[var(--radius-lg)]">
          <ImageWithFallback src={BANNER_IMAGE} alt="عرض خاص" className="aspect-[16/10] w-full sm:aspect-[21/9]" />

          <div className="absolute inset-0 bg-gradient-to-t from-[var(--color-primary)]/85 via-[var(--color-primary)]/20 to-transparent" />

          <div className="absolute inset-x-0 bottom-0 p-6 text-center sm:p-10 md:text-start">
            <div className="mx-auto max-w-lg md:mx-0">
              <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-[var(--color-primary-foreground)]/80">
                عرض لفترة محدودة
              </p>
              <h2 className="font-[var(--font-heading)] text-2xl font-semibold text-[var(--color-primary-foreground)] sm:text-3xl">
                خصم {discountLabel}{minOrderNote}
              </h2>
              <p className="mt-2 text-sm text-[var(--color-primary-foreground)]/85 sm:text-base" dir="ltr">
                استخدمي كود <strong className="font-semibold">{coupon.code}</strong> عند الدفع
              </p>
              <Button as={Link} to="/products" variant="secondary" size="lg" className="mt-6">
                تسوّقي الآن
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}
