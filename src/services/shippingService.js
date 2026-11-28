import { supabase } from '@/lib/supabaseClient'

/**
 * رسوم الشحن حسب المحافظة — جدول shipping_rates في Supabase.
 *
 * كل صف = محافظة واحدة برسومها. لو محافظة مش موجودة أو مش مفعّلة،
 * التطبيق (والسيرفر كذلك في recalc_order_totals) بيرجع لرسوم
 * store_settings.shipping_fee الافتراضية — فمفيش حالة "شحن مجهول".
 */

/**
 * getShippingRates — خريطة { اسم المحافظة: الرسوم } للمحافظات المفعّلة.
 * عند أي فشل اتصال ترجع {} (يعني الشحن هيبقى الرسوم الافتراضية)،
 * بدل ما توقف صفحة الدفع بالكامل.
 */
export async function getShippingRates() {
  const { data, error } = await supabase
    .from('shipping_rates')
    .select('governorate, fee')
    .eq('is_active', true)

  if (error) {
    console.warn('[shippingService] تعذّر جلب أسعار الشحن، سيتم استخدام الرسوم الافتراضية. السبب:', error.message)
    return {}
  }

  return Object.fromEntries((data ?? []).map((row) => [row.governorate, Number(row.fee)]))
}

/**
 * updateShippingRates — يحفظ أسعار المحافظات (upsert على المفتاح
 * governorate). للأدمن فقط — RLS على الجدول هي اللي بتفرض ده، مش
 * الواجهة.
 */
export async function updateShippingRates(rates) {
  const payload = rates.map((rate) => ({
    governorate: rate.governorate,
    fee: Number(rate.fee) || 0,
    is_active: true,
  }))

  const { error } = await supabase
    .from('shipping_rates')
    .upsert(payload, { onConflict: 'governorate' })

  if (error) throw new Error('تعذّر حفظ أسعار الشحن')
}
