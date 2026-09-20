import { useEffect } from 'react'

function upsertMeta(attr, key, content) {
  if (!content) return
  let el = document.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertLink(rel, href) {
  if (!href) return
  let el = document.querySelector(`link[rel="${rel}"]`)
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', rel)
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

/**
 * Seo — مكوّن خفيف بلا أي مكتبة خارجية (بدل react-helmet، حتى لا
 * نزوّد حجم الحزمة أكتر وهي أصلًا كبيرة — راجع PHASE 17B للأداء)
 * يضبط عنوان الصفحة، meta description، Open Graph، رابط canonical،
 * robots (index/noindex)، وJSON-LD اختياري (Structured Data).
 *
 * قيد مهم: هذا مشروع SPA بدون SSR، فمحركات البحث الحديثة (Google)
 * تنفّذ الجافاسكريبت وتقرأ هذه الوسوم بشكل طبيعي، لكن بعض روبوتات
 * معاينة الروابط (مشاركة على واتساب/فيسبوك القديم) لا تنفّذ JS وقد
 * لا ترى og:image الديناميكي في أول تحميل. لأفضل نتيجة SEO حقيقية
 * على المدى الطويل، الحل الأمثل مستقبلًا هو Server-Side Rendering أو
 * Static Generation (خارج نطاق هذه المرحلة).
 */
export default function Seo({ title, description, image, type = 'website', noIndex = false, jsonLd }) {
  useEffect(() => {
    if (title) document.title = title

    upsertMeta('name', 'description', description)
    upsertMeta('property', 'og:title', title)
    upsertMeta('property', 'og:description', description)
    upsertMeta('property', 'og:type', type)
    upsertMeta('property', 'og:image', image)
    upsertMeta('name', 'twitter:card', image ? 'summary_large_image' : 'summary')
    upsertLink('canonical', window.location.href.split('?')[0])

    let robotsMeta = document.querySelector('meta[name="robots"]')
    if (!robotsMeta) {
      robotsMeta = document.createElement('meta')
      robotsMeta.setAttribute('name', 'robots')
      document.head.appendChild(robotsMeta)
    }
    robotsMeta.setAttribute('content', noIndex ? 'noindex, nofollow' : 'index, follow')

    let script = document.getElementById('seo-jsonld')
    if (jsonLd) {
      if (!script) {
        script = document.createElement('script')
        script.type = 'application/ld+json'
        script.id = 'seo-jsonld'
        document.head.appendChild(script)
      }
      script.textContent = JSON.stringify(jsonLd)
    } else if (script) {
      script.remove()
    }
  }, [title, description, image, type, noIndex, jsonLd])

  return null
}
