import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import * as wishlistService from '@/services/wishlistService'

const WishlistContext = createContext(null)
const STORAGE_KEY = 'fashion-store:wishlist'

function readLocalWishlist() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function writeLocalWishlist(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // تجاهل أخطاء التخزين
  }
}

/**
 * WishlistProvider — نفس منطق CartContext المزدوج (PHASE 9D):
 * localStorage للزائر، Supabase (wishlist/wishlist_items) للمستخدم
 * المسجَّل، مع دمج تلقائي لمرة واحدة عند تسجيل الدخول.
 */
export function WishlistProvider({ children }) {
  const { user, isAuthenticated, isInitializing } = useAuth()
  const [items, setItems] = useState([])
  const hasMergedRef = useRef(false)

  useEffect(() => {
    if (isInitializing) return undefined
    let cancelled = false

    async function loadForUser() {
      if (!hasMergedRef.current) {
        const localItems = readLocalWishlist()
        if (localItems.length > 0) {
          await wishlistService.mergeLocalWishlistIntoRemote(user.id, localItems)
          writeLocalWishlist([])
        }
        hasMergedRef.current = true
      }
      const remoteItems = await wishlistService.getWishlistItems(user.id)
      if (!cancelled) setItems(remoteItems)
    }

    if (isAuthenticated) {
      loadForUser()
    } else {
      hasMergedRef.current = false
      setItems(readLocalWishlist())
    }

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, isInitializing, user?.id])

  useEffect(() => {
    if (!isAuthenticated) writeLocalWishlist(items)
  }, [items, isAuthenticated])

  function isInWishlist(productId) {
    return items.some((i) => i.id === productId)
  }

  async function toggleItem(product) {
    const alreadyIn = items.some((i) => i.id === product.id)

    if (isAuthenticated) {
      if (alreadyIn) {
        await wishlistService.removeWishlistItem(user.id, product.id)
        setItems((prev) => prev.filter((i) => i.id !== product.id))
      } else {
        await wishlistService.addWishlistItem(user.id, product.id)
        setItems((prev) => [
          ...prev,
          {
            id: product.id,
            slug: product.slug,
            name: product.name,
            image: product.images?.[0] ?? product.image,
            price: product.price,
            oldPrice: product.oldPrice ?? null,
            category: product.category,
            inStock: product.inStock,
          },
        ])
      }
      return
    }

    setItems((prev) => {
      if (alreadyIn) return prev.filter((i) => i.id !== product.id)
      return [
        ...prev,
        {
          id: product.id,
          slug: product.slug,
          name: product.name,
          image: product.images?.[0] ?? product.image,
          price: product.price,
          oldPrice: product.oldPrice ?? null,
          category: product.category,
          inStock: product.inStock,
        },
      ]
    })
  }

  async function removeItem(productId) {
    if (isAuthenticated) {
      await wishlistService.removeWishlistItem(user.id, productId)
    }
    setItems((prev) => prev.filter((i) => i.id !== productId))
  }

  const value = useMemo(
    () => ({ items, count: items.length, isInWishlist, toggleItem, removeItem }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, isAuthenticated]
  )

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export function useWishlist() {
  const ctx = useContext(WishlistContext)
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider')
  return ctx
}
