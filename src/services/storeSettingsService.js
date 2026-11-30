import { supabase } from '@/lib/supabaseClient'
import { defaultStoreConfig } from '@/lib/defaultStoreConfig'

/**
 * تحويل صف store_settings (أعمدة قاعدة البيانات بصيغة snake_case)
 * إلى شكل storeConfig الذي تتوقعه الواجهة (camelCase، متداخل).
 * هذه الدالة هي المكان الوحيد الذي "يعرف" شكل جدول قاعدة البيانات —
 * باقي المشروع يتعامل فقط مع شكل storeConfig الموحّد.
 */
function mapRowToStoreConfig(row) {
  if (!row) return defaultStoreConfig

  return {
    name: row.store_name || defaultStoreConfig.name,
    legalName: row.legal_name || defaultStoreConfig.legalName,
    englishName: row.english_name || defaultStoreConfig.englishName,
    tagline: row.tagline || defaultStoreConfig.tagline,
    description: row.store_description || defaultStoreConfig.description,

    logoUrl: row.logo_url ?? null,
    faviconUrl: row.favicon_url ?? null,

    colors: {
      primary: row.primary_color || defaultStoreConfig.colors.primary,
      secondary: row.secondary_color || defaultStoreConfig.colors.secondary,
    },

    currency: row.currency || defaultStoreConfig.currency,
    shippingFee: row.shipping_fee ?? defaultStoreConfig.shippingFee,

    contact: {
      phone: row.phone || defaultStoreConfig.contact.phone,
      whatsapp: row.whatsapp || defaultStoreConfig.contact.whatsapp,
      email: row.email || defaultStoreConfig.contact.email,
      address: row.address || defaultStoreConfig.contact.address,
    },

    social: {
      instagram: row.instagram || defaultStoreConfig.social.instagram,
      facebook: row.facebook || defaultStoreConfig.social.facebook,
      tiktok: row.tiktok || defaultStoreConfig.social.tiktok,
    },

    announcement: row.announcement || defaultStoreConfig.announcement,

    transfer: {
      enabled: row.transfer_enabled ?? defaultStoreConfig.transfer.enabled,
      walletName: row.transfer_wallet_name || defaultStoreConfig.transfer.walletName,
      walletNumber: row.transfer_wallet_number || defaultStoreConfig.transfer.walletNumber,
      instapayHandle: row.instapay_handle || defaultStoreConfig.transfer.instapayHandle,
    },
  }
}

/**
 * getStoreSettings — يجلب صف الإعدادات الوحيد (id=1) من Supabase.
 * عند أي فشل (لا اتصال، الجدول غير موجود بعد، إلخ) يرجع
 * defaultStoreConfig كـ fallback آمن حتى لا ينهار المتجر بالكامل —
 * ويُسجّل تحذيرًا واضحًا في الـ console يشرح السبب.
 */
export async function getStoreSettings() {
  const { data, error } = await supabase
    .from('store_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle()

  if (error) {
    console.warn(
      '[storeSettingsService] تعذّر جلب إعدادات المتجر من Supabase، سيتم استخدام القيم الافتراضية. السبب:',
      error.message
    )
    return defaultStoreConfig
  }

  return mapRowToStoreConfig(data)
}

/**
 * updateStoreSettings — يحفظ إعدادات المتجر (PHASE 15). upsert جزئي:
 * الأعمدة غير المُرسَلة هنا (مثل logo_url أو الألوان لو الفورم الحالي
 * لا يعدّلها) تبقى كما هي ولا تُصفَّر — سلوك Supabase upsert القياسي.
 */
export async function updateStoreSettings(config) {
  const payload = {
    id: 1,
    store_name: config.name,
    legal_name: config.legalName || null,
    english_name: config.englishName || null,
    tagline: config.tagline || null,
    store_description: config.description || null,
    announcement: config.announcement || null,
    phone: config.contact?.phone || null,
    whatsapp: config.contact?.whatsapp || null,
    email: config.contact?.email || null,
    address: config.contact?.address || null,
    instagram: config.social?.instagram || null,
    facebook: config.social?.facebook || null,
    tiktok: config.social?.tiktok || null,
    shipping_fee: Number(config.shippingFee) || 0,
    currency: config.currency,
  }

  if (config.transfer) {
    payload.transfer_enabled = Boolean(config.transfer.enabled)
    payload.transfer_wallet_name = config.transfer.walletName || null
    payload.transfer_wallet_number = config.transfer.walletNumber || null
    payload.instapay_handle = config.transfer.instapayHandle || null
  }

  if (config.colors?.primary) payload.primary_color = config.colors.primary
  if (config.colors?.secondary) payload.secondary_color = config.colors.secondary
  if (config.logoUrl !== undefined) payload.logo_url = config.logoUrl
  if (config.faviconUrl !== undefined) payload.favicon_url = config.faviconUrl

  const { error } = await supabase.from('store_settings').upsert(payload)
  if (error) throw new Error('تعذّر حفظ إعدادات المتجر')
}

const ASSETS_BUCKET = 'store-assets'
const MAX_ASSET_SIZE_MB = 2
const ALLOWED_ASSET_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'image/x-icon']

function pathFromAssetUrl(url) {
  const marker = `/object/public/${ASSETS_BUCKET}/`
  const idx = url?.indexOf(marker) ?? -1
  return idx === -1 ? null : url.slice(idx + marker.length)
}

/**
 * uploadStoreAsset — يرفع الشعار أو الأيقونة (favicon) لـ Storage
 * ويرجع رابطه العام. `kind` يكون 'logo' أو 'favicon' فقط (يُستخدم في
 * اسم الملف للتمييز، لا أثر وظيفي آخر له). لا يحفظ في store_settings
 * تلقائيًا — الاستدعاء المسؤول (AdminSettings) يحفظه ضمن باقي الفورم
 * عبر updateStoreSettings().
 */
export async function uploadStoreAsset(kind, file, previousUrl) {
  if (!ALLOWED_ASSET_TYPES.includes(file.type)) {
    throw new Error('صيغة الملف غير مدعومة — استخدمي PNG أو JPG أو SVG أو ICO')
  }
  if (file.size > MAX_ASSET_SIZE_MB * 1024 * 1024) {
    throw new Error(`حجم الملف أكبر من ${MAX_ASSET_SIZE_MB} ميجا`)
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, '-')
  const path = `${kind}-${Date.now()}-${safeName}`

  const { error: uploadError } = await supabase.storage.from(ASSETS_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  })
  if (uploadError) throw new Error('تعذّر رفع الملف')

  const { data } = supabase.storage.from(ASSETS_BUCKET).getPublicUrl(path)

  // نظّفي الملف القديم بعد نجاح رفع الجديد (بأفضل جهد — فشل الحذف هنا لا يوقف العملية)
  const oldPath = pathFromAssetUrl(previousUrl)
  if (oldPath) {
    supabase.storage.from(ASSETS_BUCKET).remove([oldPath]).catch(() => {})
  }

  return data.publicUrl
}
