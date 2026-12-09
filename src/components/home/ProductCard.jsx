import { Link, useNavigate } from 'react-router-dom'
import { Heart, ShoppingBag } from 'lucide-react'
import toast from 'react-hot-toast'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { useWishlist } from '@/context/WishlistContext'
import { useCart } from '@/context/CartContext'
import ImageWithFallback from '@/components/common/ImageWithFallback'
import Badge from '@/components/ui/Badge'
import { formatPrice } from '@/utils/formatPrice'
import { cn } from '@/utils/cn'

/**
 * ProductCard — بطاقة منتج موحّدة تُستخدم في الصفحة الرئيسية، صفحة
 * المنتجات، نتائج البحث، والمنتجات ذات الصلة.
 *
 * زر المفضلة مفعّل فعليًا (PHASE 6) عبر WishlistContext.
 */
export default function ProductCard({ product }) {
  const { currency } = useStoreConfig()
  const { isInWishlist, toggleItem } = useWishlist()
  const { addItem } = useCart()
  const navigate = useNavigate()
  const { id, slug, name, category, price, oldPrice, image, isNew, inStock, isDemo } = product
  const inWishlist = isInWishlist(id)
  const needsSize = Boolean(product.sizes?.length)

  function handleQuickAdd(e) {
    // المنتجات التجريبية مش للبيع: الضغط بيفتح صفحة المنتج بس
    if (isDemo) return
    e.preventDefault()
    e.stopPropagation()
    if (needsSize || !inStock) {
      navigate(`/products/${slug}`)
      return
    }
    addItem(product, {
      size: null,
      color: product.colors?.[0] ?? null,
      quantity: 1,
      variantId: product.variants?.[0]?.id ?? null,
    })
    toast.success(
      <span>
        تمت الإضافة للسلة —{' '}
        <a href="/cart" className="font-semibold underline underline-offset-2">شوفوا السلة</a>
      </span>
    )
  }

  const discountPercent =
    oldPrice && oldPrice > price ? Math.round(((oldPrice - price) / oldPrice) * 100) : null

  function handleToggleWishlist(e) {
    e.preventDefault()
    toggleItem(product)
    toast.success(inWishlist ? 'تمت الإزالة من المفضلة' : 'تمت الإضافة للمفضلة')
  }

  return (
    <Link to={`/products/${slug}`} className="group block overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-white transition-shadow duration-300 hover:shadow-[0_12px_32px_-14px_rgba(20,18,15,0.25)]">
      <div className="relative aspect-[4/5] w-full">
        <ImageWithFallback
          src={image}
          alt={name}
          className="h-full w-full"
          imgClassName="transition-transform duration-500 group-hover:scale-[1.04]"
        />

        {/* Badges */}
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <div className="flex flex-col gap-1.5">
            {isDemo && <Badge tone="muted">تجريبي</Badge>}
            {isNew && <Badge tone="dark">جديد</Badge>}
            {discountPercent && <Badge tone="accent">خصم {discountPercent}٪</Badge>}
          </div>
          <button
            type="button"
            onClick={handleToggleWishlist}
            aria-label={inWishlist ? 'إزالة من المفضلة' : 'أضف للمفضلة'}
            aria-pressed={inWishlist}
            title={inWishlist ? 'إزالة من المفضلة' : 'أضف للمفضلة'}
            className={cn(
              'inline-flex size-10 shrink-0 items-center justify-center rounded-[3px] bg-[var(--color-bg)]/90 backdrop-blur transition-colors',
              inWishlist ? 'text-[var(--color-danger)]' : 'text-[var(--color-text)] hover:text-[var(--color-secondary)]'
            )}
          >
            <Heart className="size-4" strokeWidth={1.6} fill={inWishlist ? 'currentColor' : 'none'} aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleQuickAdd}
          className="absolute inset-x-3 bottom-3 flex items-center justify-center gap-1.5 rounded-[3px] bg-[var(--color-bg)]/95 px-3 py-2.5 text-xs font-semibold text-[var(--color-text)] backdrop-blur transition-all duration-200 md:translate-y-1 md:opacity-0 md:group-hover:translate-y-0 md:group-hover:opacity-100"
        >
          <ShoppingBag className="size-3.5" strokeWidth={1.8} aria-hidden="true" />
          {isDemo ? 'قريبًا' : !inStock ? 'نفدت الكمية' : needsSize ? 'اختاروا المقاس' : 'أضيفوا للسلة'}
        </button>

        {!inStock && !isDemo && (
          <div className="absolute inset-0 flex items-center justify-center bg-[var(--color-bg)]/70">
            <span className="rounded-[3px] bg-[var(--color-text)] px-3 py-1.5 text-xs font-medium text-[var(--color-bg)]">
              نفدت الكمية
            </span>
          </div>
        )}
      </div>

      <div className="space-y-1 px-3 pb-4 pt-3">
        {category && (
          <p className="text-xs text-[var(--color-text-muted)]">{category}</p>
        )}
        <h3 className="line-clamp-2 min-h-[2.75em] text-sm font-medium leading-snug text-[var(--color-text)]">{name}</h3>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'tnum text-sm font-semibold',
              oldPrice ? 'text-[var(--color-secondary)]' : 'text-[var(--color-text)]'
            )}
          >
            {formatPrice(price, currency)}
          </span>
          {oldPrice && (
            <span className="text-xs text-[var(--color-text-muted)] line-through">
              {formatPrice(oldPrice, currency)}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}
