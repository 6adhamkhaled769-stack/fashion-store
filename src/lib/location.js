/**
 * أدوات تحديد موقع العميل في صفحة إتمام الطلب.
 *
 * الإحداثيات بتيجي من متصفح العميل (geolocation API)، والمحافظة
 * بتتعرّف من خدمة reverse geocoding عامة مجانية بدون مفتاح
 * (BigDataCloud) — لو الخدمة فشلت أو اتحجبت، بنكمّل بالإحداثيات
 * لوحدها من غير ما نعطّل الطلب.
 */

import { EGYPT_GOVERNORATES } from '@/lib/egyptGovernorates'

/** بيطلب من المتصفح إحداثيات الجهاز الحالية. */
export function getCurrentCoordinates() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('المتصفح ده مش بيدعم تحديد الموقع. اكتب العنوان يدويًا.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }),
      () => reject(new Error('مقدرناش نحدد موقعك. اسمح للموقع بالوصول لموقعك وجرّب تاني.')),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    )
  })
}

/** بيحوّل اسم محافظة جاي من الخدمة لاسم من قائمة المحافظات عندنا. */
export function matchGovernorate(name) {
  if (!name) return ''
  const normalize = (value) => value.replace(/^محافظة\s+/, '').replace(/\s+/g, ' ').trim()
  const target = normalize(String(name))
  return EGYPT_GOVERNORATES.find((gov) => normalize(gov) === target) || ''
}

/**
 * reverseGeocode — بيرجّع المحافظة (لو عرفها) من الإحداثيات.
 * ملاحظة: الخدمة دي بتدّي مدينة/محافظة، مش اسم شارع، فالعنوان
 * التفصيلي بيفضل على العميل يكتبه.
 */
export async function reverseGeocode(lat, lng) {
  const url =
    'https://api.bigdatacloud.net/data/reverse-geocode-client' +
    `?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lng)}&localityLanguage=ar`

  const response = await fetch(url)
  if (!response.ok) throw new Error('تعذّر تحديد المحافظة من موقعك')

  const data = await response.json()
  return {
    city: data.city || data.locality || '',
    governorate: matchGovernorate(data.principalSubdivision),
  }
}

export function formatCoordinates(lat, lng) {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
}

export function mapsLink(lat, lng) {
  return `https://maps.google.com/?q=${lat.toFixed(5)},${lng.toFixed(5)}`
}
