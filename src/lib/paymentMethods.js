/**
 * طرق الدفع المعروضة في الواجهة ولوحة التحكم.
 *
 * القيم المخزَّنة في orders.payment_method:
 * - 'cod'                الدفع عند الاستلام
 * - 'transfer_wallet'    تحويل محفظة إلكترونية (اتصالات كاش وغيرها —
 *                          اسم المحفظة يُضبط من إعدادات المتجر)
 * - 'transfer_instapay'  تحويل إنستا باي
 * - 'online'             محجوز لبوابة دفع إلكتروني لاحقًا (غير متاح للعميل الآن)
 *
 * التحويل يدوي التأكيد بالكامل: الطلب يبقى payment_status='pending'
 * حتى يطابق الأدمن الإشعار في تطبيقه (المبلغ + المرسل + الوقت) ويؤكده
 * بنفسه — لا يوجد تأكيد تلقائي أبدًا، وصورة الإيصال وحدها ليست إثباتًا.
 */
export const PAYMENT_METHODS = {
  cod: { label: 'الدفع عند الاستلام', short: 'كاش' },
  transfer_wallet: { label: 'تحويل محفظة إلكترونية', short: 'محفظة' },
  transfer_instapay: { label: 'تحويل إنستا باي', short: 'إنستا باي' },
  online: { label: 'دفع إلكتروني', short: 'أونلاين' },
}

export const PAYMENT_STATUS_LABELS = {
  pending: 'بانتظار التأكيد',
  paid: 'تم استلام التحويل',
  failed: 'لم يصل التحويل',
  refunded: 'تم الاسترداد',
}

export function isTransferMethod(method) {
  return method === 'transfer_wallet' || method === 'transfer_instapay'
}

export function paymentMethodLabel(method) {
  return PAYMENT_METHODS[method]?.label ?? method
}
