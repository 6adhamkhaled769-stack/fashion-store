import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import * as cartService from '@/services/cartService'

const CartContext = createContext(null)
const STORAGE_KEY = 'fashion-store:cart'

function readLocalCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function writeLocalCart(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // تجاهل أخطاء التخزين (وضع تصفح خاص مثلاً)
  }
}

function localLineKey(item) {
  return [item.productId, item.variantId ?? item.size ?? '-', item.color?.hex ?? '-'].join('|')
}

/**
 * CartProvider — يدير سلة التسوق بمنطق مزدوج (PHASE 9D):
 *
 * - **زائر غير مسجَّل**: localStorage بالكامل، مثل PHASE 6 تمامًا.
 * - **مستخدم مسجَّل**: مصدر الحقيقة هو جدولا cart/cart_items في
 *   Supabase مباشرة — تُقرأ وتُعدَّل عبر cartService.
 * - **لحظة تسجيل الدخول**: أي منتجات كانت موجودة في السلة المحلية
 *   (قبل الدخول) تُدمَج تلقائيًا في السلة البعيدة (بدل أن تُفقَد)، ثم
 *   تُمسَح من localStorage.
 *
 * واجهة useCart() (items/itemCount/subtotal/addItem/...) لم تتغيّر
 * عن PHASE 6، فلم تحتج صفحات Cart/ProductDetails أي تعديل جوهري.
 */
export function CartProvider({ children }) {
  const { user, isAuthenticated, isInitializing } = useAuth()
  const [items, setItems] = useState([])
  const [isSyncing, setIsSyncing] = useState(false)
  // هل اتحملت السلة من مصدرها الحقيقي بعد (localStorage للزائر أو Supabase للمسجّل)؟
  // قبل كده ممنوع نكتب السلة في localStorage، لأن الكتابة الأولى كانت بتحصل
  // بقيمة فاضية قبل القراءة فتضيّع سلة الزائر عند أي إعادة تحميل للصفحة.
  const [isHydrated, setIsHydrated] = useState(false)
  const hasMergedRef = useRef(false)

  // تحميل/تبديل مصدر البيانات عند تغيّر حالة تسجيل الدخول
  useEffect(() => {
    if (isInitializing) return undefined
    let cancelled = false

    async function loadForGuest() {
      setItems(readLocalCart())
      setIsHydrated(true)
    }

    async function loadForUser() {
      setIsSyncing(true)
      try {
        // دمج لمرة واحدة فقط لكل جلسة تسجيل دخول (وليس عند كل تحديث)
        if (!hasMergedRef.current) {
          const localItems = readLocalCart()
          if (localItems.length > 0) {
            await cartService.mergeLocalCartIntoRemote(user.id, localItems)
            writeLocalCart([])
          }
          hasMergedRef.current = true
        }
        const remoteItems = await cartService.getCartItems(user.id)
        if (!cancelled) setItems(remoteItems)
        if (!cancelled) setIsHydrated(true)
      } finally {
        if (!cancelled) setIsSyncing(false)
      }
    }

    if (isAuthenticated) {
      loadForUser()
    } else {
      hasMergedRef.current = false
      loadForGuest()
    }

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, isInitializing, user?.id])

  // حفظ محلي فقط في وضع الزائر — وبعد تحميل السلة فقط
  useEffect(() => {
    if (!isAuthenticated && isHydrated) writeLocalCart(items)
  }, [items, isAuthenticated, isHydrated])

  async function addItem(product, { size, color, quantity = 1, variantId = null } = {}) {
    if (isAuthenticated) {
      await cartService.addCartItem(user.id, { productId: product.id, variantId, quantity })
      setItems(await cartService.getCartItems(user.id))
      return
    }

    const newLine = {
      productId: product.id,
      variantId,
      slug: product.slug,
      name: product.name,
      image: product.images?.[0] ?? product.image,
      price: product.price,
      oldPrice: product.oldPrice ?? null,
      size: size ?? null,
      color: color ?? null,
      quantity,
    }
    const key = localLineKey(newLine)

    setItems((prev) => {
      const existing = prev.find((i) => localLineKey(i) === key)
      if (existing) {
        return prev.map((i) => (localLineKey(i) === key ? { ...i, quantity: i.quantity + quantity } : i))
      }
      return [...prev, { ...newLine, key }]
    })
  }

  async function removeItem(key) {
    if (isAuthenticated) {
      await cartService.removeCartItem(key)
      setItems((prev) => prev.filter((i) => i.key !== key))
      return
    }
    setItems((prev) => prev.filter((i) => (i.key ?? localLineKey(i)) !== key))
  }

  async function updateQuantity(key, quantity) {
    if (quantity < 1) return
    if (isAuthenticated) {
      await cartService.updateCartItemQuantity(key, quantity)
      setItems((prev) => prev.map((i) => (i.key === key ? { ...i, quantity } : i)))
      return
    }
    setItems((prev) => prev.map((i) => ((i.key ?? localLineKey(i)) === key ? { ...i, quantity } : i)))
  }

  async function clearCart() {
    if (isAuthenticated) {
      await cartService.clearCart(user.id)
    }
    setItems([])
  }

  const value = useMemo(() => {
    const itemsWithKey = items.map((i) => ({ ...i, key: i.key ?? localLineKey(i) }))
    const itemCount = items.reduce((sum, i) => sum + i.quantity, 0)
    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0)
    const totalSavings = items.reduce(
      (sum, i) => sum + (i.oldPrice ? (i.oldPrice - i.price) * i.quantity : 0),
      0
    )

    return {
      items: itemsWithKey,
      itemCount,
      subtotal,
      totalSavings,
      isSyncing,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, isSyncing, isAuthenticated])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
