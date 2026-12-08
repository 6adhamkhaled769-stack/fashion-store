import Hero from '@/components/home/Hero'
import TrustStrip from '@/components/home/TrustStrip'
import CategoryShowcase from '@/components/home/CategoryShowcase'
import NewArrivals from '@/components/home/NewArrivals'
import OfferBanner from '@/components/home/OfferBanner'
import Newsletter from '@/components/home/Newsletter'
import Seo from '@/components/common/Seo'
import { useStoreConfig } from '@/context/StoreConfigContext'

/**
 * Home — الصفحة الرئيسية الكاملة (PHASE 3، الجزءان 1+2) + SEO (PHASE 17A).
 */
export default function Home() {
  const { name, description, logoUrl } = useStoreConfig()

  return (
    <>
      <Seo
        title={name}
        description={description}
        image={logoUrl}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name,
          description,
          url: window.location.origin,
          logo: logoUrl || undefined,
        }}
      />
      <Hero />
      <TrustStrip />
      <CategoryShowcase />
      <NewArrivals />
      <OfferBanner />
      <Newsletter />
    </>
  )
}
