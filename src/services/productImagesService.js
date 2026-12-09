import { supabase } from '@/lib/supabaseClient'

const BUCKET = 'product-images'
const MAX_FILE_SIZE_MB = 5
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** getProductImages — صور منتج واحد، مرتّبة بترتيب العرض (لتعبئة فورم التعديل). */
export async function getProductImages(productId) {
  const { data, error } = await supabase
    .from('product_images')
    .select('id, url, sort_order, color_name')
    .eq('product_id', productId)
    .order('sort_order')

  if (error) return []
  return data ?? []
}

function validateFile(file) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('صيغة الصورة غير مدعومة — استخدمي JPG أو PNG أو WEBP')
  }
  if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
    throw new Error(`حجم الصورة أكبر من ${MAX_FILE_SIZE_MB} ميجا`)
  }
}

/** يستخرج مسار الملف داخل الـ bucket من الرابط العام (بدل الاحتفاظ بعمود مسار إضافي). */
function pathFromPublicUrl(url) {
  const marker = `/object/public/${BUCKET}/`
  const idx = url.indexOf(marker)
  return idx === -1 ? null : url.slice(idx + marker.length)
}

/**
 * uploadAndAttachImage — يرفع ملف صورة واحد لـ Supabase Storage، ثم
 * يسجّل رابطه العام في جدول product_images بترتيب العرض المُعطى.
 * مسار التخزين يتضمّن معرّف المنتج (`{productId}/{timestamp}-{اسم
 * الملف}`) حتى لا تتصادم أسماء الملفات بين منتجات مختلفة.
 */
export async function uploadAndAttachImage(productId, file, sortOrder) {
  validateFile(file)

  const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '-')
  const path = `${productId}/${Date.now()}-${safeName}`

  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  })
  if (uploadError) throw new Error('تعذّر رفع الصورة')

  const { data: publicUrlData } = supabase.storage.from(BUCKET).getPublicUrl(path)

  const { data, error: insertError } = await supabase
    .from('product_images')
    .insert({ product_id: productId, url: publicUrlData.publicUrl, sort_order: sortOrder })
    .select('id, url, sort_order, color_name')
    .single()

  if (insertError) {
    // نظّفي الملف المرفوع لو فشل تسجيله في القاعدة، حتى لا يبقى يتيمًا في التخزين
    await supabase.storage.from(BUCKET).remove([path])
    throw new Error('تعذّر حفظ الصورة')
  }

  return data
}

/** deleteImage — يحذف الصورة من الجدول ومن Storage معًا. */
export async function deleteImage(imageId, url) {
  const { error } = await supabase.from('product_images').delete().eq('id', imageId)
  if (error) throw new Error('تعذّر حذف الصورة')

  const path = pathFromPublicUrl(url)
  if (path) await supabase.storage.from(BUCKET).remove([path])
}

/** reorderImages — يحفظ ترتيب عرض جديد لمجموعة صور (الأول = صورة الغلاف). */
export async function reorderImages(images) {
  await Promise.all(
    images.map((img, index) =>
      supabase.from('product_images').update({ sort_order: index }).eq('id', img.id)
    )
  )
}

/**
 * setImageColor — يربط صورة بلون من ألوان المنتج (نفس اسم اللون
 * المستخدم في product_variants.color_name)، أو يفضّي الربط لو
 * colorName فاضي. الصورة بلا لون بتظهر مع كل الألوان.
 *
 * مفيش أي استنتاج للّون من اسم الملف أو الرابط: اللون بيتحدّد
 * يدويًا من لوحة التحكم بس.
 */
export async function setImageColor(imageId, colorName) {
  const value = colorName?.trim() ? colorName.trim() : null
  const { data, error } = await supabase
    .from('product_images')
    .update({ color_name: value })
    .eq('id', imageId)
    .select('id, url, sort_order, color_name')
    .single()

  if (error) throw new Error('تعذّر حفظ لون الصورة')
  return data
}
