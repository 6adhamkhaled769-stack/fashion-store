import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

/**
 * generate-sitemap.mjs — يولّد public/sitemap.xml من بيانات حقيقية
 * (منتجات وأصناف نشطة) في Supabase، بدل ملف ثابت يفضل قديم.
 *
 * يُشغَّل تلقائيًا كجزء من `npm run build` (راجع package.json)، وأيضًا
 * يمكن تشغيله منفردًا بـ `npm run generate:sitemap`.
 *
 * تصميم دفاعي مقصود: لو تعذّر الاتصال بـ Supabase (مفاتيح غلط، لا
 * إنترنت، أول مرة قبل تجهيز القاعدة)، السكريبت لا يُفشل الـ build —
 * بيكتب Sitemap بالصفحات الثابتة فقط ويطبع تحذيرًا واضحًا.
 */

// قراءة .env يدويًا (بدل إضافة مكتبة dotenv لمجرد سكريبت واحد بسيط)
function loadEnvFile() {
  if (!existsSync('.env')) return
  const content = readFileSync('.env', 'utf-8')
  for (const line of content.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    value = value.replace(/^["']|["']$/g, '')
    if (!process.env[key]) process.env[key] = value
  }
}

loadEnvFile()

const SITE_URL = (process.env.VITE_SITE_URL || 'https://your-domain.example.com').replace(/\/$/, '')
const SUPABASE_URL = process.env.VITE_SUPABASE_URL
const SUPABASE_ANON_KEY = process.env.VITE_SUPABASE_ANON_KEY

const STATIC_ROUTES = [
  { path: '/', priority: '1.0', changefreq: 'daily' },
  { path: '/products', priority: '0.9', changefreq: 'daily' },
]

function buildXml(urls) {
  const body = urls
    .map(
      (u) => `  <url>
    <loc>${SITE_URL}${u.path}</loc>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
    ${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}
  </url>`
    )
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}

async function main() {
  const urls = [...STATIC_ROUTES]

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.warn('[generate-sitemap] VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY غير موجودين — سيتم كتابة الصفحات الثابتة فقط.')
  } else {
    try {
      const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

      const { data: categories, error: catError } = await supabase
        .from('categories')
        .select('slug')
        .eq('is_active', true)
      if (catError) throw catError
      for (const c of categories ?? []) {
        urls.push({ path: `/products?category=${c.slug}`, priority: '0.7', changefreq: 'weekly' })
      }

      const { data: products, error: prodError } = await supabase
        .from('products')
        .select('slug, updated_at')
        .eq('is_active', true)
      if (prodError) throw prodError
      for (const p of products ?? []) {
        urls.push({
          path: `/products/${p.slug}`,
          priority: '0.8',
          changefreq: 'weekly',
          lastmod: p.updated_at ? new Date(p.updated_at).toISOString().slice(0, 10) : undefined,
        })
      }

      console.log(`[generate-sitemap] تم جلب ${categories?.length ?? 0} صنف و ${products?.length ?? 0} منتج من Supabase.`)
    } catch (err) {
      console.warn('[generate-sitemap] تعذّر الاتصال بـ Supabase، سيتم كتابة الصفحات الثابتة فقط. السبب:', err.message)
    }
  }

  writeFileSync('public/sitemap.xml', buildXml(urls))
  console.log(`[generate-sitemap] تم إنشاء public/sitemap.xml بعدد ${urls.length} رابط.`)
}

main()
