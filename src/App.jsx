import { Routes, Route } from 'react-router-dom'

import StorefrontLayout from '@/layouts/StorefrontLayout'
import AdminLayout from '@/layouts/AdminLayout'

import Home from '@/pages/Home'
import Products from '@/pages/Products'
import ProductDetails from '@/pages/ProductDetails'
import Cart from '@/pages/Cart'
import Checkout from '@/pages/Checkout'
import Login from '@/pages/Login'
import Register from '@/pages/Register'
import ForgotPassword from '@/pages/ForgotPassword'
import ResetPassword from '@/pages/ResetPassword'
import Profile from '@/pages/Profile'
import Orders from '@/pages/Orders'
import Wishlist from '@/pages/Wishlist'
import NotFound from '@/pages/NotFound'
import ProtectedRoute from '@/components/routing/ProtectedRoute'

import AdminLogin from '@/pages/admin/AdminLogin'
import AdminOverview from '@/pages/admin/AdminOverview'
import AdminProducts from '@/pages/admin/AdminProducts'
import AdminProductForm from '@/pages/admin/AdminProductForm'
import AdminCategories from '@/pages/admin/AdminCategories'
import AdminOrders from '@/pages/admin/AdminOrders'
import AdminCustomers from '@/pages/admin/AdminCustomers'
import AdminCoupons from '@/pages/admin/AdminCoupons'
import AdminSettings from '@/pages/admin/AdminSettings'
import AdminProtectedRoute from '@/components/routing/AdminProtectedRoute'

/**
 * شجرة الراوتس الكاملة للمشروع.
 *
 * ملاحظات مهمة:
 * - حماية راوتس /admin (Admin-only) مفعّلة فعليًا عبر
 *   AdminProtectedRoute (PHASE 11)، وتتحقق من profiles.role = 'admin'
 *   وليس مجرد تسجيل الدخول.
 * - حماية راوتس المستخدم المسجّل (Profile / Orders) مفعّلة فعليًا
 *   عبر ProtectedRoute (PHASE 7). المفضلة تبقى متاحة للزوّار أيضًا
 *   (تُحفظ محليًا حتى بدون تسجيل دخول).
 * - في هذه المرحلة (PHASE 1) الهدف فقط هو التأكد أن كل الروابط
 *   تعمل وتؤدي إلى الصفحة الصحيحة.
 */
function App() {
  return (
    <Routes>
      {/* Storefront */}
      <Route element={<StorefrontLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:slug" element={<ProductDetails />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />

        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute>
              <Orders />
            </ProtectedRoute>
          }
        />
        <Route path="/wishlist" element={<Wishlist />} />

        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Admin */}
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route
        path="/admin"
        element={
          <AdminProtectedRoute>
            <AdminLayout />
          </AdminProtectedRoute>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="products/new" element={<AdminProductForm />} />
        <Route path="products/:id/edit" element={<AdminProductForm />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="customers" element={<AdminCustomers />} />
        <Route path="coupons" element={<AdminCoupons />} />
        <Route path="settings" element={<AdminSettings />} />
      </Route>
    </Routes>
  )
}

export default App
