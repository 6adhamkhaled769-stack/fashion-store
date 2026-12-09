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
 * createOrder — ينشئ طلبًا فعليًا (orders + order_items) عبر دالة
 * قاعدة بيانات واحدة (create_order RPC — أُضيفت في schema.sql قسم 11،
 * PHASE 16B) تُنفَّذ كعملية واحدة متكاملة (atomic):
 *
 * - لو نفدت الكمية المطلوبة لأي منتج، العملية بالكامل تتراجع ولا
 *   يُنشأ أي طلب "يتيم" بلا منتجات.
 * - المستخدم المرتبط بالطلب يُحدَّد من جلسة الدخول الفعلية في
 *   قاعدة البيانات (auth.uid())، وليس من أي شيء نرسله هنا — فلا يمكن
 *   لأي زائر أن يسجّل طلبًا باسم مستخدم آخر.
 * - الأسعار والإجمالي يُعاد حسابهم بالكامل من جهة القاعدة (PHASE 16A)
 *   بغض النظر عمّا نرسله في unit_price هنا.
 *
 * لكل هذا، لا حاجة لإرسال userId أو subtotal/shippingFee/total من
 * هنا أصلًا — القاعدة تتولّى كل ذلك بشكل صحيح ومضمون.
 */
export async function createOrder({ customer, items, paymentMethod = 'cod', transferReference, transferReceiptPath, couponCode }) {
  const payload = {
    customer_name: customer.name,
    phone: customer.phone,
    email: customer.email || null,
    address: customer.address,
    city: customer.city,
    governorate: customer.governorate,
    notes: customer.notes || null,
    payment_method: paymentMethod,
    items: items.map((item) => ({
      product_id: item.productId,
      variant_id: item.variantId ?? null,
      product_name: item.name,
      size: item.size ?? null,
      color_name: item.color?.name ?? null,
      unit_price: item.price,
      quantity: item.quantity,
    })),
  }

  // كود الخصم: الموقع بيبعت الكود بس، والقاعدة هي اللي بتتحقق منه
  // وبتحدّد قيمة الخصم (منعًا لأي تلاعب في المبلغ من المتصفح).
  if (couponCode?.trim()) payload.coupon_code = couponCode.trim().toUpperCase()

  // بيانات التحويل (محفظة إلكترونية / إنستا باي) — تُرسَل فقط مع طرق
  // التحويل، والتحقق الإلزامي منها في قاعدة البيانات (create_order):
  // تفعيل الخيار من الإعدادات + صحة المرجع حسب الطريقة.
  if (paymentMethod === 'transfer_wallet' || paymentMethod === 'transfer_instapay') {
    payload.transfer_reference = transferReference?.trim() || null
    payload.transfer_receipt_path = transferReceiptPath || null
  }

  const { data, error } = await supabase.rpc('create_order', { payload })

  if (error) {
    // رسائل الاستثناءات القادمة من الدالة (نفاد المخزون، حقل ناقص...)
    // مكتوبة بالفعل بالعربي وجاهزة للعرض مباشرة للمستخدم.
    throw new Error(error.message || 'تعذّر إنشاء الطلب، حاولي مرة أخرى')
  }

  return data?.[0]
}

/**
 * trackOrder — حالة طلب واحد لصاحبه أو للزائر اللي معاه رقم الطلب
 * ورقم التليفون اللي طلب بيه. الدالة track_order في قاعدة البيانات
 * هي اللي بتتحقق (الزائر مالوش حساب، وسياسة RLS بتمنعه يقرأ orders
 * مباشرة)، وبترجع null لو البيانات مش مطابقة.
 */
export async function trackOrder(orderNumber, phone) {
  const { data, error } = await supabase.rpc('track_order', {
    p_order_number: orderNumber,
    p_phone: phone,
  })

  if (error) throw new Error(error.message || 'تعذّر جلب حالة الطلب')
  return data
}

const RECEIPTS_BUCKET = 'payment-receipts'
const MAX_RECEIPT_SIZE_MB = 5
const ALLOWED_RECEIPT_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/**
 * uploadTransferReceipt — يرفع صورة إيصال التحويل إلى bucket خاص
 * (payment-receipts) ويرجع مسارها فقط (وليس رابطًا عامًا — الصور
 * خاصة ولا يقرأها إلا الأدمن عبر رابط موقَّت). اختيارية: الطلب يمكن
 * أن يُنشأ بدون إيصال ويُطابَق بالمرجع والمبلغ والوقت.
 */
export async function uploadTransferReceipt(file) {
  if (!ALLOWED_RECEIPT_TYPES.includes(file.type)) {
    throw new Error('صيغة الصورة غير مدعومة — استخدمي JPG أو PNG أو WebP')
  }
  if (file.size > MAX_RECEIPT_SIZE_MB * 1024 * 1024) {
    throw new Error(`حجم الصورة أكبر من ${MAX_RECEIPT_SIZE_MB} ميجا`)
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const random = Math.random().toString(36).slice(2, 10)
  const path = `receipt-${Date.now()}-${random}.${ext}`

  const { error } = await supabase.storage.from(RECEIPTS_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  })
  if (error) throw new Error('تعذّر رفع صورة الإيصال — أكملوا الطلب بدونها أو حاولي مرة أخرى')

  return path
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
