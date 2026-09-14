import { supabase } from '@/lib/supabaseClient'

/**
 * wishlistService — طبقة وصول حقيقية لمفضلة المستخدم المسجَّل في
 * Supabase (جدولا wishlist/wishlist_items). الزائر غير المسجَّل يبقى
 * يعتمد على localStorage (منطق ذلك في WishlistContext).
 */

const WISHLIST_ITEM_SELECT = `
  id, product_id,
  product:products (
    slug, name, price, old_price, is_active,
    category:categories ( name ),
    product_images ( url, sort_order ),
    product_variants ( stock )
  )
`

function mapRow(row) {
  const p = row.product
  if (!p) return null
  const images = [...(p.product_images ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  const stock = (p.product_variants ?? []).reduce((sum, v) => sum + (v.stock ?? 0), 0)

  return {
    wishlistItemId: row.id, // معرّف صف wishlist_items نفسه (للحذف)
    id: row.product_id, // معرّف المنتج نفسه — يطابق شكل ProductCard
    slug: p.slug,
    name: p.name,
    image: images[0]?.url ?? null,
    price: Number(p.price),
    oldPrice: p.old_price ? Number(p.old_price) : null,
    category: p.category?.name ?? '',
    inStock: stock > 0,
  }
}

async function getOrCreateWishlistId(userId) {
  const { data: existing, error: selectError } = await supabase
    .from('wishlist')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle()

  if (selectError) throw selectError
  if (existing) return existing.id

  const { data: created, error: insertError } = await supabase
    .from('wishlist')
    .insert({ user_id: userId })
    .select('id')
    .single()

  if (insertError) throw insertError
  return created.id
}

/** getWishlistItems — كل منتجات مفضلة المستخدم، جاهزة للعرض في ProductGrid. */
export async function getWishlistItems(userId) {
  try {
    const wishlistId = await getOrCreateWishlistId(userId)
    const { data, error } = await supabase
      .from('wishlist_items')
      .select(WISHLIST_ITEM_SELECT)
      .eq('wishlist_id', wishlistId)

    if (error) throw error
    return (data ?? []).map(mapRow).filter(Boolean)
  } catch (error) {
    console.warn('[wishlistService] تعذّر جلب المفضلة:', error.message)
    return []
  }
}

/** addWishlistItem — إضافة منتج (يتجاهل الخطأ بصمت لو مُضاف بالفعل). */
export async function addWishlistItem(userId, productId) {
  const wishlistId = await getOrCreateWishlistId(userId)
  const { error } = await supabase
    .from('wishlist_items')
    .insert({ wishlist_id: wishlistId, product_id: productId })

  // 23505 = unique_violation (موجود بالفعل) — ليس خطأ فعليًا هنا
  if (error && error.code !== '23505') throw error
}

/** removeWishlistItem — بمعرّف المنتج (وليس wishlist_items.id) لسهولة الاستدعاء من ProductCard. */
export async function removeWishlistItem(userId, productId) {
  const wishlistId = await getOrCreateWishlistId(userId)
  const { error } = await supabase
    .from('wishlist_items')
    .delete()
    .eq('wishlist_id', wishlistId)
    .eq('product_id', productId)
  if (error) throw error
}

/** mergeLocalWishlistIntoRemote — تُستدعى مرة واحدة فور تسجيل الدخول. */
export async function mergeLocalWishlistIntoRemote(userId, localItems) {
  for (const item of localItems) {
    try {
      await addWishlistItem(userId, item.id)
    } catch (error) {
      console.warn('[wishlistService] تعذّر دمج عنصر من المفضلة المحلية:', error.message)
    }
  }
}
