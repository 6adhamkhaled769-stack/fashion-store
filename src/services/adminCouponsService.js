import { supabase } from '@/lib/supabaseClient'

const SELECT = 'id, code, type, value, min_order_amount, usage_limit, times_used, expires_at, is_active, created_at'

/** listCoupons — كل الكوبونات، الأحدث أولًا. */
export async function listCoupons() {
  const { data, error } = await supabase.from('coupons').select(SELECT).order('created_at', { ascending: false })
  if (error) {
    console.warn('[adminCouponsService] تعذّر جلب الكوبونات:', error.message)
    return []
  }
  return data ?? []
}

/**
 * saveCoupon — ينشئ كوبونًا جديدًا أو يحدّث كوبونًا موجودًا. الكود
 * يُخزَّن بحروف كبيرة دائمًا (توحيد الشكل، والعمود unique أصلًا في
 * schema.sql فهيرفض أي تكرار).
 */
export async function saveCoupon({ id, coupon }) {
  const payload = { ...coupon, code: coupon.code.trim().toUpperCase() }

  if (id) {
    const { error } = await supabase.from('coupons').update(payload).eq('id', id)
    if (error) throw new Error('تعذّر حفظ الكوبون (تأكدي أن الكود غير مكرر)')
  } else {
    const { error } = await supabase.from('coupons').insert(payload)
    if (error) throw new Error('تعذّر إنشاء الكوبون (تأكدي أن الكود غير مكرر)')
  }
}

/** toggleCouponActive — تفعيل/تعطيل كوبون بضغطة واحدة. */
export async function toggleCouponActive(id, value) {
  const { error } = await supabase.from('coupons').update({ is_active: value }).eq('id', id)
  if (error) throw new Error('تعذّر تحديث الكوبون')
}

/** deleteCoupon — حذف كوبون. سجلّات coupon_usage القديمة تُحذف معه (cascade) دون أن تمسّ الطلبات نفسها. */
export async function deleteCoupon(id) {
  const { error } = await supabase.from('coupons').delete().eq('id', id)
  if (error) throw new Error('تعذّر حذف الكوبون')
}
