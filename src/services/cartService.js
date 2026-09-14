import { supabase } from '@/lib/supabaseClient'

/**
 * cartService — طبقة وصول حقيقية لسلة المستخدم المسجَّل في Supabase
 * (جدولا cart/cart_items). تُستخدَم فقط للمستخدمين المسجَّلين — الزائر
 * غير المسجَّل يبقى يعتمد على localStorage (منطق ذلك في CartContext).
 */

const CART_ITEM_SELECT = `
  id, quantity, product_id, variant_id,
  product:products ( slug, name, price, old_price, product_images ( url, sort_order ) ),
  variant:product_variants ( size, color_name, color_hex )
`

function mapRow(row) {
  const images = [...(row.product?.product_images ?? [])].sort(
    (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
  )
  return {
    key: row.id, // معرّف صف cart_items نفسه — يكفي كمفتاح فريد للعرض والتعديل
    productId: row.product_id,
    variantId: row.variant_id,
    slug: row.product?.slug,
    name: row.product?.name,
    image: images[0]?.url ?? null,
    price: Number(row.product?.price ?? 0),
    oldPrice: row.product?.old_price ? Number(row.product.old_price) : null,
    size: row.variant?.size ?? null,
    color: row.variant?.color_name ? { name: row.variant.color_name, hex: row.variant.color_hex } : null,
    quantity: row.quantity,
  }
}

/** يجلب صف السلة الخاص بالمستخدم، وينشئه تلقائيًا لو أول مرة. */
async function getOrCreateCartId(userId) {
  const { data: existing, error: selectError } = await supabase
    .from('cart')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle()

  if (selectError) throw selectError
  if (existing) return existing.id

  const { data: created, error: insertError } = await supabase
    .from('cart')
    .insert({ user_id: userId })
    .select('id')
    .single()

  if (insertError) throw insertError
  return created.id
}

/** getCartItems — كل عناصر سلة المستخدم، جاهزة للعرض مباشرة. */
export async function getCartItems(userId) {
  try {
    const cartId = await getOrCreateCartId(userId)
    const { data, error } = await supabase.from('cart_items').select(CART_ITEM_SELECT).eq('cart_id', cartId)
    if (error) throw error
    return (data ?? []).map(mapRow)
  } catch (error) {
    console.warn('[cartService] تعذّر جلب السلة:', error.message)
    return []
  }
}

/**
 * addCartItem — يضيف منتجًا، أو يزيد الكمية لو نفس التركيبة (منتج+
 * variant) موجودة بالفعل بدل تكرار السطر.
 */
export async function addCartItem(userId, { productId, variantId, quantity }) {
  const cartId = await getOrCreateCartId(userId)

  let existingQuery = supabase
    .from('cart_items')
    .select('id, quantity')
    .eq('cart_id', cartId)
    .eq('product_id', productId)

  // ⚠️ .eq('variant_id', null) في PostgREST لا يطابق IS NULL — لازم
  // .is() صراحةً عند عدم وجود لون/مقاس محدَّد (منتج بلا variants).
  existingQuery = variantId ? existingQuery.eq('variant_id', variantId) : existingQuery.is('variant_id', null)

  const { data: existing, error: selectError } = await existingQuery.maybeSingle()
  if (selectError) throw selectError

  if (existing) {
    const { error } = await supabase
      .from('cart_items')
      .update({ quantity: existing.quantity + quantity })
      .eq('id', existing.id)
    if (error) throw error
  } else {
    const { error } = await supabase
      .from('cart_items')
      .insert({ cart_id: cartId, product_id: productId, variant_id: variantId ?? null, quantity })
    if (error) throw error
  }
}

/** updateCartItemQuantity — تُستدعى بمعرّف صف cart_items (item.key). */
export async function updateCartItemQuantity(cartItemId, quantity) {
  const { error } = await supabase.from('cart_items').update({ quantity }).eq('id', cartItemId)
  if (error) throw error
}

export async function removeCartItem(cartItemId) {
  const { error } = await supabase.from('cart_items').delete().eq('id', cartItemId)
  if (error) throw error
}

export async function clearCart(userId) {
  const cartId = await getOrCreateCartId(userId)
  const { error } = await supabase.from('cart_items').delete().eq('cart_id', cartId)
  if (error) throw error
}

/**
 * mergeLocalCartIntoRemote — تُستدعى مرة واحدة فور تسجيل الدخول، حتى
 * لا يخسر الزائر منتجات أضافها للسلة قبل تسجيل الدخول. تدمج كل سطر
 * محلي في السلة البعيدة (تجميع الكمية لو موجود بالفعل).
 */
export async function mergeLocalCartIntoRemote(userId, localItems) {
  for (const item of localItems) {
    try {
      await addCartItem(userId, {
        productId: item.productId,
        variantId: item.variantId ?? null,
        quantity: item.quantity,
      })
    } catch (error) {
      console.warn('[cartService] تعذّر دمج عنصر من السلة المحلية:', error.message)
    }
  }
}
