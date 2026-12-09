import { useState } from 'react'
import { Ruler, X } from 'lucide-react'

/**
 * SizeGuide — دليل المقاسات (سم) + زر "قولي مقاسك".
 *
 * الأرقام دي مقاسات جسم مرجعية (نطاقات)، مش مقاسات القطعة نفسها،
 * وبتتقاس على الجسم مباشرة. بتظهر لكل منتج له مقاسات، وبتختلف
 * بين القطع العلوية (صدر/وسط/أرداف) والبناطيل (وسط/أرداف/طول).
 */
const TOPS = [
  { size: 'S', bust: '84 – 88', waist: '66 – 70', hip: '90 – 94' },
  { size: 'M', bust: '88 – 92', waist: '70 – 74', hip: '94 – 98' },
  { size: 'L', bust: '92 – 96', waist: '74 – 78', hip: '98 – 102' },
  { size: 'XL', bust: '96 – 102', waist: '78 – 84', hip: '102 – 108' },
  { size: 'XXL', bust: '102 – 108', waist: '84 – 90', hip: '108 – 114' },
]

const BOTTOMS = [
  { size: 'S', waist: '66 – 70', hip: '90 – 94', length: '100' },
  { size: 'M', waist: '70 – 74', hip: '94 – 98', length: '101' },
  { size: 'L', waist: '74 – 78', hip: '98 – 102', length: '102' },
  { size: 'XL', waist: '78 – 84', hip: '102 – 108', length: '103' },
  { size: 'XXL', waist: '84 – 90', hip: '108 – 114', length: '104' },
]

// الأرقام والنطاقات بتتعرض من الشمال لليمين (LTR) مع عزل bidi،
// عشان الشرطة في "84 – 88" متقلبش الترتيب جوه نص عربي.
function NumRange({ children }) {
  return (
    <span dir="ltr" style={{ unicodeBidi: 'isolate' }}>
      {children}
    </span>
  )
}

const MEN_TOPS = [
  { size: 'S', bust: '90 – 94', waist: '76 – 80', hip: '94 – 98' },
  { size: 'M', bust: '96 – 100', waist: '82 – 86', hip: '98 – 102' },
  { size: 'L', bust: '102 – 106', waist: '88 – 92', hip: '102 – 106' },
  { size: 'XL', bust: '108 – 112', waist: '94 – 98', hip: '106 – 110' },
  { size: 'XXL', bust: '114 – 118', waist: '100 – 104', hip: '110 – 114' },
]

const MEN_BOTTOMS = [
  { size: 'S', waist: '76 – 80', hip: '94 – 98', length: '102' },
  { size: 'M', waist: '82 – 86', hip: '98 – 102', length: '103' },
  { size: 'L', waist: '88 – 92', hip: '102 – 106', length: '104' },
  { size: 'XL', waist: '94 – 98', hip: '106 – 110', length: '105' },
  { size: 'XXL', waist: '100 – 104', hip: '110 – 114', length: '106' },
]

export default function SizeGuide({ whatsappDigits, isBottoms = false, isMen = false }) {
  const [isOpen, setIsOpen] = useState(false)
  const rows = isMen
    ? isBottoms
      ? MEN_BOTTOMS
      : MEN_TOPS
    : isBottoms
      ? BOTTOMS
      : TOPS

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text)] underline underline-offset-4 hover:text-[var(--color-secondary)]"
      >
        <Ruler className="size-3.5" strokeWidth={1.8} />
        دليل المقاسات
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="دليل المقاسات"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-6"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-t-[var(--radius-md)] bg-[var(--color-bg)] p-5 sm:rounded-[var(--radius-md)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-[var(--font-heading)] text-lg font-semibold">دليل المقاسات</h2>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">{isMen ? 'كل الأرقام بالسنتيمتر، وبتتقاس على الجسم مباشرة. الجدول ده مقاسات رجالي.' : 'كل الأرقام بالسنتيمتر، وبتتقاس على الجسم مباشرة.'}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="إغلاق"
                className="text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
              >
                <X className="size-5" strokeWidth={1.8} />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="text-xs text-[var(--color-text-muted)]">
                    <th className="border-b border-[var(--color-border)] p-2 text-start font-medium">المقاس</th>
                    {isBottoms ? (
                      <>
                        <th className="border-b border-[var(--color-border)] p-2 text-start font-medium">الوسط</th>
                        <th className="border-b border-[var(--color-border)] p-2 text-start font-medium">الأرداف</th>
                        <th className="border-b border-[var(--color-border)] p-2 text-start font-medium">الطول</th>
                      </>
                    ) : (
                      <>
                        <th className="border-b border-[var(--color-border)] p-2 text-start font-medium">الصدر</th>
                        <th className="border-b border-[var(--color-border)] p-2 text-start font-medium">الوسط</th>
                        <th className="border-b border-[var(--color-border)] p-2 text-start font-medium">الأرداف</th>
                      </>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.size} className="tnum">
                      <td className="border-b border-[var(--color-border)] p-2 font-medium">{r.size}</td>
                      {isBottoms ? (
                        <>
                          <td className="border-b border-[var(--color-border)] p-2"><NumRange>{r.waist}</NumRange></td>
                          <td className="border-b border-[var(--color-border)] p-2"><NumRange>{r.hip}</NumRange></td>
                          <td className="border-b border-[var(--color-border)] p-2"><NumRange>{r.length}</NumRange></td>
                        </>
                      ) : (
                        <>
                          <td className="border-b border-[var(--color-border)] p-2"><NumRange>{r.bust}</NumRange></td>
                          <td className="border-b border-[var(--color-border)] p-2"><NumRange>{r.waist}</NumRange></td>
                          <td className="border-b border-[var(--color-border)] p-2"><NumRange>{r.hip}</NumRange></td>
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[var(--color-text-muted)]">
              لو مقاسك بين اتنين، خدوا الأكبر لو بتحبوا اللبس الواسع. ولو لسه مش متأكدين، ابعتولنا طولك ووزنك على واتساب ونساعدكم تختاروا.
            </p>

            {whatsappDigits && (
              <a
                href={`https://wa.me/${whatsappDigits}?text=${encodeURIComponent('محتاج مساعدة في اختيار المقاس')}`}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center rounded-[3px] bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-[var(--color-primary-foreground)]"
              >
                مش متأكدين من المقاس؟ كلّمونا على واتساب
              </a>
            )}
          </div>
        </div>
      )}
    </>
  )
}
