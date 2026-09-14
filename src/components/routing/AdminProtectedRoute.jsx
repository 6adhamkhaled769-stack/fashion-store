import { Navigate, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'

/**
 * AdminProtectedRoute — يحمي كل مسارات /admin. يختلف عن
 * ProtectedRoute العادي بأنه يتحقق من `isAdmin` (profiles.role =
 * 'admin') مش مجرد تسجيل الدخول — أي مستخدم عادي مسجَّل دخول (عميل)
 * بيتحوّل لصفحة دخول الأدمن برضه، مش لوحة التحكم.
 *
 * الحماية الحقيقية تبقى دائمًا من جهة قاعدة البيانات (RLS +
 * is_admin())، هذا الحارس هنا لتجربة استخدام أفضل بس (منع الوصول
 * للواجهة من الأساس، مش بديلًا عن RLS).
 */
export default function AdminProtectedRoute({ children }) {
  const { isAuthenticated, isAdmin, isInitializing } = useAuth()
  const location = useLocation()

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-surface)]">
        <Loader2 className="size-6 animate-spin text-[var(--color-text-muted)]" aria-hidden="true" />
      </div>
    )
  }

  if (!isAuthenticated || !isAdmin) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />
  }

  return children
}
