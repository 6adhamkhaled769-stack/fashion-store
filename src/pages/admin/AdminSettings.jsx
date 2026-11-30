import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import Button from '@/components/ui/Button'
import AssetUploader from '@/components/admin/AssetUploader'
import ColorField from '@/components/admin/ColorField'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { updateStoreSettings } from '@/services/storeSettingsService'
import { updateShippingRates } from '@/services/shippingService'
import { EGYPT_GOVERNORATES } from '@/lib/egyptGovernorates'

const inputClass =
  'h-11 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]'

// القيمة المخزَّنة فعليًا في currency هي رمز العملة الظاهر للعميل
// مباشرة (راجع defaultStoreConfig.js و seed.sql) — وليس كود ISO
// (EGP/SAR...)، لأن formatPrice() يلصقه مباشرة بعد الرقم في كل
// الموقع دون أي تحويل. لو غيّرتيه هنا لازم يكون بنفس شكل العرض.
const CURRENCIES = [
  { symbol: 'ج.م', label: 'جنيه مصري (ج.م)' },
  { symbol: 'ر.س', label: 'ريال سعودي (ر.س)' },
  { symbol: 'د.إ', label: 'درهم إماراتي (د.إ)' },
  { symbol: '$', label: 'دولار أمريكي ($)' },
]

/**
 * AdminSettings — إعدادات المتجر (PHASE 15، مكتملة).
 *
 * القلب الحقيقي لفكرة "قالب قابل لإعادة البيع": كل حقل هنا بيتكتب
 * فورًا في جدول store_settings ويظهر أثره على الهيدر/الفوتر/كل
 * الموقع بدون أي تعديل في الكود — بمجرد تغيير هذه القيم (بما فيها
 * الشعار والأيقونة والألوان) يمكن تحويل نفس المشروع لمتجر عميل تاني
 * بالكامل.
 */
export default function AdminSettings() {
  const storeConfig = useStoreConfig()
  const { isLoading: isConfigLoading, refreshStoreConfig } = storeConfig

  const [form, setForm] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [rates, setRates] = useState(null)
  const [isSavingRates, setIsSavingRates] = useState(false)

  useEffect(() => {
    if (isConfigLoading || form) return
    setForm({
      name: storeConfig.name || '',
      legalName: storeConfig.legalName || '',
      englishName: storeConfig.englishName || '',
      tagline: storeConfig.tagline || '',
      description: storeConfig.description || '',
      announcement: storeConfig.announcement || '',
      shippingFee: storeConfig.shippingFee ?? 0,
      currency: storeConfig.currency || 'EGP',
      logoUrl: storeConfig.logoUrl || null,
      faviconUrl: storeConfig.faviconUrl || null,
      colors: { ...storeConfig.colors },
      contact: { ...storeConfig.contact },
      social: { ...storeConfig.social },
      transfer: { ...storeConfig.transfer },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConfigLoading])

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }))
  }
  function updateNested(group, field, value) {
    setForm((prev) => ({ ...prev, [group]: { ...prev[group], [field]: value } }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setIsSaving(true)
    try {
      await updateStoreSettings(form)
      await refreshStoreConfig()
      toast.success('تم حفظ إعدادات المتجر')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsSaving(false)
    }
  }

  // أسعار المحافظات — تُهيَّأ مرة واحدة بعد وصول الإعدادات من Supabase،
  // والمحافظات اللي لسه ملهاش سعر بتظهر فاضية (يعني الشحن الافتراضي).
  useEffect(() => {
    if (isConfigLoading || rates) return
    setRates(
      EGYPT_GOVERNORATES.map((governorate) => ({
        governorate,
        fee: storeConfig.shippingRates[governorate] ?? '',
      }))
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConfigLoading])

  function updateRate(governorate, value) {
    setRates((prev) =>
      prev.map((rate) => (rate.governorate === governorate ? { ...rate, fee: value } : rate))
    )
  }

  async function handleSaveRates() {
    const invalid = rates.find((rate) => rate.fee !== '' && (Number.isNaN(Number(rate.fee)) || Number(rate.fee) < 0))
    if (invalid) {
      toast.error(`سعر شحن غير صحيح: ${invalid.governorate}`)
      return
    }

    setIsSavingRates(true)
    try {
      const filled = rates
        .filter((rate) => rate.fee !== '')
        .map((rate) => ({ governorate: rate.governorate, fee: Number(rate.fee) }))
      await updateShippingRates(filled)
      await refreshStoreConfig()
      toast.success('تم حفظ أسعار الشحن')
    } catch (err) {
      toast.error(err.message)
    } finally {
      setIsSavingRates(false)
    }
  }

  if (!form) {
    return <div className="h-64 animate-pulse rounded-[var(--radius-md)] bg-[var(--color-bg)]" />
  }

  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 font-[var(--font-heading)] text-2xl font-semibold">إعدادات المتجر</h1>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* معلومات المتجر */}
        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-[var(--color-text-muted)]">معلومات المتجر</h2>

          <div>
            <label className="mb-1.5 block text-sm font-medium">اسم المتجر</label>
            <input value={form.name} onChange={(e) => updateField('name', e.target.value)} className={inputClass} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                الاسم القانوني <span className="text-[var(--color-text-muted)]">(اختياري)</span>
              </label>
              <input value={form.legalName} onChange={(e) => updateField('legalName', e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">
                الاسم بالإنجليزي <span className="text-[var(--color-text-muted)]">(اختياري)</span>
              </label>
              <input dir="ltr" value={form.englishName} onChange={(e) => updateField('englishName', e.target.value)} className={inputClass + ' text-start'} />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">
              الشعار النصي (Tagline) <span className="text-[var(--color-text-muted)]">(اختياري)</span>
            </label>
            <input value={form.tagline} onChange={(e) => updateField('tagline', e.target.value)} className={inputClass} />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">وصف المتجر</label>
            <textarea rows={3} value={form.description} onChange={(e) => updateField('description', e.target.value)} className={inputClass + ' h-auto resize-none py-2.5'} />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">
              شريط إعلان علوي <span className="text-[var(--color-text-muted)]">(اختياري — يظهر أعلى الموقع، اتركيه فارغًا لإخفائه)</span>
            </label>
            <input value={form.announcement} onChange={(e) => updateField('announcement', e.target.value)} placeholder="مثال: شحن مجاني للطلبات فوق 1000 ج.م" className={inputClass} />
          </div>
        </section>

        {/* الهوية البصرية */}
        <section className="space-y-5 border-t border-[var(--color-border)] pt-6">
          <h2 className="text-sm font-semibold text-[var(--color-text-muted)]">الهوية البصرية</h2>

          <AssetUploader
            label="الشعار (Logo)"
            kind="logo"
            value={form.logoUrl}
            onChange={(url) => updateField('logoUrl', url)}
            hint="PNG أو SVG بخلفية شفافة يُفضَّل، أقل من 2 ميجا"
            previewClassName="size-16 rounded-[var(--radius-sm)] bg-[var(--color-surface)]"
          />

          <AssetUploader
            label="الأيقونة (Favicon)"
            kind="favicon"
            value={form.faviconUrl}
            onChange={(url) => updateField('faviconUrl', url)}
            hint="مربّعة، 512×512 يُفضَّل"
            previewClassName="size-10 rounded-[3px] bg-[var(--color-surface)]"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ColorField label="اللون الأساسي" value={form.colors.primary} onChange={(v) => updateNested('colors', 'primary', v)} />
            <ColorField label="اللون الثانوي" value={form.colors.secondary} onChange={(v) => updateNested('colors', 'secondary', v)} />
          </div>
        </section>

        {/* بيانات التواصل */}
        <section className="space-y-4 border-t border-[var(--color-border)] pt-6">
          <h2 className="text-sm font-semibold text-[var(--color-text-muted)]">بيانات التواصل</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">الهاتف</label>
              <input dir="ltr" value={form.contact.phone} onChange={(e) => updateNested('contact', 'phone', e.target.value)} className={inputClass + ' text-start'} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">واتساب</label>
              <input dir="ltr" value={form.contact.whatsapp} onChange={(e) => updateNested('contact', 'whatsapp', e.target.value)} className={inputClass + ' text-start'} />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">البريد الإلكتروني</label>
            <input dir="ltr" type="email" value={form.contact.email} onChange={(e) => updateNested('contact', 'email', e.target.value)} className={inputClass + ' text-start'} />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">العنوان</label>
            <input value={form.contact.address} onChange={(e) => updateNested('contact', 'address', e.target.value)} className={inputClass} />
          </div>
        </section>

        {/* التواصل الاجتماعي */}
        <section className="space-y-4 border-t border-[var(--color-border)] pt-6">
          <h2 className="text-sm font-semibold text-[var(--color-text-muted)]">التواصل الاجتماعي</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Instagram</label>
              <input dir="ltr" value={form.social.instagram} onChange={(e) => updateNested('social', 'instagram', e.target.value)} placeholder="https://instagram.com/..." className={inputClass + ' text-start'} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">Facebook</label>
              <input dir="ltr" value={form.social.facebook} onChange={(e) => updateNested('social', 'facebook', e.target.value)} placeholder="https://facebook.com/..." className={inputClass + ' text-start'} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">TikTok</label>
              <input dir="ltr" value={form.social.tiktok} onChange={(e) => updateNested('social', 'tiktok', e.target.value)} placeholder="https://tiktok.com/@..." className={inputClass + ' text-start'} />
            </div>
          </div>
        </section>

        {/* الدفع بالتحويل */}
        <section className="space-y-4 border-t border-[var(--color-border)] pt-6">
          <h2 className="text-sm font-semibold text-[var(--color-text-muted)]">الدفع بالتحويل</h2>

          <p className="text-xs text-[var(--color-text-muted)]">
            لو فعّلت الخيار ده، العميل يقدر يدفع بتحويل محفظة أو إنستا باي بدل الكاش عند الاستلام. كل طريقة
            بتظهر في صفحة إتمام الطلب بس لو بياناتها مكتوبة تحت. انتبه: الرقم والعنوان اللي هنا بيظهروا
            لأي عميل على صفحة الدفع — الأفضل رقم/حساب مخصوص للمتجر.
          </p>

          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={form.transfer?.enabled ?? false}
              onChange={(e) => updateNested('transfer', 'enabled', e.target.checked)}
              className="size-4 accent-[var(--color-text)]"
            />
            <span className="text-sm font-medium">تفعيل الدفع بالتحويل في صفحة إتمام الطلب</span>
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">اسم المحفظة</label>
              <input
                value={form.transfer?.walletName ?? ''}
                onChange={(e) => updateNested('transfer', 'walletName', e.target.value)}
                placeholder="مثال: اتصالات كاش"
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">رقم المحفظة</label>
              <input
                dir="ltr"
                value={form.transfer?.walletNumber ?? ''}
                onChange={(e) => updateNested('transfer', 'walletNumber', e.target.value)}
                placeholder="01112345678"
                className={inputClass + ' text-start'}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium">عنوان إنستا باي (InstaPay Address)</label>
            <input
              dir="ltr"
              value={form.transfer?.instapayHandle ?? ''}
              onChange={(e) => updateNested('transfer', 'instapayHandle', e.target.value)}
              placeholder="name@instapay"
              className={inputClass + ' text-start'}
            />
          </div>

          <p className="text-xs text-[var(--color-text-muted)]">
            طلبات التحويل بتفضل "بانتظار التأكيد" في صفحة الطلبات لحد ما تطابق الإشعار في تطبيقك
            (المبلغ + المرسل + الوقت) وتدوس "تأكيد استلام التحويل" بنفسك — مفيش تأكيد تلقائي.
          </p>
        </section>

        {/* الشحن والعملة */}
        <section className="space-y-4 border-t border-[var(--color-border)] pt-6">
          <h2 className="text-sm font-semibold text-[var(--color-text-muted)]">الشحن والعملة</h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium">رسوم الشحن الافتراضية</label>
              <input type="number" min="0" step="0.01" value={form.shippingFee} onChange={(e) => updateField('shippingFee', e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium">العملة</label>
              <select value={form.currency} onChange={(e) => updateField('currency', e.target.value)} className={inputClass}>
                {CURRENCIES.map((c) => (
                  <option key={c.symbol} value={c.symbol}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* الشحن حسب المحافظة */}
        <section className="space-y-4 border-t border-[var(--color-border)] pt-6">
          <h2 className="text-sm font-semibold text-[var(--color-text-muted)]">الشحن حسب المحافظة</h2>

          <p className="text-xs text-[var(--color-text-muted)]">
            سعر الشحن لكل محافظة بيظهر للعميل في صفحة إتمام الطلب وبيتسجل في الطلب نفسه. رسوم الشحن الافتراضية فوق
            بتُستخدم لأي محافظة ملهاش سعر متسجل (محافظة جديدة مثلًا).
          </p>

          {rates && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {rates.map((rate) => (
                  <div key={rate.governorate} className="flex items-center gap-2">
                    <label className="w-24 shrink-0 text-sm">{rate.governorate}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      inputMode="decimal"
                      value={rate.fee}
                      onChange={(e) => updateRate(rate.governorate, e.target.value)}
                      placeholder={String(form.shippingFee ?? '')}
                      className={inputClass}
                    />
                  </div>
                ))}
              </div>

              <Button type="button" variant="outline" size="md" isLoading={isSavingRates} onClick={handleSaveRates}>
                حفظ أسعار الشحن
              </Button>
            </>
          )}
        </section>

        <Button type="submit" variant="primary" size="lg" isLoading={isSaving}>
          حفظ الإعدادات
        </Button>
      </form>
    </div>
  )
}
