import { supabase } from '@/lib/supabaseClient'

const ADMIN_ORDER_SELECT = `
  id, order_number, customer_name, phone, email, address, city, governorate, notes, status,
  payment_method, payment_status, transfer_reference, transfer_receipt_path,
  courier_name, tracking_number,
  subtotal, discount_amount, coupon_code, shipping_fee, total, created_at,
  order_items ( id, product_name, size, color_name, unit_price, quantity, line_total ),
  order_status_history ( status, created_at )
`

/**
 * listOrders — كل الطلبات (أي عميل) مرئية هنا لأن is_admin() تتجاوز
 * قيد "طلباتي فقط" في سياسة orders_select_own_or_admin. فلترة
 * الحالة والبحث تُنفَّذ في قاعدة البيانات، لا في الواجهة.
 */
export async function listOrders({ search, status } = {}) {
  let query = supabase.from('orders').select(ADMIN_ORDER_SELECT).order('created_at', { ascending: false })

  if (status) query = query.eq('status', status)
  if (search?.trim()) {
    const q = search.trim()
    query = query.or(`order_number.ilike.%${q}%,customer_name.ilike.%${q}%,phone.ilike.%${q}%`)
  }

  const { data, error } = await query
  if (error) {
    console.warn('[adminOrdersService] تعذّر جلب الطلبات:', error.message)
    return []
  }
  return (data ?? []).map((o) => ({ ...o, items: o.order_items ?? [] }))
}

/** updateOrderStatus — يغيّر حالة الطلب (pending/confirmed/preparing/shipped/delivered/cancelled). */
export async function updateOrderStatus(id, status) {
  const { error } = await supabase.from('orders').update({ status }).eq('id', id)
  if (error) throw new Error('تعذّر تحديث حالة الطلب')
}

/**
 * deleteOrder — حذف الطلب نهائيًا (الأدمن فقط). الحذف في القاعدة هو اللي
 * بيتولّى الباقي: سطور الطلب وسجل الحالات بيتمسحوا بالـ cascade، والمخزون
 * بيرجع لو الكمية لسه محجوزة، واستخدام الكوبون بيتفك. مش بنعمل أي حاجة من
 * دول هنا عشان مفيش حاجة تتحسب مرتين.
 */
export async function deleteOrder(id) {
  const { error } = await supabase.from('orders').delete().eq('id', id)
  if (error) throw new Error('تعذّر حذف الطلب')
}

/**
 * updateOrderShipping — شركة التوصيل ورقم بوليصة الشحن. الرقم ده بيظهر
 * للعميل في صفحة تتبّع الطلب، فالأدمن بيكتبه وقت الشحن.
 */
export async function updateOrderShipping(id, { courierName, trackingNumber }) {
  const { error } = await supabase
    .from('orders')
    .update({
      courier_name: courierName?.trim() || null,
      tracking_number: trackingNumber?.trim() || null,
    })
    .eq('id', id)

  if (error) throw new Error('تعذّر حفظ بيانات الشحن')
}

/**
 * markTransferPaid — تأكيد استلام التحويل يدويًا بعد مطابقة إشعار
 * التطبيق (المبلغ + المرسل + الوقت). لا يوجد تأكيد تلقائي أبدًا.
 */
export async function markTransferPaid(id) {
  const { error } = await supabase.from('orders').update({ payment_status: 'paid' }).eq('id', id)
  if (error) throw new Error('تعذّر تأكيد استلام التحويل')
}

/** markTransferNotReceived — التحويل لم يصل: يُسجَّل فشل الدفع ويُلغى الطلب. */
export async function markTransferNotReceived(id) {
  const { error } = await supabase
    .from('orders')
    .update({ payment_status: 'failed', status: 'cancelled' })
    .eq('id', id)
  if (error) throw new Error('تعذّر تحديث الطلب')
}

/**
 * getReceiptSignedUrl — رابط موقَّت قصير العمر (٥ دقائق) لصورة إيصال
 * التحويل من bucket الخاص payment-receipts. الصور ليست عامة؛ الرابط
 * الموقَّت هو الطريقة الوحيدة لعرضها ويملكه الأدمن فقط بموجب RLS.
 */
export async function getReceiptSignedUrl(path) {
  const { data, error } = await supabase.storage
    .from('payment-receipts')
    .createSignedUrl(path, 300)
  if (error || !data?.signedUrl) throw new Error('تعذّر فتح صورة الإيصال')
  return data.signedUrl
}
