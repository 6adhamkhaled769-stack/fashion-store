import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { defaultStoreConfig } from '@/lib/defaultStoreConfig'
import { getStoreSettings } from '@/services/storeSettingsService'
import { getShippingRates } from '@/services/shippingService'

const StoreConfigContext = createContext({ storeConfig: defaultStoreConfig, isLoading: true })

/**
 * StoreConfigProvider
 *
 * المصدر الوحيد لبيانات هوية المتجر (الاسم، الشعار، الألوان، بيانات
 * التواصل...) في كامل التطبيق. يبدأ بـ defaultStoreConfig فورًا (حتى
 * لا تُعرَض شاشة فارغة أثناء التحميل)، ثم يجلب الإعدادات الحقيقية من
 * جدول store_settings في Supabase ويستبدلها بمجرد وصولها.
 *
 * عند أي خطأ اتصال يبقى المتجر يعمل بالقيم الافتراضية (fallback آمن)
 * بدل الانهيار الكامل — راجع services/storeSettingsService.js.
 */
export function StoreConfigProvider({ children }) {
  const [storeConfig, setStoreConfig] = useState(defaultStoreConfig)
  const [shippingRates, setShippingRates] = useState({})
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let isMounted = true

    Promise.all([getStoreSettings(), getShippingRates()]).then(([config, rates]) => {
      if (isMounted) {
        setStoreConfig(config)
        setShippingRates(rates)
        setIsLoading(false)
      }
    })

    return () => {
      isMounted = false
    }
  }, [])

  /**
   * refreshStoreConfig — يُعاد جلب الإعدادات من Supabase فورًا. تستخدمه
   * صفحة PHASE 15 (Admin Settings) بعد كل حفظ ناجح، حتى تنعكس
   * التغييرات (اسم، ألوان، شعار...) على الهيدر والفوتر في نفس الجلسة
   * بدون الحاجة لإعادة تحميل الصفحة يدويًا.
   */
  async function refreshStoreConfig() {
    const [config, rates] = await Promise.all([getStoreSettings(), getShippingRates()])
    setStoreConfig(config)
    setShippingRates(rates)
    return config
  }

  /**
   * getShippingFee — رسوم الشحن لمحافظة معيّنة. بترجع null لو
   * مفيش محافظة متختارة بعد (صفحة الدفع بتعرض "اختاروا المحافظة"
   * وقتها)، وبترجع الرسوم الافتراضية لو المحافظة مش متعرّفة.
   * نفس المنطق مطبَّق في السيرفر (shipping_fee_for) عشان الرقم اللي
   * العميل بيشوفه هو نفسه اللي بيتسجل في الطلب.
   */
  function getShippingFee(governorate) {
    if (!governorate) return null
    const rate = shippingRates[governorate]
    return rate == null ? storeConfig.shippingFee ?? 0 : rate
  }

  // حقن ألوان المتجر كمتغيرات CSS في وقت التشغيل، حتى تنعكس فورًا
  // على كل مكان يستخدم var(--color-primary) / var(--color-secondary)
  // بدون الحاجة لإعادة بناء (rebuild) المشروع عند تغييرها من لوحة التحكم.
  // الثيم الفاتح: ألوان الهوية بقت محسومة في index.css (كونياك + حبر)،
  // فمش بنحقن ألوان store_settings فوقها عشان ما ترجّعش المتجر غامق تاني.
  // لو حبيت ترجّع التحكم من لوحة التحكم، شيل التعليق عن البلوك ده.
  // useEffect(() => {
  //   const root = document.documentElement
  //   if (storeConfig.colors?.primary) {
  //     root.style.setProperty('--color-primary', storeConfig.colors.primary)
  //   }
  //   if (storeConfig.colors?.secondary) {
  //     root.style.setProperty('--color-secondary', storeConfig.colors.secondary)
  //   }
  // }, [storeConfig.colors])

  useEffect(() => {
    if (storeConfig.name) {
      document.title = storeConfig.name
    }
  }, [storeConfig.name])

  // تحديث أيقونة المتصفح (favicon) ديناميكيًا عند رفعها من لوحة التحكم
  useEffect(() => {
    if (!storeConfig.faviconUrl) return
    let link = document.querySelector("link[rel~='icon']")
    if (!link) {
      link = document.createElement('link')
      link.rel = 'icon'
      document.head.appendChild(link)
    }
    link.href = storeConfig.faviconUrl
  }, [storeConfig.faviconUrl])

  const value = useMemo(
    () => ({ ...storeConfig, isLoading, shippingRates, getShippingFee, refreshStoreConfig }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [storeConfig, shippingRates, isLoading]
  )

  return (
    <StoreConfigContext.Provider value={value}>
      {children}
    </StoreConfigContext.Provider>
  )
}

export function useStoreConfig() {
  const ctx = useContext(StoreConfigContext)
  if (!ctx) {
    throw new Error('useStoreConfig must be used within a StoreConfigProvider')
  }
  return ctx
}
