import { useState } from 'react'
import { useStoreConfig } from '@/context/StoreConfigContext'
import { cn } from '@/utils/cn'

/**
 * Logo — يعرض صورة شعار المتجر إن وُجدت (logoUrl من إعدادات المتجر)،
 * وإلا يعرض اسم المتجر كشعار نصّي بخط العناوين. مع fallback آمن
 * في حال فشل تحميل صورة الشعار (لا صور مكسورة أبدًا).
 */
export default function Logo({ className, tone = 'dark' }) {
  const { name, logoUrl } = useStoreConfig()
  const [imgFailed, setImgFailed] = useState(false)

  if (logoUrl && !imgFailed) {
    return (
      <img
        src={logoUrl}
        alt={name}
        onError={() => setImgFailed(true)}
        className={cn('h-9 w-auto object-contain', className)}
      />
    )
  }

  // لا يوجد شعار مرفوع من لوحة التحكم: نعرض الشعار الافتراضي للمتجر
  // (شمّاعة + نقطة) من public/، بنسخة فاتحة للخلفيات الداكنة.
  return (
    <img
      src={tone === 'light' ? '/logo-light.svg' : '/logo.svg'}
      alt={name}
      className={cn('h-10 w-auto', className)}
    />
  )
}
