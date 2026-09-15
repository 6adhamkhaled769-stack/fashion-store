import { supabase } from '@/lib/supabaseClient'

/**
 * listCustomers — لا يوجد جدول "عملاء" منفصل، فالعميل هنا مُشتَقّ من
 * تجميع جدول orders (لكل مستخدم مسجَّل عبر user_id، أو كل زائر عبر
 * رقم هاتفه لو اشترى كضيف). هذا يعكس واقع متجر يعتمد بشكل أساسي على
 * الدفع عند الاستلام، حيث كثير من "العملاء" الحقيقيين زوّار بلا حساب.
 *
 * totalSpent يستثني الطلبات الملغاة، بنفس منطق إجمالي المبيعات في
 * "نظرة عامة" (PHASE 11).
 */
export async function listCustomers({ search } = {}) {
  const { data, error } = await supabase
    .from('orders')
    .select('user_id, customer_name, phone, email, total, status, created_at')
    .order('created_at', { ascending: false })

  if (error) {
    console.warn('[adminCustomersService] تعذّر جلب العملاء:', error.message)
    return []
  }

  const map = new Map()
  for (const o of data ?? []) {
    const key = o.user_id ?? `guest:${o.phone}`
    const existing = map.get(key) ?? {
      key,
      userId: o.user_id,
      name: o.customer_name,
      phone: o.phone,
      email: o.email,
      ordersCount: 0,
      totalSpent: 0,
      lastOrderAt: o.created_at,
    }
    existing.ordersCount += 1
    if (o.status !== 'cancelled') existing.totalSpent += Number(o.total)
    if (new Date(o.created_at) > new Date(existing.lastOrderAt)) existing.lastOrderAt = o.created_at
    map.set(key, existing)
  }

  let customers = [...map.values()].sort((a, b) => new Date(b.lastOrderAt) - new Date(a.lastOrderAt))

  if (search?.trim()) {
    const q = search.trim().toLowerCase()
    customers = customers.filter(
      (c) =>
        c.name?.toLowerCase().includes(q) ||
        c.phone?.includes(q) ||
        c.email?.toLowerCase().includes(q)
    )
  }

  return customers
}
