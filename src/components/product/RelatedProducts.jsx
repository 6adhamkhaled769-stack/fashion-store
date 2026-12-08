import { useEffect, useState } from 'react'
import Container from '@/components/ui/Container'
import SectionHeader from '@/components/home/SectionHeader'
import ProductCard from '@/components/home/ProductCard'
import { cn } from '@/utils/cn'
import { getRelatedProducts } from '@/services/productsService'

function SkeletonCard() {
  return (
    <div className="animate-pulse">
      <div className="aspect-[4/5] w-full rounded-[var(--radius-sm)] bg-[var(--color-surface)]" />
      <div className="mt-3.5 space-y-2">
        <div className="h-3 w-1/3 rounded bg-[var(--color-surface)]" />
        <div className="h-3.5 w-2/3 rounded bg-[var(--color-surface)]" />
      </div>
    </div>
  )
}

/**
 * RelatedProducts — منتجات "قد يعجبكم أيضًا" من نفس الصنف، أسفل صفحة
 * تفاصيل المنتج. يختفي القسم بالكامل لو مفيش منتجات ذات صلة (بدل
 * إظهار Empty state مزعج في نهاية صفحة منتج).
 */
export default function RelatedProducts({ categorySlug, excludeSlug }) {
  const [items, setItems] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)

    getRelatedProducts(excludeSlug, categorySlug)
      .then((res) => {
        if (!cancelled) setItems(res)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [categorySlug, excludeSlug])

  if (!isLoading && items.length === 0) return null

  const gridClass =
    isLoading || items.length >= 4
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4'
      : items.length === 3
        ? 'mx-auto max-w-4xl grid-cols-2 sm:grid-cols-3'
        : 'mx-auto max-w-xl grid-cols-2'

  return (
    <section className="border-t border-[var(--color-border)] bg-[var(--color-surface)] py-14 sm:py-20">
      <Container>
        <SectionHeader eyebrow="أكملوا الإطلالة" title="قد يعجبكم أيضًا" />

        {/* لو المنتجات أقل من 4، نضيّق الشبكة ونوسّطها بدل فراغ على جنب */}
        <div className={cn('grid gap-x-4 gap-y-8', gridClass)}>
          {isLoading
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            : items.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </Container>
    </section>
  )
}
