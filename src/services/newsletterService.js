import { supabase } from '@/lib/supabaseClient'

/**
 * النشرة البريدية — تخزين حقيقي لإيميلات الزوار في جدول
 * newsletter_subscribers.
 *
 * الإدراج مفتوح للزوار (RLS: newsletter_insert_public)، والقراءة
 * للأدمن فقط. التكرار مش خطأ: لو نفس الإيميل اشترك تاني بنفس النتيجة
 * "تم الاشتراك" بدون رسالة خطأ.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/**
 * subscribeToNewsletter — يسجّل الإيميل (lowercase ومTrimmed) في
 * قاعدة البيانات. `source` بيسجّل الشكل اللي اشترك منه ('footer' أو
 * 'home') عشان تعرفي أنهي مكان بيجيب اشتراكات أكتر.
 */
export async function subscribeToNewsletter(email, source = 'site') {
  const clean = String(email ?? '').trim().toLowerCase()

  if (!EMAIL_REGEX.test(clean)) {
    throw new Error('اكتبوا بريدًا إلكترونيًا صحيحًا')
  }

  // إدراج مباشر — لو الإيميل متسجّل بالفعل القاعدة بترفض بـ 23505
  // (unique violation)، وده مش خطأ من ناحية الزائرة: نعتبره نجاح.
  // (استخدام upsert هنا كان بيطلب صلاحية update للزوار، وده مش مقبول.)
  const { error } = await supabase.from('newsletter_subscribers').insert({ email: clean, source })

  if (error && error.code !== '23505') {
    throw new Error('تعذّر إتمام الاشتراك، جرّبي تاني')
  }
}

/**
 * listNewsletterSubscribers — كل الإيميلات (الأحدث أولًا). للأدمن فقط،
 * وRLS هي اللي بتفرض ده.
 */
export async function listNewsletterSubscribers() {
  const { data, error } = await supabase
    .from('newsletter_subscribers')
    .select('id, email, source, created_at')
    .order('created_at', { ascending: false })

  if (error) throw new Error('تعذّر تحميل قائمة المشتركين')
  return data ?? []
}
