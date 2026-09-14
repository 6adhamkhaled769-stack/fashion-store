import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import AdminSidebar from '@/components/admin/AdminSidebar'

/**
 * AdminLayout — التخطيط العام للوحة التحكم (PHASE 11، الجزء 1/2).
 * Sidebar ثابت على الديسكتوب، ويتحوّل لـ Drawer قابل للفتح/الغلق
 * على الموبايل حتى تبقى لوحة التحكم قابلة للاستخدام من الهاتف عند
 * الحاجة (متابعة طلب سريع مثلًا).
 *
 * الحماية (Admin-only) تتم من خارج هذا المكوّن عبر AdminProtectedRoute
 * الملفوف حول هذا الـ Layout في App.jsx.
 */
export default function AdminLayout() {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)

  return (
    <div className="flex min-h-screen bg-[var(--color-surface)] text-[var(--color-text)]">
      {/* Sidebar — ديسكتوب */}
      <aside className="hidden w-64 shrink-0 border-e border-[var(--color-border)] bg-[var(--color-bg)] lg:block">
        <AdminSidebar />
      </aside>

      {/* Sidebar — موبايل (Drawer) */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-[var(--color-primary)]/40" onClick={() => setIsDrawerOpen(false)} aria-hidden="true" />
          <div className="absolute inset-y-0 start-0 w-72 max-w-[85vw] bg-[var(--color-bg)] shadow-xl">
            <button
              type="button"
              onClick={() => setIsDrawerOpen(false)}
              aria-label="إغلاق القائمة"
              className="absolute end-3 top-3 inline-flex size-8 items-center justify-center rounded-full text-[var(--color-text-muted)] hover:bg-[var(--color-surface)]"
            >
              <X className="size-4" />
            </button>
            <AdminSidebar onNavigate={() => setIsDrawerOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar — موبايل فقط */}
        <header className="flex items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-bg)] p-4 lg:hidden">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label="فتح القائمة"
            className="inline-flex size-9 items-center justify-center rounded-[3px] border border-[var(--color-border)]"
          >
            <Menu className="size-4" />
          </button>
          <span className="text-sm font-medium">لوحة التحكم</span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
