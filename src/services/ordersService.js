import { supabase } from '@/lib/supabaseClient'

const ORDER_WITH_ITEMS_SELECT = `
  id, order_number, status, payment_method, subtotal, discount_amount, shipping_fee, total, created_at,
  order_items ( id, product_name, size, color_name, unit_price, quantity, line_total )
`

/**
 * getOrdersForUser — طلبات المستخدم المسجَّل الحالي (الأحدث أولًا)،
 * مع سطور كل طلب. مفلترة تلقائيًا بواسطة RLS (orders_select_own_or_admin)
 * حتى لو نسينا `.eq('user_id', ...)`، لكن نضيفه صراحةً لوضوح النية
 * ولتقليل البيانات المنقولة.
 */
export async function getOrdersForUser(userId) {
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_WITH_ITEMS_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })

  if (error) {
    console.warn('[ordersService] تعذّر جلب الطلبات:', error.message)
    return []
  }

  return (data ?? []).map((order) => ({
    ...order,
    items: order.order_items ?? [],
  }))
}

/**
 * createOrder — ينشئ طلبًا فعليًا في Supabase (orders + order_items)
 * من محتوى السلة الحالي. يدعم الزائر (userId = null) والمستخدم
 * المسجَّل بنفس الدالة (PHASE 10).
 *
 * ملاحظة: لا يوجد خصم تلقائي من مخزون product_variants هنا من جهة
 * العميل عمدًا — العميل العادي ليس لديه صلاحية RLS للتعديل على
 * المخزون (وهذا صحيح أمنيًا). خصم المخزون يتم عبر trigger في قاعدة
 * البيانات (decrement_variant_stock — أُضيف في supabase/schema.sql
 * قسم 7) فور إدراج سطور order_items.
 *
 * أمان الأسعار (PHASE 16A): subtotal/shipping_fee/total وunit_price
 * المُرسَلة هنا من المتصفح هي قيم أولية/عرضية فقط — قاعدة البيانات
 * تتجاهلها فعليًا وتعيد حسابها من products.price الحقيقي وإعدادات
 * الشحن الفعلية (triggers fill_order_item_price + recalc_order_totals
 * في schema.sql قسم 10)، فتزوير السعر من المتصفح غير ممكن.
 */
export async function createOrder({ userId, customer, items, subtotal, shippingFee, total }) {
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      user_id: userId ?? null,
      customer_name: customer.name,
      phone: customer.phone,
      email: customer.email || null,
      address: customer.address,
      city: customer.governorate,
      notes: customer.notes || null,
      payment_method: 'cod',
      subtotal,
      shipping_fee: shippingFee,
      discount_amount: 0,
      total,
    })
    .select('id, order_number')
    .single()

  if (orderError) throw new Error('تعذّر إنشاء الطلب، حاولي مرة أخرى')

  const orderItemsPayload = items.map((item) => ({
    order_id: order.id,
    product_id: item.productId,
    variant_id: item.variantId ?? null,
    product_name: item.name,
    size: item.size ?? null,
    color_name: item.color?.name ?? null,
    unit_price: item.price,
    quantity: item.quantity,
    line_total: item.price * item.quantity,
  }))

  const { error: itemsError } = await supabase.from('order_items').insert(orderItemsPayload)

  if (itemsError) {
    console.warn('[ordersService] تم إنشاء الطلب لكن فشل حفظ بعض السطور:', itemsError.message)
  }

  return order
}

/**
 * cancelOrder — يلغي طلبًا لا يزال Pending فقط، من قِبل صاحبه.
 * سياسة orders_cancel_own_pending في RLS ترفض أي محاولة إلغاء لطلب
 * تجاوز حالة "قيد الانتظار" أو لا يخص المستخدم الحالي، فالتحقق مزدوج
 * (هنا في الواجهة، وإلزاميًا في قاعدة البيانات).
 */
export async function cancelOrder(orderId) {
  const { error } = await supabase.from('orders').update({ status: 'cancelled' }).eq('id', orderId)
  if (error) throw new Error('تعذّر إلغاء الطلب — ربما لم يعد قابلًا للإلغاء')
}
