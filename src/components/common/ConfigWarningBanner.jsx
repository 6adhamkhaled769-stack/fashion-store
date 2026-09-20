import { TriangleAlert } from 'lucide-react'
import { isSupabaseConfigured } from '@/lib/supabaseClient'

/**
 * ConfigWarningBanner — تحذير مرئي واضح (مش بس console.warn ماحدش
 * هيشوفه) لما VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY غير مضبوطين.
 *
 * مهم جدًا لمشروع مصمَّم يُباع كقالب لعملاء مختلفين (PHASE 21):
 * أسهل غلطة ممكن تحصل عند تسليم/نشر نسخة جديدة هي نسيان ضبط
 * Environment Variables في Vercel — من غير هذا البانر، الموقع
 * "بيشتغل" شكليًا (بفضل القيم الصورية في supabaseClient.js) لكن كل
 * البيانات فاضية بصمت، وممكن ماحدش ينتبه للسبب الحقيقي.
 */
export default function ConfigWarningBanner() {
  if (isSupabaseConfigured) return null

  return (
    <div className="flex items-center justify-center gap-2 bg-[var(--color-danger)] px-4 py-2 text-center text-xs font-medium text-white">
      <TriangleAlert className="size-4 shrink-0" strokeWidth={1.8} />
      <span>
        إعدادات Supabase غير مكتملة — تأكدي من ضبط VITE_SUPABASE_URL وVITE_SUPABASE_ANON_KEY في متغيّرات البيئة ثم أعيدي النشر.
      </span>
    </div>
  )
}
