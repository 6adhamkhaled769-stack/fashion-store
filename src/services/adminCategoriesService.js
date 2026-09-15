import { supabase } from '@/lib/supabaseClient'

const BUCKET = 'product-images' // نفس bucket صور المنتجات (عام للقراءة، أدمن للكتابة) — مجلد فرعي مخصّص للتصنيفات
const MAX_FILE_SIZE_MB = 3
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** listCategories — كل الأصناف (نشطة وغير نشطة)، مرتّبة حسب ترتيب العرض. */
export async function listCategories() {
  const { data, error } = await supabase
    .from('categories')
    .select('id, slug, name, image_url, is_active, sort_order')
    .order('sort_order')

  if (error) {
    console.warn('[adminCategoriesService] تعذّر جلب الأصناف:', error.message)
    return []
  }
  return data ?? []
}

/**
 * saveCategory — ينشئ صنفًا جديدًا أو يحدّث صنفًا موجودًا. لو مفيش
 * sort_order محدَّد لصنف جديد، بيتحط في آخر الترتيب تلقائيًا.
 */
export async function saveCategory({ id, category }) {
  if (id) {
    const { error } = await supabase.from('categories').update(category).eq('id', id)
    if (error) throw new Error('تعذّر حفظ الصنف (تأكدي أن الـ slug غير مكرر)')
    return
  }

  const { data: existing } = await supabase
    .from('categories')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle()

  const { error } = await supabase
    .from('categories')
    .insert({ ...category, sort_order: (existing?.sort_order ?? -1) + 1 })

  if (error) throw new Error('تعذّر إنشاء الصنف (تأكدي أن الـ slug غير مكرر)')
}

/** toggleCategoryActive — تفعيل/تعطيل صنف. */
export async function toggleCategoryActive(id, value) {
  const { error } = await supabase.from('categories').update({ is_active: value }).eq('id', id)
  if (error) throw new Error('تعذّر تحديث الصنف')
}

/**
 * deleteCategory — يحذف الصنف. المنتجات المرتبطة به لا تُحذف
 * (category_id تتحوّل لـ NULL بفضل on delete set null في
 * schema.sql)، فتبقى ظاهرة في المتجر بدون تصنيف بدل ما تختفي فجأة.
 */
export async function deleteCategory(id) {
  const { error } = await supabase.from('categories').delete().eq('id', id)
  if (error) throw new Error('تعذّر حذف الصنف')
}

function pathFromPublicUrl(url) {
  const marker = `/object/public/${BUCKET}/`
  const idx = url?.indexOf(marker) ?? -1
  return idx === -1 ? null : url.slice(idx + marker.length)
}

/** uploadCategoryImage — يرفع صورة الصنف وينظّف القديمة تلقائيًا لو موجودة. */
export async function uploadCategoryImage(file, previousUrl) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('صيغة الصورة غير مدعومة — استخدمي JPG أو PNG أو WEBP')
  }
  if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
    throw new Error(`حجم الصورة أكبر من ${MAX_FILE_SIZE_MB} ميجا`)
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '-')
  const path = `categories/${Date.now()}-${safeName}`

  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  })
  if (uploadError) throw new Error('تعذّر رفع الصورة')

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path)

  const oldPath = pathFromPublicUrl(previousUrl)
  if (oldPath) supabase.storage.from(BUCKET).remove([oldPath]).catch(() => {})

  return data.publicUrl
}
