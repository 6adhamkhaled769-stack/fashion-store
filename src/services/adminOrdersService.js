import { supabase } from '@/lib/supabaseClient'

const ADMIN_ORDER_SELECT = `
  id, order_number, customer_name, phone, email, address, city, notes, status,
  payment_method, subtotal, discount_amount, shipping_fee, total, created_at,
  order_items ( id, product_name, size, color_name, unit_price, quantity, line_total )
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
