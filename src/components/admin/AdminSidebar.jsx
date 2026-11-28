import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Package, Layers, ShoppingBag, Users, Ticket, Settings, LogOut, Store, Mail,
} from 'lucide-react'
import Logo from '@/components/ui/Logo'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/utils/cn'

const NAV_ITEMS = [
  { label: 'نظرة عامة', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'المنتجات', to: '/admin/products', icon: Package },
  { label: 'التصنيفات', to: '/admin/categories', icon: Layers },
  { label: 'الطلبات', to: '/admin/orders', icon: ShoppingBag },
  { label: 'العملاء', to: '/admin/customers', icon: Users },
  { label: 'الكوبونات', to: '/admin/coupons', icon: Ticket },
  { label: 'النشرة البريدية', to: '/admin/newsletter', icon: Mail },
  { label: 'الإعدادات', to: '/admin/settings', icon: Settings },
]

/**
 * AdminSidebar — التنقل الرئيسي للوحة التحكم. مشترك بين نسخة
 * الديسكتوب الثابتة ونسخة الموبايل (تُعرض داخل Drawer من AdminLayout).
 */
export default function AdminSidebar({ onNavigate }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/admin/login')
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[var(--color-border)] p-5">
        <Logo />
        <p className="mt-1 text-xs text-[var(--color-text-muted)]">لوحة التحكم</p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {NAV_ITEMS.map(({ label, to, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-[3px] px-3 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-[var(--color-text)] text-[var(--color-bg)]'
                  : 'text-[var(--color-text)] hover:bg-[var(--color-surface)]'
              )
            }
          >
            <Icon className="size-4 shrink-0" strokeWidth={1.7} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-1 border-t border-[var(--color-border)] p-3">
        <p className="truncate px-3 py-1 text-xs text-[var(--color-text-muted)]">{user?.email}</p>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2.5 rounded-[3px] px-3 py-2.5 text-sm text-[var(--color-text)] hover:bg-[var(--color-surface)]"
        >
          <Store className="size-4 shrink-0" strokeWidth={1.7} />
          عرض المتجر
        </a>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-[3px] px-3 py-2.5 text-start text-sm text-[var(--color-danger)] hover:bg-[var(--color-surface)]"
        >
          <LogOut className="size-4 shrink-0" strokeWidth={1.7} />
          تسجيل الخروج
        </button>
      </div>
    </div>
  )
}
