import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import Container from '@/components/ui/Container'
import Button from '@/components/ui/Button'
import { useAuth } from '@/context/AuthContext'
import { useStoreConfig } from '@/context/StoreConfigContext'

const inputClass =
  'h-11 w-full rounded-[3px] border border-[var(--color-border)] bg-transparent px-3 text-sm outline-none focus-visible:border-[var(--color-secondary)]'

/**
 * AdminLogin — دخول لوحة التحكم (PHASE 11، الجزء 1/2).
 *
 * تستخدم نفس Supabase Auth بالضبط (مفيش نظام مصادقة منفصل للأدمن) —
 * الفرق الوحيد إننا بعد نجاح الدخول بنتحقق من profiles.role. لو
 * الحساب مش أدمن، بنسجّل خروجه فورًا ونوضح السبب، بدل ما نسيبه
 * "داخل" بحساب عميل عادي جوّه رابط لوحة التحكم.
 */
export default function AdminLogin() {
  const { user, login, logout, isAuthenticated, isAdmin, isInitializing } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { name: storeName } = useStoreConfig()

  const [error, setError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // بعد أي تحديث لـ user (نجاح دخول)، نتحقق من الصلاحية
  useEffect(() => {
    if (!user) return
    if (isAdmin) {
      navigate(location.state?.from ?? '/admin', { replace: true })
    } else {
      logout()
      setError('هذا الحساب لا يملك صلاحية الوصول للوحة التحكم')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isAdmin])

  if (!isInitializing && isAuthenticated && isAdmin) {
    return <Navigate to={location.state?.from ?? '/admin'} replace />
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)
    const form = new FormData(e.currentTarget)

    try {
      await login({ email: form.get('email'), password: form.get('password') })
    } catch {
      setError('البريد الإلكتروني أو كلمة المرور غير صحيحة')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Container className="flex min-h-screen items-center justify-center py-14">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <ShieldCheck className="size-9 text-[var(--color-text)]" strokeWidth={1.4} />
          <h1 className="mt-3 font-[var(--font-heading)] text-xl font-semibold">لوحة تحكم {storeName}</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">دخول مخصص لفريق إدارة المتجر فقط</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm font-medium">البريد الإلكتروني</label>
            <input id="email" name="email" type="email" required autoComplete="email" className={inputClass} />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm font-medium">كلمة المرور</label>
            <input id="password" name="password" type="password" required autoComplete="current-password" className={inputClass} />
          </div>

          {error && <p className="text-sm text-[var(--color-danger)]">{error}</p>}

          <Button type="submit" variant="primary" size="lg" isLoading={isSubmitting} className="w-full">
            دخول
          </Button>
        </form>
      </div>
    </Container>
  )
}
