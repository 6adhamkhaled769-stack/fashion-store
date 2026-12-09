import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertCircle, Banknote, Heart, PackageX, Repeat, ShoppingBag, Truck } from 'lucide-react'
import toast from 'react-hot-toast'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import ImageGallery from '@/components/product/ImageGallery'
import ColorSwatches from '@/components/product/ColorSwatches'
import SizeSelector from '@/components/product/SizeSelector'
import SizeGuide from '@/components/product/SizeGuide'
import QuantitySelector from '@/components/product/QuantitySelector'
import RelatedProducts from '@/components/product/RelatedProducts'
import Seo from '@/components/common/Seo'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { useCart } from '@/context/CartContext'
import { useWishlist } from '@/context/WishlistContext'
import { getProductBySlug } from '@/services/productsService'
import { formatPrice } from '@/utils/formatPrice'
import { cn } from '@/utils/cn'

/**
 * ProductDetails — صفحة تفاصيل المنتج (PHASE 5 + تفعيل PHASE 6).
 *
 * معرض صور، سعر وخصم، حالة المخزون، وصف، اختيار لون/مقاس/كمية،
 * منتجات ذات صلة، حالات Loading/Error/NotFound، وأزرار "أضف للسلة"
 * و"المفضلة" مفعّلة فعليًا عبر Cart/Wishlist context.
 */
export default function ProductDetails() {
  const { slug } = useParams()
  const { currency, name: storeName, contact } = useStoreConfig()
  const whatsappDigits = (contact?.whatsapp ?? '').replace(/[^0-9]/g, '')
  const { addItem } = useCart()
  const { isInWishlist, toggleItem } = useWishlist()

  const [product, setProduct] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [retryKey, setRetryKey] = useState(0)

  const [selectedColor, setSelectedColor] = useState(null)
  const [selectedSize, setSelectedSize] = useState(null)
  const [quantity, setQuantity] = useState(1)
  const [isAdding, setIsAdding] = useState(false)

  useEffect(() => {
    let cancelled = false
    setIsLoading(true)
    setError(null)
    setProduct(null)

    getProductBySlug(slug)
      .then((p) => {
        if (cancelled) return
        setProduct(p)
        setSelectedColor(p?.colors?.[0] ?? null)
        // المقاس مبيتحددش لوحده: العميلة لازم تختار بنفسها، عشان مايجلناش
        // طلب بمقاس غلط من غير ما تقصد.
        setSelectedSize(null)
        setQuantity(1)
      })
      .catch(() => {
        if (!cancelled) setError('حدث خطأ أثناء تحميل بيانات المنتج')
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [slug, retryKey])

  async function handleAddToCart() {
    // المنتجات التجريبية مالهاش طلب: مفيش أوردر بيتعمل لحاجة مش موجودة
    if (product.isDemo) return
    if (product.sizes?.length && !selectedSize) {
      toast.error('من فضلك اختاروا المقاس أولًا')
      return
    }

    // نحدّد الـ variant الدقيق (مقاس+لون) من القائمة الخام حتى يُخصَم
    // المخزون الصحيح لاحقًا عند إتمام الطلب — منتجات بلا ألوان
    // (كالأحذية بمقاس فقط) تُطابَق بالمقاس وحده.
    const matchedVariant = product.variants?.find(
      (v) =>
        (v.size ?? null) === (selectedSize ?? null) &&
        (v.colorName ?? null) === (selectedColor?.name ?? null)
    )

    setIsAdding(true)
    try {
      await addItem(product, {
        size: selectedSize,
        color: selectedColor,
        quantity,
        variantId: matchedVariant?.id ?? null,
      })
      toast.success(
        <span>
          تمت الإضافة للسلة —{' '}
          <a href="/cart" className="font-semibold underline underline-offset-2">شوفوا السلة</a>
        </span>
      )
    } finally {
      setIsAdding(false)
    }
  }

  function handleToggleWishlist() {
    toggleItem(product)
    toast.success(isInWishlist(product.id) ? 'تمت الإزالة من المفضلة' : 'تمت الإضافة للمفضلة')
  }

  if (isLoading) {
    return (
      <Container className="py-10 sm:py-14">
        <div className="grid animate-pulse grid-cols-1 gap-10 lg:grid-cols-2">
          <div className="aspect-[4/5] rounded-[var(--radius-md)] bg-[var(--color-surface)]" />
          <div className="space-y-4">
            <div className="h-4 w-1/4 rounded bg-[var(--color-surface)]" />
            <div className="h-8 w-2/3 rounded bg-[var(--color-surface)]" />
            <div className="h-6 w-1/3 rounded bg-[var(--color-surface)]" />
            <div className="h-24 w-full rounded bg-[var(--color-surface)]" />
          </div>
        </div>
      </Container>
    )
  }

  if (error) {
    return (
      <Container className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <AlertCircle className="size-10 text-[var(--color-danger)]" strokeWidth={1.4} />
        <p className="font-medium text-[var(--color-text)]">{error}</p>
        <Button variant="outline" size="sm" onClick={() => setRetryKey((k) => k + 1)}>
          إعادة المحاولة
        </Button>
      </Container>
    )
  }

  if (!product) {
    return (
      <Container className="flex flex-col items-center justify-center gap-3 py-24 text-center">
        <PackageX className="size-10 text-[var(--color-text-muted)]" strokeWidth={1.4} />
        <p className="font-medium text-[var(--color-text)]">المنتج غير موجود</p>
        <p className="max-w-xs text-sm text-[var(--color-text-muted)]">
          ربما تم حذف هذا المنتج أو أن الرابط غير صحيح.
        </p>
        <Button as={Link} to="/products" variant="outline" size="sm">
          تصفّحوا كل المنتجات
        </Button>
      </Container>
    )
  }

  // صور المعرض حسب اللون المختار: صور اللون بتيجي الأول، وبعدها باقي
  // صور المنتج (اللي من غير لون). لو اللون مالوش صور مربوطة، المعرض
  // بيفضل زي ما هو. الاختيار ده بيتمدّد على color_name المضبوط من
  // لوحة التحكم بس — مفيش تخمين من اسم الملف أو شكل الصورة.
  const galleryImages = (() => {
    const all = product.images ?? []
    const key = selectedColor?.name?.trim().toLowerCase()
    if (!key) return all
    const tagged = product.imagesByColor?.[key] ?? []
    if (!tagged.length) return all
    return [...tagged, ...all.filter((url) => !tagged.includes(url))]
  })()

  const discountPercent =
    product.oldPrice && product.oldPrice > product.price
      ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
      : null

  return (
    <div className="pb-28 pt-8 sm:pt-12 lg:pb-12">
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--color-border)] bg-[var(--color-bg)]/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-[var(--color-text)]">{product.name}</p>
            <p className="tnum text-xs text-[var(--color-text-muted)]">{formatPrice(product.price, currency)}</p>
          </div>
          <Button
            size="md"
            disabled={!product.inStock || product.isDemo}
            isLoading={isAdding}
            onClick={handleAddToCart}
            className="shrink-0"
          >
            {product.isDemo ? 'قريبًا' : product.inStock ? 'أضيفوا للسلة' : 'نفدت الكمية'}
          </Button>
        </div>
      </div>
      <Seo
        title={`${product.name} — ${storeName}`}
        description={product.description?.slice(0, 160)}
        image={product.images?.[0]}
        type="product"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          description: product.description,
          image: product.images,
          sku: product.slug,
          category: product.category,
          offers: {
            '@type': 'Offer',
            price: product.price,
            priceCurrency: 'EGP',
            availability: product.inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            url: window.location.href,
          },
        }}
      />
      <Container>
        {/* Breadcrumb */}
        <nav aria-label="مسار التصفح" className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-[var(--color-text-muted)]">
          <Link to="/" className="hover:text-[var(--color-text)]">الرئيسية</Link>
          <span>/</span>
          <Link to={`/products?category=${product.categorySlug}`} className="hover:text-[var(--color-text)]">
            {product.category}
          </Link>
          <span>/</span>
          <span className="text-[var(--color-text)]">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
          <ImageGallery
            key={selectedColor?.name ?? 'all-colours'}
            images={galleryImages}
            alt={product.name}
          />

          <div className="w-full">
            <p className="text-xs text-[var(--color-text-muted)]">{product.category}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="font-[var(--font-heading)] text-2xl font-semibold sm:text-3xl">
                {product.name}
              </h1>
              {product.isDemo && <Badge tone="muted">تجريبي</Badge>}
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              <span className="tnum text-xl font-semibold">{formatPrice(product.price, currency)}</span>
              {product.oldPrice && (
                <span className="text-sm text-[var(--color-text-muted)] line-through">
                  {formatPrice(product.oldPrice, currency)}
                </span>
              )}
              {discountPercent && <Badge tone="accent">خصم {discountPercent}٪</Badge>}
            </div>

            {product.isDemo ? (
              <p className="mt-2 text-sm font-medium text-[var(--color-text-muted)]">
                قطعة تجريبية للعرض — مش متاحة للطلب دلوقتي
              </p>
            ) : (
              <p
                className={
                  product.inStock
                    ? 'mt-2 text-sm font-medium text-[var(--color-success)]'
                    : 'mt-2 text-sm font-medium text-[var(--color-danger)]'
                }
              >
                {product.inStock ? `متوفر (${product.stockCount} قطعة متبقية)` : 'نفدت الكمية'}
              </p>
            )}

            <p className="mt-5 text-sm leading-relaxed text-[var(--color-text-muted)]">
              {product.description}
            </p>

            <div className="mt-6 space-y-5">
              <ColorSwatches colors={product.colors} selected={selectedColor} onSelect={setSelectedColor} />
              {!product.isDemo && (
                <div>
                  <SizeSelector sizes={product.sizes} selected={selectedSize} onSelect={setSelectedSize} />
                  {product.sizes?.length > 0 && (
                    <div className="mt-2.5">
                      <SizeGuide
                        whatsappDigits={whatsappDigits}
                        isBottoms={product.categorySlug === 'trousers'}
                        isMen={product.categorySlug === 'men'}
                      />
                    </div>
                  )}
                </div>
              )}
              {product.inStock && !product.isDemo && (
                <QuantitySelector value={quantity} onChange={setQuantity} max={product.stockCount} />
              )}
            </div>

            <div className="mt-7 flex items-center gap-3">
              <Button
                variant="primary"
                size="lg"
                disabled={!product.inStock || product.isDemo}
                isLoading={isAdding}
                onClick={handleAddToCart}
                className="flex-1"
              >
                <ShoppingBag className="size-4" strokeWidth={1.8} />
                {product.isDemo ? 'قريبًا' : product.inStock ? 'الإضافة للسلة' : 'نفدت الكمية'}
              </Button>
              <Button
                variant="outline"
                size="lg"
                onClick={handleToggleWishlist}
                className={cn('px-4', isInWishlist(product.id) && 'text-[var(--color-danger)]')}
                aria-label={isInWishlist(product.id) ? 'إزالة من المفضلة' : 'أضف للمفضلة'}
                aria-pressed={isInWishlist(product.id)}
              >
                <Heart className="size-4" strokeWidth={1.8} fill={isInWishlist(product.id) ? 'currentColor' : 'none'} />
              </Button>
            </div>

            {/* شريط ثقة صغير — مطابق لصفحات الشحن والاستبدال */}
            <ul className="mt-6 space-y-2.5 rounded-[var(--radius-md)] bg-[var(--color-surface)] p-4 text-sm">
              <li className="flex items-center gap-2.5">
                <Banknote className="size-4 shrink-0 text-[var(--color-secondary)]" strokeWidth={1.8} />
                الدفع عند الاستلام
              </li>
              <li className="flex items-center gap-2.5">
                <Truck className="size-4 shrink-0 text-[var(--color-secondary)]" strokeWidth={1.8} />
                <span>توصيل لكل المحافظات، <Link to="/shipping" className="underline underline-offset-2">تفاصيل الشحن</Link></span>
              </li>
              <li className="flex items-center gap-2.5">
                <Repeat className="size-4 shrink-0 text-[var(--color-secondary)]" strokeWidth={1.8} />
                <span>استبدال واسترجاع خلال 14 يوم، <Link to="/returns" className="underline underline-offset-2">التفاصيل</Link></span>
              </li>
            </ul>
            {whatsappDigits && (
              <p className="mt-3 text-xs text-[var(--color-text-muted)]">
                مش متأكدين من المقاس؟{' '}
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-[var(--color-text)] underline underline-offset-2"
                >
                  كلّمونا على واتساب
                </a>
              </p>
            )}

            <p className="mt-5 border-t border-[var(--color-border)] pt-5 text-xs leading-relaxed text-[var(--color-text-muted)]">
              {product.care}
            </p>
          </div>
        </div>
      </Container>

      <RelatedProducts categorySlug={product.categorySlug} excludeSlug={product.slug} />
    </div>
  )
}
