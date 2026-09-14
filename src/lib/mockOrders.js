/**
 * ORDER_STATUSES — تسميات وألوان حالات الطلب المعروضة في الواجهة،
 * بنفس قيم check constraint في عمود orders.status (schema.sql).
 * هذا الملف لم يعد يحتوي بيانات تجريبية (كانت تُستخدم قبل PHASE 10B
 * قبل ربط "طلباتي" فعليًا بـ Supabase).
 */
export const ORDER_STATUSES = {
  pending: { label: 'قيد الانتظار', tone: 'muted' },
  confirmed: { label: 'مؤكد', tone: 'accent' },
  preparing: { label: 'قيد التحضير', tone: 'accent' },
  shipped: { label: 'تم الشحن', tone: 'dark' },
  delivered: { label: 'تم التسليم', tone: 'success' },
  cancelled: { label: 'ملغي', tone: 'danger' },
}
