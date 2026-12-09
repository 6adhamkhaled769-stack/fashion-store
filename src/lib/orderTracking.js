/**
 * تتبّع الطلب — الخطوات، وشرح كل حالة، ومدة التوصيل المتوقعة.
 *
 * الحالات نفسها موجودة في orders.status (schema.sql)، والترتيب هنا هو
 * ترتيب رحلة الطلب الطبيعي. "ملغي" مش خطوة في الرحلة، فبيتعامل معاه
 * في الصفحة كحالة خاصة.
 */

/** خطوات الرحلة بالترتيب. */
export const TRACKING_STEPS = [
  {
    key: 'pending',
    label: 'تم استلام الطلب',
    description: 'طلبكم اتسجّل عندنا، ومحتاج تأكيد على التليفون.',
  },
  {
    key: 'confirmed',
    label: 'تم تأكيد الطلب',
    description: 'اتفقنا معاكم على الطلب، ودخل قائمة التجهيز.',
  },
  {
    key: 'preparing',
    label: 'قيد التجهيز',
    description: 'بننجهّز المنتجات ونتأكد من المقاسات والألوان قبل الشحن.',
  },
  {
    key: 'shipped',
    label: 'تم الشحن',
    description: 'الطلب خرج من المخزن ومع شركة التوصيل.',
  },
  {
    key: 'delivered',
    label: 'تم التسليم',
    description: 'الطلب وصل. نتمنى يعجبكم.',
  },
]

export const TRACKING_KEYS = TRACKING_STEPS.map((step) => step.key)

/** ترتيب الحالة في الرحلة (0 لـ 4)، أو -1 لو الحالة ملغية/غير معروفة. */
export function stepIndex(status) {
  return TRACKING_KEYS.indexOf(status)
}

/** أول موعد وصلت فيه كل حالة من سجل الطلب — { status: ISO date }. */
export function historyByStatus(history) {
  const map = {}
  for (const entry of history ?? []) {
    if (!map[entry.status]) map[entry.status] = entry.created_at
  }
  return map
}

/**
 * deliveryEstimate — مدة التوصيل المتوقعة حسب المحافظة.
 *
 * الأرقام دي منقولة حرفيًا من صفحة "الشحن والتوصيل" (pages/Policy.jsx)
 * عشان العميل ما يقراش وعد في التتبّع ووعد تاني في السياسة. لو اتغيّرت
 * المدد هناك، تتغيّر هنا كمان.
 */
export function deliveryEstimate(governorate) {
  if (!governorate) return null
  if (governorate === 'قنا') return 'من 2 لـ 3 أيام عمل'
  // الدلتا والقناة — المدة اللي اتحددت من صاحب المتجر (2–4 أيام عمل)
  if (
    [
      'الدقهلية', 'الغربية', 'الشرقية', 'القليوبية', 'المنوفية', 'البحيرة',
      'كفر الشيخ', 'دمياط', 'الإسماعيلية', 'السويس', 'بورسعيد',
    ].includes(governorate)
  ) {
    return 'من 2 لـ 4 أيام عمل'
  }
  if (['أسوان', 'البحر الأحمر', 'مطروح', 'شمال سيناء', 'جنوب سيناء', 'الوادي الجديد'].includes(governorate)) {
    return 'من 4 لـ 6 أيام عمل'
  }
  if (['أسيوط', 'سوهاج', 'المنيا', 'بني سويف', 'الفيوم', 'الأقصر'].includes(governorate)) {
    return 'من 3 لـ 4 أيام عمل'
  }
  if (['القاهرة', 'الجيزة', 'الإسكندرية'].includes(governorate)) {
    return 'من 3 لـ 5 أيام عمل'
  }
  // أي محافظة مش في القوايم اللي فوق (زي محافظة جديدة مستقبلًا) بتفضل من
  // غير وعد بمدة، والعميل بيعرف الموعد من مكالمة التأكيد.
  return null
}

/** الجملة اللي بتظهر تحت الحالة الحالية — "الخطوة الجاية". */
export function statusHint(status, { hasCourier = false } = {}) {
  switch (status) {
    case 'pending':
      return 'بنتواصل معاكم على التليفون خلال 24 ساعة لتأكيد الطلب، وبعدها بنبدأ التجهيز.'
    case 'confirmed':
      return 'طلبكم اتأكد. بنجهّزه دلوقتي وهنبلغكم أول ما يخرج للشحن.'
    case 'preparing':
      return 'بننجهّز الطلب ومحتاجين من يوم ليومين قبل الشحن.'
    case 'shipped':
      return hasCourier
        ? 'الطلب مع شركة التوصيل. المندوب بيتواصل معاكم قبل التسليم.'
        : 'الطلب خرج من المخزن وفي طريقه إليكم. المندوب بيتواصل معاكم قبل التسليم.'
    case 'delivered':
      return 'الطلب وصل بحمد الله. لو فيه أي مشكلة في المقاس أو المنتج، كلّمونا على واتساب خلال 14 يوم.'
    case 'cancelled':
      return 'الطلب ده ملغي. لو ده مش متوقع، كلّمونا على واتساب ونتحقق من السبب.'
    default:
      return ''
  }
}

/** تاريخ ووقت مقروء بالعربي (يوم/شهر/سنة + ساعة). */
export function formatDateTime(value) {
  if (!value) return ''
  return new Date(value).toLocaleString('ar-EG', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** تاريخ مختصر (يوم/شهر + ساعة) للمخطط الزمني. */
export function formatShortDateTime(value) {
  if (!value) return ''
  return new Date(value).toLocaleString('ar-EG', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}
