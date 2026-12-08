import { Link } from 'react-router-dom'
import Container from '@/components/ui/Container'
import Seo from '@/components/common/Seo'
import { useStoreConfig } from '@/context/StoreConfigContext'

/**
 * Policy — صفحات السياسات (الشحن / الاستبدال والاسترجاع / الخصوصية).
 *
 * النصوص هنا مسودة جاهزة للمراجعة من صاحب المتجر: الأرقام والمواعيد
 * (مدة التوصيل، مدة الاستبدال، مين بيدفع شحن الإرجاع) هي القيم
 * الشائعة في السوق المصري، وبتتعدّل من هذا الملف لو حب يغيّرها.
 * رقم الواتساب بيتقرأ من إعدادات المتجر، مش مكتوب هنا.
 */

const POLICIES = {
  shipping: {
    title: 'الشحن والتوصيل',
    intro: 'كل حاجة محتاجين تعرفوها عن وصول طلبكم.',
    sections: [
      {
        heading: 'بنشحن فين؟',
        body: 'بنوصّل لكل محافظات مصر. الدفع عند الاستلام، أو مقدمًا بالتحويل على اتصالات كاش / إنستا باي.',
      },
      {
        heading: 'الطلب بيتجهز إمتى؟',
        body: 'بنتواصل معاكم على التليفون لتأكيد الطلب خلال 24 ساعة، وبعد التأكيد بنجهّز الطلب ونبعته.',
      },
      {
        heading: 'مدة التوصيل',
        body: 'قنا: من 2 لـ 3 أيام عمل. باقي محافظات الصعيد: من 3 لـ 4 أيام عمل. القاهرة والجيزة والإسكندرية: من 3 لـ 5 أيام عمل. المحافظات البعيدة (مطروح، البحر الأحمر، سيناء، الوادي الجديد، أسوان): من 4 لـ 6 أيام عمل. المدد دي أيام عمل، مش حساب الجمعة والعطلات.',
      },
      {
        heading: 'رسوم الشحن',
        body: 'رسوم الشحن بتتحدد حسب المحافظة، وبتظهرلك واضحة في صفحة إتمام الطلب قبل ما تأكدي، وبتتضاف على إجمالي الطلب.',
      },
      {
        heading: 'لو مفيش رد على التليفون',
        body: 'بنتصل مرتين على رقمك. لو مفيش رد، بنبعت رسالة واتساب. لو مازال مفيش رد خلال 3 أيام، الطلب بيترجع للمخزن وبيتلغي.',
      },
    ],
  },
  returns: {
    title: 'الاستبدال والاسترجاع',
    intro: 'لو المقاس مش مناسب أو المنتج فيه أي مشكلة، إحنا معاكم.',
    sections: [
      {
        heading: 'المدة',
        body: 'عندكم 14 يوم من يوم استلام الطلب إنكم تطلبوا استبدال أو استرجاع.',
      },
      {
        heading: 'شروط المنتج',
        body: 'المنتج لازم يكون بحالته الأصلية، ما اتلبسش ولا اتغسل، والعلامات (التاج) موجودة، ومعه أي حاجة جت معاه.',
      },
      {
        heading: 'لو المقاس مش مناسب',
        body: 'بنستبدله بمقاس تاني حسب المتاح، أو نرجّع المبلغ. مصاريف شحن الإرجاع في الحالة دي على العميلة.',
      },
      {
        heading: 'لو المنتج فيه عيب أو وصل غلط',
        body: 'إحنا بنتحمل مصاريف الشحن كاملة، وبنستبدل المنتج أو نرجّع المبلغ، من غير أي رسوم عليكم.',
      },
      {
        heading: 'إزاي تطلبواه؟',
        body: 'كلّمونا على واتساب وابعتولنا رقم الطلب واسم المنتج، ولو فيه عيب ابعتولنا صورة. بنرد عليكم في نفس اليوم ونرتّب معاكم الاستلام.',
      },
      {
        heading: 'رجوع المبلغ',
        body: 'بعد ما يوصلنا المنتج ونراجعه، المبلغ بيرجع كاش أو تحويل على محفظة إلكترونية خلال 3 أيام عمل.',
      },
    ],
  },
  privacy: {
    title: 'سياسة الخصوصية',
    intro: 'بنستخدم بياناتكم عشان نوصل طلبكم، وبس.',
    sections: [
      {
        heading: 'البيانات اللي بنجمعها',
        body: 'الاسم، رقم التليفون، العنوان بالتفصيل، المحافظة، البريد الإلكتروني لو كتبتوه، والمنتجات اللي في طلبكم. ولو اشتركتم في النشرة البريدية بنحفظ بريدكم.',
      },
      {
        heading: 'بنستخدمها في إيه؟',
        body: 'تأكيد الطلب، التوصيل، التواصل معاكم بخصوص طلبكم، والرد على استفساراتك. البريد الإلكتروني بيستخدم لإرسال العروض والمنتجات الجديدة لو اشتركتم في النشرة فقط.',
      },
      {
        heading: 'مين بيشوف بياناتكم؟',
        body: 'فريق المتجر، ومندوب التوصيل اللي بيشوف الاسم والتليفون والعنوان عشان يوصّل الطلب. مش بنبيع بياناتكم ولا بنشاركها مع أي جهة تانية لأغراض تسويق.',
      },
      {
        heading: 'الدفع',
        body: 'الدفع عند الاستلام أو بالتحويل المسبق، يعني مفيش أي بيانات كارت بتتسجل عندنا. ولو دفعت بالتحويل ورفعت صورة التحويل، بتتخزن في مخزن خاص غير متاح للعامة.',
      },
      {
        heading: 'التخزين في المتصفح',
        body: 'السلة والمفضلة بيتحفظوا في متصفحكم عشان يفضلوا موجودين لو رجعتم للموقع تاني. تقدروا تمسحوهم في أي وقت من إعدادات المتصفح.',
      },
      {
        heading: 'حذف بياناتكم',
        body: 'تقدروا تطلبوا حذف بياناتكم أو تعدّلوها في أي وقت عن طريق التواصل معانا على واتساب، وهننفذ الطلب خلال 7 أيام.',
      },
    ],
  },
}

export default function Policy({ kind }) {
  const { contact } = useStoreConfig()
  const policy = POLICIES[kind] ?? POLICIES.shipping
  const whatsapp = (contact?.whatsapp ?? '').replace(/[^0-9]/g, '')

  return (
    <div className="py-10 sm:py-14">
      <Seo title={policy.title} />
      <Container className="max-w-3xl">
        <nav className="mb-6 text-xs text-[var(--color-text-muted)]">
          <Link to="/" className="hover:text-[var(--color-text)]">الرئيسية</Link>
          <span className="mx-2">/</span>
          <span>{policy.title}</span>
        </nav>

        <h1 className="font-[var(--font-heading)] text-2xl font-semibold sm:text-3xl">{policy.title}</h1>
        <p className="mt-2 text-sm text-[var(--color-text-muted)]">{policy.intro}</p>

        <div className="mt-8 space-y-7">
          {policy.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="mb-2 text-base font-semibold">{section.heading}</h2>
              <p className="text-sm leading-7 text-[var(--color-text-muted)]">{section.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <p className="text-sm font-medium">عندكم سؤال؟</p>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">
            كلّمونا على واتساب وهنرد عليكم في أسرع وقت.
          </p>
          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-sm font-medium text-[var(--color-secondary)] hover:underline"
            >
              {contact.whatsapp} ←
            </a>
          )}
        </div>
      </Container>
    </div>
  )
}
