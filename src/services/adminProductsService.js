import { supabase } from '@/lib/supabaseClient'
import { getProductImages, deleteImage } from '@/services/productImagesService'

/**
 * adminProductsService — عمليات المنتجات من جهة لوحة التحكم فقط.
 * منفصل عمدًا عن services/productsService.js (الخاص بواجهة المتجر
 * العامة) لأن استعلامات الأدمن مختلفة الغرض: تجيب كل المنتجات (نشطة
 * وغير نشطة)، وتحتاج صلاحيات كتابة تمنحها سياسات RLS فقط لـ
 * is_admin() (راجع products_admin_insert/update/delete في
 * supabase/schema.sql).
 */

const ADMIN_PRODUCT_LIST_SELECT = `
  id, slug, name, price, old_price, is_active, is_featured, is_new, created_at,
  category:categories ( id, name ),
  product_images ( url, sort_order ),
  product_variants ( stock )
`

function mapRow(row) {
  const cover = [...(row.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]
  const totalStock = (row.product_variants ?? []).reduce((sum, v) => sum + (v.stock ?? 0), 0)

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    price: Number(row.price),
    oldPrice: row.old_price ? Number(row.old_price) : null,
    isActive: row.is_active,
    isFeatured: row.is_featured,
    isNew: row.is_new,
    categoryName: row.category?.name ?? '—',
    image: cover?.url ?? null,
    totalStock,
  }
}

/** listProducts — كل المنتجات (بغض النظر عن is_active) مع فلترة اختيارية. */
export async function listProducts({ search, categoryId } = {}) {
  let query = supabase
    .from('products')
    .select(ADMIN_PRODUCT_LIST_SELECT)
    .order('created_at', { ascending: false })

  if (search?.trim()) query = query.ilike('name', `%${search.trim()}%`)
  if (categoryId) query = query.eq('category_id', categoryId)

  const { data, error } = await query
  if (error) {
    console.warn('[adminProductsService] تعذّر جلب المنتجات:', error.message)
    return []
  }
  return (data ?? []).map(mapRow)
}

/** getAllCategoriesForAdmin — كل الأصناف بغض النظر عن is_active (لاستخدامها في نموذج المنتج وفلتر الجدول). */
export async function getAllCategoriesForAdmin() {
  const { data, error } = await supabase.from('categories').select('id, name').order('sort_order')
  if (error) return []
  return data ?? []
}

/** toggleProductFlag — تبديل is_active أو is_featured بضغطة واحدة من الجدول. */
export async function toggleProductFlag(id, field, value) {
  const { error } = await supabase.from('products').update({ [field]: value }).eq('id', id)
  if (error) throw new Error('تعذّر تحديث المنتج')
}

/**
 * deleteProduct — يحذف صور المنتج من Storage أولًا (لأن حذف الصف من
 * القاعدة وحده لا يحذف الملف الفعلي من التخزين)، ثم يحذف المنتج
 * نفسه — فتُحذف صفوف product_images و product_variants تلقائيًا
 * بفضل on delete cascade في schema.sql. سطور order_items القديمة
 * التي تشير لهذا المنتج تبقى محفوظة تاريخيًا (product_id تتحول لـ
 * NULL بفضل on delete set null)، فلا تُفقد بيانات الطلبات السابقة.
 */
export async function deleteProduct(id) {
  const images = await getProductImages(id)
  await Promise.all(images.map((img) => deleteImage(img.id, img.url).catch(() => {})))

  const { error } = await supabase.from('products').delete().eq('id', id)
  if (error) throw new Error('تعذّر حذف المنتج')
}

/**
 * getProductForEdit — منتج واحد بكل حقوله الخام (غير مُهيّأة للعرض
 * كما في productsService.js العام) + متغيّراته، لتعبئة فورم التعديل.
 */
export async function getProductForEdit(id) {
  const { data, error } = await supabase
    .from('products')
    .select(`
      id, slug, name, description, category_id, price, old_price,
      is_featured, is_new, is_best_seller, is_active, is_demo,
      product_variants ( id, size, color_name, color_hex, sku, stock ),
      product_images ( id, url, sort_order )
    `)
    .eq('id', id)
    .single()

  if (error) return null
  data.product_images = (data.product_images ?? []).sort((a, b) => a.sort_order - b.sort_order)
  return data
}

/** slugify — تحويل اسم المنتج إلى slug صالح للرابط (يبقى قابلًا للتعديل يدويًا في الفورم). */
export function slugify(text) {
  const base = text
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

  return base || `product-${Date.now().toString(36)}`
}

/**
 * saveProduct — ينشئ منتجًا جديدًا أو يحدّث منتجًا موجودًا، ثم يستبدل
 * قائمة متغيّراته بالكامل بالقائمة الحالية من الفورم (حذف القديم،
 * إدراج الجديد) — أبسط من مطابقة صف-بصف، ومناسب لحجم بيانات منتج
 * واحد (بضع متغيّرات كحد أقصى).
 */
export async function saveProduct({ id, product, variants }) {
  let productId = id

  if (id) {
    const { error } = await supabase.from('products').update(product).eq('id', id)
    if (error) throw new Error('تعذّر حفظ بيانات المنتج (تأكدي أن الـ slug غير مكرر)')
  } else {
    const { data, error } = await supabase.from('products').insert(product).select('id').single()
    if (error) throw new Error('تعذّر إنشاء المنتج (تأكدي أن الـ slug غير مكرر)')
    productId = data.id
  }

  if (id) {
    const { error: deleteError } = await supabase.from('product_variants').delete().eq('product_id', id)
    if (deleteError) throw new Error('تعذّر تحديث متغيّرات المنتج')
  }

  const variantsPayload = variants.map((v) => ({
    product_id: productId,
    size: v.size || null,
    color_name: v.colorName || null,
    color_hex: v.colorHex || null,
    sku: v.sku || null,
    stock: Number(v.stock) || 0,
  }))

  const { error: insertError } = await supabase.from('product_variants').insert(variantsPayload)
  if (insertError) throw new Error('تعذّر حفظ متغيّرات المنتج (تأكدي عدم تكرار نفس المقاس/اللون)')

  return productId
}
