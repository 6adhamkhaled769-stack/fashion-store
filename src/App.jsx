import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'

import StorefrontLayout from '@/layouts/StorefrontLayout'
import AdminLayout from '@/layouts/AdminLayout'
import PageLoader from '@/components/common/PageLoader'
import ConfigWarningBanner from '@/components/common/ConfigWarningBanner'
import ProtectedRoute from '@/components/routing/ProtectedRoute'
import AdminProtectedRoute from '@/components/routing/AdminProtectedRoute'

// PHASE 17B — Code Splitting: كل صفحة بقت chunk منفصل يتحمّل عند
// الحاجة بس، بدل ما يكون كل المتجر ولوحة التحكم (اللي فيها Supabase
// queries كتير) جوّه ملف JS واحد ضخم يتحمّله أي زائر حتى لو داخل
// يشوف الصفحة الرئيسية بس. ده أكبر تحسين أداء ممكن في مشروع SPA
// زي ده — قلّل حجم أول تحميل بشكل كبير (راجع تحذير حجم الحزمة اللي
// كان ظاهر في كل build قبل كده).
const Home = lazy(() => import('@/pages/Home'))
const Products = lazy(() => import('@/pages/Products'))
const ProductDetails = lazy(() => import('@/pages/ProductDetails'))
const Cart = lazy(() => import('@/pages/Cart'))
const Checkout = lazy(() => import('@/pages/Checkout'))
const Login = lazy(() => import('@/pages/Login'))
const Register = lazy(() => import('@/pages/Register'))
const ForgotPassword = lazy(() => import('@/pages/ForgotPassword'))
const ResetPassword = lazy(() => import('@/pages/ResetPassword'))
const Profile = lazy(() => import('@/pages/Profile'))
const Orders = lazy(() => import('@/pages/Orders'))
const TrackOrder = lazy(() => import('@/pages/TrackOrder'))
const Wishlist = lazy(() => import('@/pages/Wishlist'))
const NotFound = lazy(() => import('@/pages/NotFound'))
const Policy = lazy(() => import('@/pages/Policy'))

const AdminLogin = lazy(() => import('@/pages/admin/AdminLogin'))
const AdminOverview = lazy(() => import('@/pages/admin/AdminOverview'))
const AdminProducts = lazy(() => import('@/pages/admin/AdminProducts'))
const AdminProductForm = lazy(() => import('@/pages/admin/AdminProductForm'))
const AdminCategories = lazy(() => import('@/pages/admin/AdminCategories'))
const AdminOrders = lazy(() => import('@/pages/admin/AdminOrders'))
const AdminCustomers = lazy(() => import('@/pages/admin/AdminCustomers'))
const AdminCoupons = lazy(() => import('@/pages/admin/AdminCoupons'))
const AdminSettings = lazy(() => import('@/pages/admin/AdminSettings'))
const AdminNewsletter = lazy(() => import('@/pages/admin/AdminNewsletter'))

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
 * - كل الصفحات محمَّلة بالـ lazy loading (PHASE 17B) داخل Suspense
 *   واحد يغلّف الشجرة كلها — الـ layouts (Header/Footer/Sidebar) لسه
 *   محمَّلة فورًا لأنها صغيرة ومطلوبة دائمًا.
 */
function App() {
  return (
    <>
      <ConfigWarningBanner />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Storefront */}
          <Route element={<StorefrontLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/products" element={<Products />} />
            <Route path="/products/:slug" element={<ProductDetails />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/checkout" element={<Checkout />} />

            <Route path="/shipping" element={<Policy kind="shipping" />} />
            <Route path="/returns" element={<Policy kind="returns" />} />
            <Route path="/privacy" element={<Policy kind="privacy" />} />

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
            {/* تتبّع الطلب متاح للزائر — مش محتاج تسجيل دخول */}
            <Route path="/track" element={<TrackOrder />} />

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
            <Route path="newsletter" element={<AdminNewsletter />} />
          </Route>
        </Routes>
      </Suspense>
    </>
  )
}

export default App
