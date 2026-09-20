-- =====================================================================
-- reset-demo-data.sql
-- =====================================================================
-- ⚠️ تحذير: هذا السكريبت يحذف كل بيانات المتجر التجريبية نهائيًا
-- (منتجات، أصناف، طلبات، كوبونات) — لا يمكن التراجع عنه.
--
-- استخدميه فقط لما تكوني جاهزة تبدّلي بيانات "أطلس" التجريبية
-- (اللي جت من seed.sql) ببيانات عميل حقيقي، وقبل ما تضيفي أي منتجات
-- حقيقية. لا يمسّ هيكل الجداول ولا سياسات RLS ولا حسابات المستخدمين
-- (auth.users/profiles) — الأدمن اللي رقّيتيه يفضل أدمن.
--
-- صف store_settings (id=1) ما بيتمسحش هنا عمدًا — عدّليه من
-- /admin/settings في الموقع نفسه بدل SQL، وهو الأسهل والأصح.

truncate table
  public.order_items,
  public.orders,
  public.coupon_usage,
  public.coupons,
  public.product_variants,
  public.product_images,
  public.products,
  public.categories
restart identity cascade;
