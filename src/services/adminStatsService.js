import { supabase } from '@/lib/supabaseClient'

/**
 * getOverviewStats — الأرقام الأساسية في "نظرة عامة": إجمالي
 * المبيعات (باستثناء الطلبات الملغاة)، عدد الطلبات، عدد المنتجات،
 * عدد العملاء، وأحدث 5 طلبات.
 *
 * كل هذه الاستعلامات تمرّ عبر RLS بنفس طريقة أي استعلام آخر في
 * التطبيق — لكنها تنجح هنا فقط لأن is_admin() تُرجع true للمستخدم
 * الحالي (راجع سياسات orders_select_own_or_admin وما شابهها في
 * supabase/schema.sql). مفيش أي تجاوز خاص للأمان هنا.
 */
export async function getOverviewStats() {
  const [productsRes, customersRes, ordersRes] = await Promise.all([
    supabase.from('products').select('*', { count: 'exact', head: true }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'customer'),
    supabase
      .from('orders')
      .select('id, order_number, customer_name, status, total, created_at')
      .order('created_at', { ascending: false }),
  ])

  if (ordersRes.error) throw new Error('تعذّر تحميل بيانات لوحة التحكم')

  const orders = ordersRes.data ?? []
  const nonCancelled = orders.filter((o) => o.status !== 'cancelled')
  const totalSales = nonCancelled.reduce((sum, o) => sum + Number(o.total), 0)

  return {
    totalSales,
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => o.status === 'pending').length,
    totalProducts: productsRes.count ?? 0,
    totalCustomers: customersRes.count ?? 0,
    recentOrders: orders.slice(0, 5),
  }
}

/**
 * getPendingOrdersCount — عدد الطلبات اللي لسه محتاجة تأكيد (status =
 * pending). يُستخدم كإشارة تنبيه في قائمة لوحة التحكم، لأن المتجر
 * دلوقتي مبيبلّغش صاحبه بأي طريقة تانية عند وصول طلب جديد.
 */
export async function getPendingOrdersCount() {
  const { count, error } = await supabase
    .from('orders')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending')

  if (error) return 0
  return count ?? 0
}

/**
 * getBestSellingProducts — أكثر المنتجات مبيعًا حسب إجمالي الكمية في
 * order_items (باستثناء سطور الطلبات الملغاة)، مجمّعة من جهة العميل
 * لبساطة الاستعلام (حجم البيانات في هذا النطاق صغير بما يكفي).
 */
export async function getBestSellingProducts(limit = 5) {
  const { data, error } = await supabase
    .from('order_items')
    .select('product_id, product_name, quantity, orders!inner(status)')
    .neq('orders.status', 'cancelled')

  if (error) return []

  const totals = new Map()
  for (const item of data ?? []) {
    const key = item.product_id ?? item.product_name
    const existing = totals.get(key) ?? { name: item.product_name, quantity: 0 }
    existing.quantity += item.quantity
    totals.set(key, existing)
  }

  return [...totals.values()].sort((a, b) => b.quantity - a.quantity).slice(0, limit)
}
