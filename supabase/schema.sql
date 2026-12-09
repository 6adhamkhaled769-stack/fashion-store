-- =====================================================================
-- Fashion Store — Database Schema (PHASE 8)
-- =====================================================================
-- طريقة التطبيق: انسخ هذا الملف بالكامل والصقه في
-- Supabase Dashboard > SQL Editor > New query، ثم اضغط Run.
-- الملف idempotent قدر الإمكان (يستخدم IF NOT EXISTS) بحيث يمكن
-- إعادة تشغيله بأمان تقريبًا، لكن الأفضل تشغيله مرة واحدة على
-- مشروع Supabase جديد وفارغ.
--
-- الترتيب داخل الملف:
--   1) Extensions
--   2) دوال مساعدة عامة (updated_at, is_admin, order_number)
--   3) الجداول (بالترتيب حسب الاعتمادية بين الجداول)
--   4) الفهارس (Indexes)
--   5) الـ Triggers
--   6) Row Level Security (تفعيل + سياسات لكل جدول)
-- =====================================================================


-- =====================================================================
-- 1) EXTENSIONS
-- =====================================================================
create extension if not exists pgcrypto;   -- من أجل gen_random_uuid()


-- =====================================================================
-- 2) دوال مساعدة عامة
-- =====================================================================

-- 2.1) دالة عامة لتحديث عمود updated_at تلقائيًا عند أي UPDATE
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- 2.2) دالة is_admin() تُعرَّف لاحقًا بعد إنشاء جدول profiles (قسم 3.1)
-- لأنها تعتمد عليه مباشرة — انظر القسم "2.2b" أسفل جدول profiles.

-- 2.3) توليد رقم طلب بشري مقروء (ORD-000123) بدل الاعتماد فقط على uuid
create sequence if not exists public.order_number_seq start 1001;

create or replace function public.generate_order_number()
returns trigger as $$
begin
  if new.order_number is null then
    new.order_number := 'ORD-' || lpad(nextval('public.order_number_seq')::text, 6, '0');
  end if;
  return new;
end;
$$ language plpgsql;


-- =====================================================================
-- 3) الجداول
-- =====================================================================

-- -----------------------------------------------------------------
-- 3.1) profiles — بيانات إضافية لكل مستخدم مسجَّل (يمتد auth.users)
-- -----------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text,
  phone       text,
  role        text not null default 'customer' check (role in ('customer', 'admin')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on table public.profiles is 'بيانات إضافية لكل مستخدم — تمتد auth.users المُدارة من Supabase Auth.';

-- 2.2b) دالة is_admin() — تُستخدم داخل سياسات RLS للتحقق أن المستخدم
-- الحالي (auth.uid()) لديه role = 'admin' في جدول profiles. عُرِّفت
-- هنا (بعد جدول profiles مباشرة) لأنها تعتمد عليه. SECURITY DEFINER
-- + search_path ثابت لمنع أي التفاف أمني ولمنع التكرار اللانهائي
-- عند استخدامها داخل سياسة جدول profiles نفسه.
create or replace function public.is_admin()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$ language sql stable security definer set search_path = public;

-- -----------------------------------------------------------------
-- 3.2) categories — أقسام المتجر (نسائي/رجالي/أحذية...)
-- -----------------------------------------------------------------
create table if not exists public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  image_url   text,
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------
-- 3.3) products — المنتج الأساسي (بدون مقاس/لون — ذلك في variants)
-- -----------------------------------------------------------------
create table if not exists public.products (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique,
  name          text not null,
  description   text,
  category_id   uuid references public.categories(id) on delete set null,
  price         numeric(10, 2) not null check (price >= 0),
  old_price     numeric(10, 2) check (old_price is null or old_price >= 0),
  is_featured   boolean not null default false,
  is_new        boolean not null default false,
  is_best_seller boolean not null default false,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- -----------------------------------------------------------------
-- 3.4) product_images — صور متعددة لكل منتج، بترتيب عرض محدد
-- -----------------------------------------------------------------
create table if not exists public.product_images (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  url         text not null,
  alt_text    text,
  sort_order  integer not null default 0
);

-- -----------------------------------------------------------------
-- 3.5) product_variants — كل تركيبة (مقاس × لون) بمخزونها الخاص
-- -----------------------------------------------------------------
create table if not exists public.product_variants (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products(id) on delete cascade,
  size        text,
  color_name  text,
  color_hex   text,
  sku         text unique,
  stock       integer not null default 0 check (stock >= 0),
  created_at  timestamptz not null default now()
);

-- ⚠️ ملاحظة PostgreSQL مهمة: قيد UNIQUE عادي على (product_id, size,
-- color_name) لن يمنع التكرار عندما يكون color_name = NULL (منتجات
-- بلا لون، مثل الأحذية/الإكسسوارات هنا) — لأن PostgreSQL لا يعتبر
-- NULL مساويًا لـ NULL في قيود UNIQUE. لذلك نستخدم فهرس UNIQUE على
-- تعبير coalesce() بدل قيد الجدول العادي، وهو يحل المشكلة تمامًا
-- ويجعل ON CONFLICT يعمل بشكل صحيح حتى مع القيم الفارغة.
create unique index if not exists uq_product_variants_product_size_color
  on public.product_variants (product_id, size, (coalesce(color_name, '')));

comment on table public.product_variants is 'كل صف = تركيبة مقاس+لون واحدة لمنتج معيّن، بمخزون مستقل. مثال: S/أسود/10.';

-- -----------------------------------------------------------------
-- 3.6) cart / cart_items — سلة كل مستخدم مسجَّل (مزامنة عبر الأجهزة)
-- -----------------------------------------------------------------
create table if not exists public.cart (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  cart_id     uuid not null references public.cart(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete cascade,
  variant_id  uuid references public.product_variants(id) on delete set null,
  quantity    integer not null default 1 check (quantity > 0),
  created_at  timestamptz not null default now(),
  unique (cart_id, product_id, variant_id)
);

-- -----------------------------------------------------------------
-- 3.7) wishlist / wishlist_items
-- -----------------------------------------------------------------
create table if not exists public.wishlist (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null unique references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.wishlist_items (
  id            uuid primary key default gen_random_uuid(),
  wishlist_id   uuid not null references public.wishlist(id) on delete cascade,
  product_id    uuid not null references public.products(id) on delete cascade,
  created_at    timestamptz not null default now(),
  unique (wishlist_id, product_id)
);

-- -----------------------------------------------------------------
-- 3.8) orders — رأس الطلب (COD حاليًا، architecture جاهزة لـ Online)
-- -----------------------------------------------------------------
create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  order_number      text unique,
  user_id           uuid references auth.users(id) on delete set null, -- null = طلب زائر (guest)
  customer_name     text not null,
  phone             text not null,
  email             text,
  address           text not null,
  city              text not null,
  notes             text,
  status            text not null default 'pending'
                      check (status in ('pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled')),
  payment_method    text not null default 'cod' check (payment_method in ('cod', 'online')),
  payment_status    text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  subtotal          numeric(10, 2) not null default 0,
  discount_amount   numeric(10, 2) not null default 0,
  shipping_fee      numeric(10, 2) not null default 0,
  total             numeric(10, 2) not null default 0,
  coupon_code       text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

comment on column public.orders.payment_method is
  'cod الآن فقط. عمود payment_status جاهز مسبقًا لدمج بوابة دفع إلكتروني لاحقًا دون تعديل الجدول.';

-- -----------------------------------------------------------------
-- 3.9) order_items — سطور الطلب (نسخة/snapshot من بيانات المنتج
-- وقت الشراء، حتى لو تغيّر اسم/سعر المنتج لاحقًا)
-- -----------------------------------------------------------------
create table if not exists public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders(id) on delete cascade,
  product_id    uuid references public.products(id) on delete set null,
  variant_id    uuid references public.product_variants(id) on delete set null,
  product_name  text not null,
  size          text,
  color_name    text,
  unit_price    numeric(10, 2) not null check (unit_price >= 0),
  quantity      integer not null check (quantity > 0),
  line_total    numeric(10, 2) not null check (line_total >= 0)
);

-- -----------------------------------------------------------------
-- 3.10) coupons / coupon_usage
-- -----------------------------------------------------------------
create table if not exists public.coupons (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique,
  type              text not null check (type in ('percentage', 'fixed')),
  value             numeric(10, 2) not null check (value > 0),
  min_order_amount  numeric(10, 2) not null default 0,
  usage_limit       integer,                 -- NULL = بلا حد أقصى
  times_used        integer not null default 0,
  expires_at        timestamptz,             -- NULL = بلا تاريخ انتهاء
  is_active         boolean not null default true,
  created_at        timestamptz not null default now()
);

create table if not exists public.coupon_usage (
  id          uuid primary key default gen_random_uuid(),
  coupon_id   uuid not null references public.coupons(id) on delete cascade,
  order_id    uuid references public.orders(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null,
  used_at     timestamptz not null default now()
);

-- -----------------------------------------------------------------
-- 3.11) store_settings — صف واحد فقط (id ثابت = 1)، هوية المتجر
-- الكاملة القابلة للتخصيص من لوحة التحكم — أساس قابلية إعادة البيع
-- -----------------------------------------------------------------
create table if not exists public.store_settings (
  id                smallint primary key default 1 check (id = 1),
  store_name        text not null default 'متجري',
  legal_name        text,
  english_name      text,
  tagline           text,
  store_description text,
  announcement      text,
  logo_url          text,
  favicon_url       text,
  primary_color     text not null default '#1c1b19',
  secondary_color   text not null default '#7a2430',
  whatsapp          text,
  phone             text,
  email             text,
  address           text,
  instagram         text,
  facebook          text,
  tiktok            text,
  shipping_fee      numeric(10, 2) not null default 0,
  currency          text not null default 'EGP',
  updated_at        timestamptz not null default now()
);

-- آمن لإعادة التشغيل على قاعدة بيانات طُبِّق عليها schema.sql سابقًا
-- (PHASE 8) قبل إضافة هذه الأعمدة في PHASE 9 — لا يحذف أو يغيّر أي
-- بيانات موجودة.
alter table public.store_settings add column if not exists legal_name text;
alter table public.store_settings add column if not exists english_name text;
alter table public.store_settings add column if not exists tagline text;
alter table public.store_settings add column if not exists announcement text;

comment on table public.store_settings is
  'صف واحد فقط (id=1) — هذا هو مصدر الحقيقة الوحيد لهوية المتجر (اسم/لوجو/ألوان/تواصل)، تقرأه الواجهة عند الإقلاع بدل أي قيم ثابتة في الكود، مما يجعل نفس المشروع قابلًا لإعادة البيع لعملاء مختلفين.';

-- صف افتراضي واحد وحيد، حتى لا تُقرأ الواجهة صفًا فارغًا عند أول
-- تشغيل قبل أن يدخل الأدمن على Store Settings ويخصّصه (PHASE 15).
insert into public.store_settings (id) values (1)
  on conflict (id) do nothing;


-- =====================================================================
-- 4) الفهارس (Indexes) — لتسريع الاستعلامات الشائعة
-- =====================================================================
create index if not exists idx_products_category_id on public.products(category_id);
create index if not exists idx_products_is_active on public.products(is_active);
create index if not exists idx_products_is_featured on public.products(is_featured) where is_featured = true;
create index if not exists idx_products_is_new on public.products(is_new) where is_new = true;

create index if not exists idx_product_images_product_id on public.product_images(product_id);
create index if not exists idx_product_variants_product_id on public.product_variants(product_id);

create index if not exists idx_cart_items_cart_id on public.cart_items(cart_id);
create index if not exists idx_wishlist_items_wishlist_id on public.wishlist_items(wishlist_id);

create index if not exists idx_orders_user_id on public.orders(user_id);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_order_items_order_id on public.order_items(order_id);

create index if not exists idx_coupon_usage_coupon_id on public.coupon_usage(coupon_id);


-- =====================================================================
-- 5) الـ Triggers
-- =====================================================================

-- 5.1) تحديث updated_at تلقائيًا
drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();

-- 5.2) توليد order_number تلقائيًا عند إنشاء طلب جديد
drop trigger if exists trg_orders_order_number on public.orders;
create trigger trg_orders_order_number before insert on public.orders
  for each row execute function public.generate_order_number();

-- 5.3) إنشاء صف profiles تلقائيًا عند تسجيل مستخدم جديد في Supabase Auth
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'phone'
  )
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists trg_on_auth_user_created on auth.users;
create trigger trg_on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 5.4) منع أي مستخدم عادي من ترقية نفسه إلى admin عبر UPDATE مباشر
-- على profiles (الأدمن فقط يستطيع تغيير role، عبر service role من
-- لوحة تحكم Supabase أو RPC محمي لاحقًا).
create or replace function public.prevent_self_role_escalation()
returns trigger as $$
begin
  -- auth.uid() يكون NULL عند التنفيذ من SQL Editor أو service role أو
  -- migration مباشرة (سياق موثوق أصلاً) — نسمح بالتغيير هناك، وهذا
  -- بالضبط المسار الذي يُستخدم لترقية أول أدمن للمتجر يدويًا. أمّا
  -- عند وجود auth.uid() (مستخدم فعلي متصل عبر التطبيق عبر PostgREST)
  -- فلا يُسمح بتغيير role إلا لأدمن حالي بالفعل.
  if new.role is distinct from old.role
     and auth.uid() is not null
     and not public.is_admin() then
    raise exception 'غير مسموح بتغيير الصلاحية (role) بنفسك';
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists trg_prevent_role_escalation on public.profiles;
create trigger trg_prevent_role_escalation before update on public.profiles
  for each row execute function public.prevent_self_role_escalation();


-- =====================================================================
-- 6) Row Level Security
-- =====================================================================

alter table public.profiles        enable row level security;
alter table public.categories      enable row level security;
alter table public.products        enable row level security;
alter table public.product_images  enable row level security;
alter table public.product_variants enable row level security;
alter table public.cart            enable row level security;
alter table public.cart_items      enable row level security;
alter table public.wishlist        enable row level security;
alter table public.wishlist_items  enable row level security;
alter table public.orders          enable row level security;
alter table public.order_items     enable row level security;
alter table public.coupons         enable row level security;
alter table public.coupon_usage    enable row level security;
alter table public.store_settings  enable row level security;

-- -----------------------------------------------------------------
-- 6.1) profiles — كل مستخدم يرى/يعدّل صفّه فقط، الأدمن يرى الكل
-- -----------------------------------------------------------------
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin());

-- الإدراج يتم تلقائيًا عبر trigger (handle_new_user) وليس من الواجهة
-- مباشرة، لكن نسمح به احتياطيًا لو احتاج المستخدم إنشاء صفّه بنفسه.
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (id = auth.uid());

-- -----------------------------------------------------------------
-- 6.2) categories — قراءة عامة للأقسام النشطة، الأدمن يدير كل شيء
-- -----------------------------------------------------------------
drop policy if exists "categories_public_read_active" on public.categories;
create policy "categories_public_read_active" on public.categories
  for select using (is_active = true or public.is_admin());

drop policy if exists "categories_admin_write" on public.categories;
create policy "categories_admin_write" on public.categories
  for insert with check (public.is_admin());
drop policy if exists "categories_admin_update" on public.categories;
create policy "categories_admin_update" on public.categories
  for update using (public.is_admin());
drop policy if exists "categories_admin_delete" on public.categories;
create policy "categories_admin_delete" on public.categories
  for delete using (public.is_admin());

-- -----------------------------------------------------------------
-- 6.3) products — نفس منطق categories
-- -----------------------------------------------------------------
drop policy if exists "products_public_read_active" on public.products;
create policy "products_public_read_active" on public.products
  for select using (is_active = true or public.is_admin());

drop policy if exists "products_admin_insert" on public.products;
create policy "products_admin_insert" on public.products
  for insert with check (public.is_admin());
drop policy if exists "products_admin_update" on public.products;
create policy "products_admin_update" on public.products
  for update using (public.is_admin());
drop policy if exists "products_admin_delete" on public.products;
create policy "products_admin_delete" on public.products
  for delete using (public.is_admin());

-- -----------------------------------------------------------------
-- 6.4) product_images / product_variants — قراءة عامة (لا بيانات
-- حساسة)، وكتابة للأدمن فقط
-- -----------------------------------------------------------------
drop policy if exists "product_images_public_read" on public.product_images;
create policy "product_images_public_read" on public.product_images
  for select using (true);
drop policy if exists "product_images_admin_write" on public.product_images;
create policy "product_images_admin_write" on public.product_images
  for insert with check (public.is_admin());
drop policy if exists "product_images_admin_update" on public.product_images;
create policy "product_images_admin_update" on public.product_images
  for update using (public.is_admin());
drop policy if exists "product_images_admin_delete" on public.product_images;
create policy "product_images_admin_delete" on public.product_images
  for delete using (public.is_admin());

drop policy if exists "product_variants_public_read" on public.product_variants;
create policy "product_variants_public_read" on public.product_variants
  for select using (true);
drop policy if exists "product_variants_admin_write" on public.product_variants;
create policy "product_variants_admin_write" on public.product_variants
  for insert with check (public.is_admin());
drop policy if exists "product_variants_admin_update" on public.product_variants;
create policy "product_variants_admin_update" on public.product_variants
  for update using (public.is_admin());
drop policy if exists "product_variants_admin_delete" on public.product_variants;
create policy "product_variants_admin_delete" on public.product_variants
  for delete using (public.is_admin());

-- -----------------------------------------------------------------
-- 6.5) cart / cart_items — ملكية خاصة صِرفة (المستخدم فقط)
-- -----------------------------------------------------------------
drop policy if exists "cart_owner_all" on public.cart;
create policy "cart_owner_all" on public.cart
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "cart_items_owner_all" on public.cart_items;
create policy "cart_items_owner_all" on public.cart_items
  for all using (
    exists (select 1 from public.cart c where c.id = cart_id and c.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.cart c where c.id = cart_id and c.user_id = auth.uid())
  );

-- -----------------------------------------------------------------
-- 6.6) wishlist / wishlist_items — نفس منطق cart
-- -----------------------------------------------------------------
drop policy if exists "wishlist_owner_all" on public.wishlist;
create policy "wishlist_owner_all" on public.wishlist
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "wishlist_items_owner_all" on public.wishlist_items;
create policy "wishlist_items_owner_all" on public.wishlist_items
  for all using (
    exists (select 1 from public.wishlist w where w.id = wishlist_id and w.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.wishlist w where w.id = wishlist_id and w.user_id = auth.uid())
  );

-- -----------------------------------------------------------------
-- 6.7) orders — يشمل دعم Guest Checkout (user_id = null)
-- -----------------------------------------------------------------
-- القراءة: صاحب الطلب المسجَّل، أو الأدمن. طلبات الزوار (user_id
-- فارغ) لا يمكن قراءتها لاحقًا إلا من الأدمن — وهذا سلوك متوقّع
-- ومقصود (الزائر يعتمد على رسالة التأكيد الفورية بعد إرسال الطلب).
drop policy if exists "orders_select_own_or_admin" on public.orders;
create policy "orders_select_own_or_admin" on public.orders
  for select using (
    (user_id is not null and user_id = auth.uid()) or public.is_admin()
  );

-- الإدراج: مسموح للزوار (anon) وللمسجَّلين، بشرط أن user_id إمّا
-- فارغ (طلب زائر) أو يطابق المستخدم الحالي (لا يمكن انتحال هوية
-- مستخدم آخر عند إنشاء الطلب).
drop policy if exists "orders_insert_guest_or_own" on public.orders;
create policy "orders_insert_guest_or_own" on public.orders
  for insert with check (user_id is null or user_id = auth.uid());

-- تعديل: الأدمن فقط يغيّر حالة الطلب بحرّية. نسمح أيضًا لصاحب الطلب
-- بإلغاء طلبه بنفسه طالما لا يزال Pending فقط.
drop policy if exists "orders_update_admin" on public.orders;
create policy "orders_update_admin" on public.orders
  for update using (public.is_admin());

drop policy if exists "orders_cancel_own_pending" on public.orders;
create policy "orders_cancel_own_pending" on public.orders
  for update
  using (user_id = auth.uid() and status = 'pending')
  with check (status = 'cancelled');

-- -----------------------------------------------------------------
-- 6.8) order_items
-- -----------------------------------------------------------------
-- ⚠️ ملاحظة أمان: سياسة الإدراج أدناه تسمح بإضافة سطور لأي طلب
-- "زائر" (user_id فارغ) طالما الطلب موجود، لتسهيل إتمام Checkout من
-- الواجهة مباشرة بدون Edge Function. هذا مقبول لمرحلة MVP لأن سطور
-- الطلب لا تحتوي بيانات حسّاسة عن طرف ثالث، لكن يُنصح لاحقًا (بعد
-- الإطلاق) بنقل عملية "إنشاء طلب + سطوره" إلى RPC/Edge Function
-- واحدة (SECURITY DEFINER) لإغلاق هذه الثغرة النظرية تمامًا.
drop policy if exists "order_items_select_via_order" on public.order_items;
create policy "order_items_select_via_order" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists "order_items_insert_via_order" on public.order_items;
create policy "order_items_insert_via_order" on public.order_items
  for insert with check (
    exists (
      select 1 from public.orders o
      where o.id = order_id and (o.user_id is null or o.user_id = auth.uid())
    )
  );

drop policy if exists "order_items_admin_update" on public.order_items;
create policy "order_items_admin_update" on public.order_items
  for update using (public.is_admin());
drop policy if exists "order_items_admin_delete" on public.order_items;
create policy "order_items_admin_delete" on public.order_items
  for delete using (public.is_admin());

-- -----------------------------------------------------------------
-- 6.9) coupons — قراءة عامة للكوبونات الفعّالة فقط (اللازمة للتحقق
-- من الكود عند الـ checkout)، وكتابة للأدمن فقط
-- -----------------------------------------------------------------
drop policy if exists "coupons_public_read_active" on public.coupons;
create policy "coupons_public_read_active" on public.coupons
  for select using (
    (is_active = true and (expires_at is null or expires_at > now())) or public.is_admin()
  );

drop policy if exists "coupons_admin_insert" on public.coupons;
create policy "coupons_admin_insert" on public.coupons
  for insert with check (public.is_admin());
drop policy if exists "coupons_admin_update" on public.coupons;
create policy "coupons_admin_update" on public.coupons
  for update using (public.is_admin());
drop policy if exists "coupons_admin_delete" on public.coupons;
create policy "coupons_admin_delete" on public.coupons
  for delete using (public.is_admin());

-- -----------------------------------------------------------------
-- 6.10) coupon_usage — سجل داخلي؛ المستخدم يرى استخدامه فقط،
-- الأدمن يرى كل شيء
-- -----------------------------------------------------------------
drop policy if exists "coupon_usage_select_own_or_admin" on public.coupon_usage;
create policy "coupon_usage_select_own_or_admin" on public.coupon_usage
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists "coupon_usage_insert" on public.coupon_usage;
create policy "coupon_usage_insert" on public.coupon_usage
  for insert with check (user_id is null or user_id = auth.uid());

drop policy if exists "coupon_usage_admin_write" on public.coupon_usage;
create policy "coupon_usage_admin_write" on public.coupon_usage
  for update using (public.is_admin());

-- -----------------------------------------------------------------
-- 6.11) store_settings — قراءة عامة بالكامل (الواجهة تحتاجها قبل
-- تسجيل الدخول)، وكتابة للأدمن فقط
-- -----------------------------------------------------------------
drop policy if exists "store_settings_public_read" on public.store_settings;
create policy "store_settings_public_read" on public.store_settings
  for select using (true);

drop policy if exists "store_settings_admin_insert" on public.store_settings;
create policy "store_settings_admin_insert" on public.store_settings
  for insert with check (public.is_admin());
drop policy if exists "store_settings_admin_update" on public.store_settings;
create policy "store_settings_admin_update" on public.store_settings
  for update using (public.is_admin());

-- =====================================================================
-- نهاية الملف
-- =====================================================================


-- =====================================================================
-- 7) إضافة PHASE 10 — خصم المخزون تلقائيًا عند إنشاء طلب
-- =====================================================================
-- هذا الجزء إضافي وآمن لإعادة التشغيل (CREATE OR REPLACE / DROP IF
-- EXISTS) — يمكن تشغيله بمفرده في SQL Editor حتى لو سبق وشغّلتِ باقي
-- هذا الملف من قبل (PHASE 8). لا يمسّ أي جدول أو بيانات موجودة.
--
-- لماذا Trigger وليس تحديث من الواجهة مباشرة؟ لأن سياسات RLS تمنع
-- عمدًا أي مستخدم عادي (حتى المسجَّل) من تعديل عمود stock في
-- product_variants (انظر 6.4) — وهذا صحيح أمنيًا (لا نثق بالعميل في
-- تعديل مخزونه بنفسه). الحل الصحيح: SECURITY DEFINER trigger يعمل
-- بصلاحيات النظام بعد إدراج كل سطر طلب (order_items) فيخصم الكمية
-- تلقائيًا من نفس الـ variant، بغض النظر عمّن أنشأ الطلب (زائر أو
-- مسجَّل)، ودون أي صلاحية إضافية مطلوبة من جهة الواجهة.
create or replace function public.decrement_variant_stock()
returns trigger as $$
begin
  if new.variant_id is not null then
    update public.product_variants
    set stock = greatest(stock - new.quantity, 0)
    where id = new.variant_id;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists trg_decrement_variant_stock on public.order_items;
create trigger trg_decrement_variant_stock
  after insert on public.order_items
  for each row execute function public.decrement_variant_stock();

comment on function public.decrement_variant_stock() is
  'يخصم المخزون تلقائيًا من product_variants عند إضافة سطر طلب جديد. لا يُعيد المخزون تلقائيًا عند إلغاء الطلب حاليًا — إعادة المخزون عند الإلغاء تحتاج قرارًا تجاريًا (يُترَك للأدمن يدويًا من PHASE 12 حاليًا).';


-- =====================================================================
-- 8) إضافة PHASE 12 — Storage bucket لصور المنتجات
-- =====================================================================
-- آمن لإعادة التشغيل. يمكن تنفيذه بمفرده في SQL Editor.
--
-- الـ bucket عام للقراءة (public read) — أي زائر للمتجر يحتاج يشوف
-- صور المنتجات بدون تسجيل دخول، وهذا طبيعي وآمن (الصور ليست بيانات
-- حساسة). لكن الكتابة (رفع/تعديل/حذف) مقصورة على is_admin() فقط،
-- بنفس منطق باقي سياسات RLS في هذا الملف.

insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "product_images_public_read" on storage.objects;
create policy "product_images_public_read" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "product_images_admin_insert" on storage.objects;
create policy "product_images_admin_insert" on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product_images_admin_update" on storage.objects;
create policy "product_images_admin_update" on storage.objects
  for update using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product_images_admin_delete" on storage.objects;
create policy "product_images_admin_delete" on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_admin());


-- =====================================================================
-- 8) إضافة PHASE 12C — Storage bucket لصور المنتجات
-- =====================================================================
-- آمن لإعادة التشغيل (ON CONFLICT / DROP POLICY IF EXISTS). يمكن
-- تشغيل هذا القسم بمفرده في SQL Editor حتى لو سبق تشغيل باقي الملف.
--
-- Bucket عام للقراءة (أي زائر يشوف صور المنتجات بدون تسجيل دخول —
-- طبيعي لمتجر إلكتروني)، لكن الكتابة (رفع/تعديل/حذف) للأدمن فقط.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "product_images_public_read" on storage.objects;
create policy "product_images_public_read" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "product_images_admin_insert" on storage.objects;
create policy "product_images_admin_insert" on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product_images_admin_update" on storage.objects;
create policy "product_images_admin_update" on storage.objects
  for update using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product_images_admin_delete" on storage.objects;
create policy "product_images_admin_delete" on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_admin());


-- =====================================================================
-- 9) إضافة PHASE 15 — Storage bucket لأصول هوية المتجر (شعار/أيقونة)
-- =====================================================================
-- آمن لإعادة التشغيل. نفس منطق bucket صور المنتجات (قسم 8) بالضبط:
-- قراءة عامة، كتابة للأدمن فقط.
insert into storage.buckets (id, name, public)
values ('store-assets', 'store-assets', true)
on conflict (id) do nothing;

drop policy if exists "store_assets_public_read" on storage.objects;
create policy "store_assets_public_read" on storage.objects
  for select using (bucket_id = 'store-assets');

drop policy if exists "store_assets_admin_insert" on storage.objects;
create policy "store_assets_admin_insert" on storage.objects
  for insert with check (bucket_id = 'store-assets' and public.is_admin());

drop policy if exists "store_assets_admin_update" on storage.objects;
create policy "store_assets_admin_update" on storage.objects
  for update using (bucket_id = 'store-assets' and public.is_admin());

drop policy if exists "store_assets_admin_delete" on storage.objects;
create policy "store_assets_admin_delete" on storage.objects
  for delete using (bucket_id = 'store-assets' and public.is_admin());


-- =====================================================================
-- 10) إضافة PHASE 16A — عدم الوثوق بسعر/إجمالي الطلب القادم من العميل
-- =====================================================================
-- آمن لإعادة التشغيل. هذه أهم إضافة أمنية في المشروع: حتى الآن كان
-- Checkout.jsx يحسب subtotal/total في المتصفح ويبعتهم مباشرة، وأي
-- زائر يقدر يعدّل الطلب (عبر أدوات المطوّر أو تعديل الطلب مباشرة)
-- ويبعت سعرًا مزوَّرًا. الحل الصحيح: قاعدة البيانات نفسها تعيد حساب
-- السعر من products.price الحقيقي وتتجاهل أي رقم يبعته العميل.

-- 10.1) عند إدراج كل سطر طلب، يُستبدَل السعر بالسعر الحقيقي الحالي
-- للمنتج من جدول products — بغض النظر عمّا أرسله العميل في unit_price.
create or replace function public.fill_order_item_price()
returns trigger as $$
declare
  v_price numeric(10, 2);
  v_name  text;
begin
  if new.product_id is not null then
    select price, name into v_price, v_name
    from public.products where id = new.product_id;

    if v_price is not null then
      new.unit_price := v_price;
      new.product_name := coalesce(v_name, new.product_name);
    end if;
  end if;

  new.line_total := new.unit_price * new.quantity;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists trg_fill_order_item_price on public.order_items;
create trigger trg_fill_order_item_price
  before insert on public.order_items
  for each row execute function public.fill_order_item_price();

comment on function public.fill_order_item_price() is
  'يتجاهل السعر القادم من العميل ويستبدله بسعر المنتج الحقيقي وقت الطلب — يمنع تزوير الأسعار عبر تعديل الطلب في المتصفح.';

-- 10.2) بعد إدراج سطور الطلب، تُعاد حساب subtotal/shipping_fee/total
-- للطلب بالكامل من مجموع سطوره الفعلي (وليس مما أرسله العميل عند
-- إنشاء صف orders)، ورسوم الشحن تُقرأ من store_settings الحقيقية.
create or replace function public.recalc_order_totals()
returns trigger as $$
declare
  v_subtotal numeric(10, 2);
  v_shipping numeric(10, 2);
begin
  select coalesce(sum(line_total), 0) into v_subtotal
  from public.order_items where order_id = new.order_id;

  select shipping_fee into v_shipping from public.store_settings where id = 1;

  update public.orders
  set subtotal     = v_subtotal,
      shipping_fee = coalesce(v_shipping, shipping_fee),
      total        = v_subtotal + coalesce(v_shipping, shipping_fee) - coalesce(discount_amount, 0)
  where id = new.order_id;

  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists trg_recalc_order_totals on public.order_items;
create trigger trg_recalc_order_totals
  after insert on public.order_items
  for each row execute function public.recalc_order_totals();

comment on function public.recalc_order_totals() is
  'يعيد حساب إجمالي الطلب من سطوره الفعلية بعد كل إدراج — النتيجة النهائية صحيحة دائمًا بغض النظر عمّا أرسله العميل عند إنشاء الطلب.';


-- =====================================================================
-- 11) إضافة PHASE 16B — إنشاء الطلب كعملية واحدة متكاملة (Transaction)
--     + التحقق الفعلي من توفر المخزون قبل قبول الطلب
-- =====================================================================
-- آمن لإعادة التشغيل (CREATE OR REPLACE). قبل هذه الإضافة كان إنشاء
-- الطلب يتم على خطوتين من الواجهة (insert فى orders، ثم insert فى
-- order_items) — لو فشلت الخطوة الثانية (مثلًا انقطع الاتصال) يفضل
-- طلب "يتيم" بلا منتجات في القاعدة. كمان مفيش أي تحقق فعلي من
-- المخزون قبل قبول الطلب.
--
-- الحل: دالة واحدة (RPC) تُنفَّذ كوحدة atomic — لو أي جزء فشل (خصوصًا
-- نفاد المخزون)، كل العملية تتراجع بالكامل تلقائيًا ولا يُنشأ أي شيء.
--
-- ملاحظة أمان مهمة: user_id يُؤخذ من auth.uid() الفعلي للمستخدم
-- المسجَّل دخوله في هذه اللحظة (من الـ JWT نفسه) — لا يُقرأ أبدًا من
-- البيانات المُرسَلة من العميل، حتى لا يقدر أي زائر يّدّعي إنه مستخدم
-- تاني ويسجّل طلبات باسمه.
create or replace function public.create_order(payload jsonb)
returns table (id uuid, order_number text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id     uuid;
  v_order_number text;
  v_item         jsonb;
  v_variant_id   uuid;
  v_stock        integer;
  v_product_name text;
  v_quantity     integer;
begin
  if coalesce(payload->>'customer_name', '') = '' then
    raise exception 'اسم العميل مطلوب';
  end if;
  if coalesce(payload->>'phone', '') = '' then
    raise exception 'رقم الهاتف مطلوب';
  end if;
  if coalesce(payload->>'address', '') = '' then
    raise exception 'العنوان مطلوب';
  end if;
  if jsonb_array_length(coalesce(payload->'items', '[]'::jsonb)) = 0 then
    raise exception 'لا يمكن إنشاء طلب بدون منتجات';
  end if;

  insert into public.orders (
    user_id, customer_name, phone, email, address, city, notes,
    payment_method, subtotal, shipping_fee, discount_amount, total
  ) values (
    auth.uid(), -- من الجلسة الفعلية، وليس من بيانات العميل المُرسَلة
    payload->>'customer_name',
    payload->>'phone',
    payload->>'email',
    payload->>'address',
    payload->>'city',
    payload->>'notes',
    coalesce(payload->>'payment_method', 'cod'),
    0, 0, 0, 0 -- قيم مؤقتة، تُصحَّح تلقائيًا بواسطة trigger recalc_order_totals بعد إدراج السطور
  )
  returning public.orders.id, public.orders.order_number into v_order_id, v_order_number;

  for v_item in select * from jsonb_array_elements(payload->'items')
  loop
    v_variant_id := nullif(v_item->>'variant_id', '')::uuid;
    v_quantity   := coalesce((v_item->>'quantity')::integer, 1);

    if v_quantity < 1 then
      raise exception 'الكمية غير صحيحة';
    end if;

    if v_variant_id is not null then
      -- FOR UPDATE: قفل صف المخزون حتى نهاية العملية، يمنع طلبين
      -- متزامنين من حجز آخر قطعة في نفس اللحظة (race condition)
      select stock into v_stock
      from public.product_variants
      where id = v_variant_id
      for update;

      if v_stock is null then
        raise exception 'المتغيّر المطلوب غير موجود';
      end if;

      if v_stock < v_quantity then
        select name into v_product_name from public.products where id = (v_item->>'product_id')::uuid;
        raise exception 'الكمية المطلوبة من "%" غير متوفرة، المتوفر حاليًا: % فقط',
          coalesce(v_product_name, 'المنتج'), v_stock;
      end if;
    end if;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name, size, color_name, unit_price, quantity, line_total
    ) values (
      v_order_id,
      nullif(v_item->>'product_id', '')::uuid,
      v_variant_id,
      v_item->>'product_name',
      v_item->>'size',
      v_item->>'color_name',
      coalesce((v_item->>'unit_price')::numeric, 0), -- سيُتجاهَل ويُستبدَل بالسعر الحقيقي (trigger من قسم 10)
      v_quantity,
      0 -- يُحسب تلقائيًا بواسطة trigger fill_order_item_price
    );
  end loop;

  return query select v_order_id, v_order_number;
end;
$$;

grant execute on function public.create_order(jsonb) to anon, authenticated;

comment on function public.create_order(jsonb) is
  'ينشئ طلبًا كاملًا (orders + order_items) كعملية واحدة atomic، مع قفل والتحقق من المخزون الفعلي قبل القبول، وربط الطلب بالمستخدم الحقيقي من auth.uid() فقط.';


-- =====================================================================
-- 12) تحصين أمني (28 نوفمبر 2026) — مطبَّق على قاعدة البيانات الحية
--     - create_order: كل سطر لازم يكون له منتج فعّال، السعر من جدول
--       products فقط، الدفع عند الاستلام فقط، حدود للكمية والنصوص.
--     - منع INSERT المباشر على orders و order_items (الطلبات تُنشأ
--       عبر create_order فقط).
--     - trigger يرفض سطر طلب بدون منتج صالح.
--     - النشرة البريدية: تحقق من صيغة الإيميل.
-- =====================================================================

-- 1) create_order: strict validation, prices only from products, COD only
create or replace function public.create_order(payload jsonb)
 returns table(id uuid, order_number text)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_order_id     uuid;
  v_order_number text;
  v_item         jsonb;
  v_variant_id   uuid;
  v_product_id   uuid;
  v_stock        integer;
  v_product_name text;
  v_quantity     integer;
  v_count        integer;
begin
  if coalesce(trim(payload->>'customer_name'), '') = '' then
    raise exception 'اسم العميل مطلوب';
  end if;
  if coalesce(trim(payload->>'phone'), '') = '' then
    raise exception 'رقم الهاتف مطلوب';
  end if;
  if coalesce(trim(payload->>'address'), '') = '' then
    raise exception 'العنوان مطلوب';
  end if;
  if length(payload->>'customer_name') > 100
     or length(payload->>'address') > 500
     or length(coalesce(payload->>'notes', '')) > 1000
     or length(coalesce(payload->>'email', '')) > 254
     or length(coalesce(payload->>'city', '')) > 100 then
    raise exception 'بيانات الطلب طويلة جدًا';
  end if;
  if length(regexp_replace(payload->>'phone', '[^0-9]', '', 'g')) not between 8 and 15 then
    raise exception 'رقم الهاتف غير صحيح';
  end if;

  v_count := jsonb_array_length(coalesce(payload->'items', '[]'::jsonb));
  if v_count = 0 then
    raise exception 'لا يمكن إنشاء طلب بدون منتجات';
  end if;
  if v_count > 20 then
    raise exception 'عدد المنتجات في الطلب كبير جدًا';
  end if;

  insert into public.orders (
    user_id, customer_name, phone, email, address, city, notes,
    payment_method, subtotal, shipping_fee, discount_amount, total
  ) values (
    auth.uid(),
    trim(payload->>'customer_name'),
    trim(payload->>'phone'),
    nullif(trim(payload->>'email'), ''),
    trim(payload->>'address'),
    payload->>'city',
    payload->>'notes',
    'cod',
    0, 0, 0, 0
  )
  returning public.orders.id, public.orders.order_number into v_order_id, v_order_number;

  for v_item in select * from jsonb_array_elements(payload->'items')
  loop
    v_product_id := nullif(v_item->>'product_id', '')::uuid;
    v_variant_id := nullif(v_item->>'variant_id', '')::uuid;
    v_quantity   := coalesce((v_item->>'quantity')::integer, 1);

    if v_product_id is null
       or not exists (select 1 from public.products p where p.id = v_product_id and p.is_active) then
      raise exception 'منتج غير متاح';
    end if;

    if v_quantity < 1 or v_quantity > 10 then
      raise exception 'الكمية غير صحيحة';
    end if;

    if v_variant_id is not null then
      select pv.stock into v_stock
      from public.product_variants pv
      where pv.id = v_variant_id and pv.product_id = v_product_id
      for update;

      if v_stock is null then
        raise exception 'المتغيّر المطلوب غير موجود';
      end if;

      if v_stock < v_quantity then
        select name into v_product_name from public.products where id = v_product_id;
        raise exception 'الكمية المطلوبة من "%" غير متوفرة، المتوفر حاليًا: % فقط',
          coalesce(v_product_name, 'المنتج'), v_stock;
      end if;
    end if;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name, size, color_name, unit_price, quantity, line_total
    ) values (
      v_order_id, v_product_id, v_variant_id,
      coalesce(v_item->>'product_name', ''),
      v_item->>'size', v_item->>'color_name',
      0, v_quantity, 0
    );
  end loop;

  return query select v_order_id, v_order_number;
end;
$function$;

-- 2) no direct client inserts into orders / order_items
drop policy if exists orders_insert_guest_or_own on public.orders;
drop policy if exists order_items_insert_via_order on public.order_items;
revoke insert on public.orders from anon, authenticated;
revoke insert on public.order_items from anon, authenticated;

-- 3) defense in depth: order item must reference a real product
create or replace function public.fill_order_item_price()
 returns trigger language plpgsql security definer set search_path to 'public' as $f$
declare
  v_price numeric(10, 2);
  v_name  text;
begin
  select price, name into v_price, v_name from public.products where id = new.product_id;
  if new.product_id is null or v_price is null then
    raise exception 'منتج غير صالح';
  end if;
  new.unit_price := v_price;
  new.product_name := coalesce(v_name, new.product_name);
  new.line_total := new.unit_price * new.quantity;
  return new;
end;
$f$;

-- 4) newsletter: valid email + length (only if the table exists)
do $$
begin
  if to_regclass('public.newsletter_subscribers') is not null
     and not exists (select 1 from pg_constraint where conname = 'newsletter_email_format') then
    alter table public.newsletter_subscribers
      add constraint newsletter_email_format
      check (email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' and length(email) <= 254);
  end if;
end $$;

-- =====================================================================
-- 13) الدفع بالتحويل (محفظة إلكترونية / إنستا باي) — 30 نوفمبر 2026
--     - طريقتا تحويل جديدتان في orders.payment_method.
--     - مرجع التحويل (رقم محفظة المرسل / عنوان إنستا باي) ومسار صورة
--       الإيصال على الطلب.
--     - إعدادات التحويل في store_settings (رقم المحفظة، عنوان إنستا
--       باي، مفتاح تشغيل) — خيار التحويل لا يظهر للعميل إلا بعد أن
--       يفعّله الأدمن ويملأ بياناته.
--     - create_order يقبل الطريقة الجديدة ويتحقق منها ومن تفعيلها
--       من جهة القاعدة، والدفع يبقى payment_status='pending' حتى
--       يؤكد الأدمن استلام التحويل يدويًا (لا تأكيد تلقائي أبدًا).
--     - bucket خاص payment-receipts لصور الإيصالات: رفع للجميع،
--       قراءة للأدمن فقط، ولا رابط عام.
-- =====================================================================

-- 1) السماح بطريقتا التحويل (اسم القيد الأصلي auto-generated، نجده ديناميكيًا)
do $$
declare
  v_constraint text;
begin
  select con.conname into v_constraint
  from pg_constraint con
  join pg_class rel on rel.oid = con.conrelid
  join pg_namespace nsp on nsp.oid = rel.relnamespace
  join pg_attribute att on att.attrelid = con.conrelid and att.attnum = any(con.conkey)
  where nsp.nspname = 'public'
    and rel.relname = 'orders'
    and con.contype = 'c'
    and att.attname = 'payment_method'
  limit 1;

  if v_constraint is not null then
    execute format('alter table public.orders drop constraint %I', v_constraint);
  end if;
end $$;

alter table public.orders drop constraint if exists orders_payment_method_check;
alter table public.orders
  add constraint orders_payment_method_check
  check (payment_method in ('cod', 'online', 'transfer_wallet', 'transfer_instapay'));

-- 2) مرجع التحويل وصورة الإيصال على الطلب
alter table public.orders add column if not exists transfer_reference text;
alter table public.orders add column if not exists transfer_receipt_path text;

comment on column public.orders.transfer_reference is
  'بيانات مرسل التحويل كما أدخلها العميل: رقم المحفظة (transfer_wallet) أو عنوان إنستا باي (transfer_instapay). يطابقه الأدمن مع إشعار التحويل بالمبلغ والوقت.';
comment on column public.orders.transfer_receipt_path is
  'مسار صورة إيصال التحويل داخل bucket الخاص payment-receipts (ليس رابطًا عامًا).';

-- 3) إعدادات التحويل في store_settings
alter table public.store_settings add column if not exists transfer_wallet_name text;
alter table public.store_settings add column if not exists transfer_wallet_number text;
alter table public.store_settings add column if not exists instapay_handle text;
alter table public.store_settings add column if not exists transfer_enabled boolean not null default false;

comment on column public.store_settings.transfer_enabled is
  'مفتاح تشغيل خيار "الدفع بالتحويل" في صفحة إتمام الطلب — يظهر الخيار للعملاء فقط عندما يكون مفعّلًا ومعه رقم/عنوان التحويل.';

-- 4) create_order يقبل التحويل مع تحقق صارم من جهة القاعدة
create or replace function public.create_order(payload jsonb)
 returns table(id uuid, order_number text)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_order_id     uuid;
  v_order_number text;
  v_item         jsonb;
  v_variant_id   uuid;
  v_product_id   uuid;
  v_stock        integer;
  v_product_name text;
  v_quantity     integer;
  v_count        integer;
  v_payment      text;
  v_reference    text;
  v_receipt      text;
  v_settings     public.store_settings%rowtype;
begin
  if coalesce(trim(payload->>'customer_name'), '') = '' then
    raise exception 'اسم العميل مطلوب';
  end if;
  if coalesce(trim(payload->>'phone'), '') = '' then
    raise exception 'رقم الهاتف مطلوب';
  end if;
  if coalesce(trim(payload->>'address'), '') = '' then
    raise exception 'العنوان مطلوب';
  end if;
  if length(payload->>'customer_name') > 100
     or length(payload->>'address') > 500
     or length(coalesce(payload->>'notes', '')) > 1000
     or length(coalesce(payload->>'email', '')) > 254
     or length(coalesce(payload->>'city', '')) > 100 then
    raise exception 'بيانات الطلب طويلة جدًا';
  end if;
  if length(regexp_replace(payload->>'phone', '[^0-9]', '', 'g')) not between 8 and 15 then
    raise exception 'رقم الهاتف غير صحيح';
  end if;

  -- طريقة الدفع: كاش افتراضيًا، والتحويل فقط لو مفعّل من الإعدادات
  v_payment := coalesce(nullif(trim(payload->>'payment_method'), ''), 'cod');
  if v_payment not in ('cod', 'transfer_wallet', 'transfer_instapay') then
    raise exception 'طريقة الدفع غير مدعومة';
  end if;

  if v_payment <> 'cod' then
    select s.* into v_settings from public.store_settings s where s.id = 1;
    if not coalesce(v_settings.transfer_enabled, false) then
      raise exception 'الدفع بالتحويل غير متاح حاليًا';
    end if;

    v_reference := nullif(trim(coalesce(payload->>'transfer_reference', '')), '');
    if v_reference is null or length(v_reference) > 100 then
      raise exception 'بيانات التحويل مطلوبة';
    end if;

    if v_payment = 'transfer_wallet' then
      if coalesce(trim(coalesce(v_settings.transfer_wallet_number, '')), '') = '' then
        raise exception 'التحويل بالمحفظة غير متاح حاليًا';
      end if;
      if length(regexp_replace(v_reference, '[^0-9]', '', 'g')) not between 8 and 15 then
        raise exception 'رقم المحفظة المُدخل غير صحيح';
      end if;
    elsif v_payment = 'transfer_instapay' then
      if coalesce(trim(coalesce(v_settings.instapay_handle, '')), '') = '' then
        raise exception 'التحويل بإنستا باي غير متاح حاليًا';
      end if;
      if v_reference !~ '^[^@[:space:]]+@[^@[:space:]]+$' then
        raise exception 'عنوان إنستا باي المُدخل غير صحيح';
      end if;
    end if;

    v_receipt := nullif(trim(coalesce(payload->>'transfer_receipt_path', '')), '');
    if v_receipt is not null and (length(v_receipt) > 300 or v_receipt like '%..%') then
      raise exception 'بيانات الإيصال غير صحيحة';
    end if;
  end if;

  v_count := jsonb_array_length(coalesce(payload->'items', '[]'::jsonb));
  if v_count = 0 then
    raise exception 'لا يمكن إنشاء طلب بدون منتجات';
  end if;
  if v_count > 20 then
    raise exception 'عدد المنتجات في الطلب كبير جدًا';
  end if;

  insert into public.orders (
    user_id, customer_name, phone, email, address, city, notes,
    payment_method, transfer_reference, transfer_receipt_path,
    subtotal, shipping_fee, discount_amount, total
  ) values (
    auth.uid(),
    trim(payload->>'customer_name'),
    trim(payload->>'phone'),
    nullif(trim(payload->>'email'), ''),
    trim(payload->>'address'),
    payload->>'city',
    payload->>'notes',
    v_payment,
    v_reference,
    v_receipt,
    0, 0, 0, 0 -- تُصحَّح تلقائيًا بواسطة trigger recalc_order_totals بعد إدراج السطور
  )
  returning public.orders.id, public.orders.order_number into v_order_id, v_order_number;

  for v_item in select * from jsonb_array_elements(payload->'items')
  loop
    v_product_id := nullif(v_item->>'product_id', '')::uuid;
    v_variant_id := nullif(v_item->>'variant_id', '')::uuid;
    v_quantity   := coalesce((v_item->>'quantity')::integer, 1);

    if v_product_id is null
       or not exists (select 1 from public.products p where p.id = v_product_id and p.is_active) then
      raise exception 'منتج غير متاح';
    end if;

    if v_quantity < 1 or v_quantity > 10 then
      raise exception 'الكمية غير صحيحة';
    end if;

    if v_variant_id is not null then
      select pv.stock into v_stock
      from public.product_variants pv
      where pv.id = v_variant_id and pv.product_id = v_product_id
      for update;

      if v_stock is null then
        raise exception 'المتغيّر المطلوب غير موجود';
      end if;

      if v_stock < v_quantity then
        select name into v_product_name from public.products where id = v_product_id;
        raise exception 'الكمية المطلوبة من "%" غير متوفرة، المتوفر حاليًا: % فقط',
          coalesce(v_product_name, 'المنتج'), v_stock;
      end if;
    end if;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name, size, color_name, unit_price, quantity, line_total
    ) values (
      v_order_id, v_product_id, v_variant_id,
      coalesce(v_item->>'product_name', ''),
      v_item->>'size', v_item->>'color_name',
      0, v_quantity, 0
    );
  end loop;

  return query select v_order_id, v_order_number;
end;
$function$;

-- 5) bucket خاص لصور إيصالات التحويل (قراءة للأدمن فقط)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-receipts',
  'payment-receipts',
  false,
  5242880, -- 5MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "payment_receipts_insert" on storage.objects;
create policy "payment_receipts_insert" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'payment-receipts');

drop policy if exists "payment_receipts_admin_read" on storage.objects;
create policy "payment_receipts_admin_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'payment-receipts' and public.is_admin());

-- =====================================================================
-- 14) المدينة بعد المحافظة + تتبّع الطلب — 9 ديسمبر 2026
--     (مطبَّق على قاعدة البيانات الحية)
-- =====================================================================

-- =====================================================================
-- 14) المدينة بعد المحافظة + تتبّع الطلب — 9 ديسمبر 2026
-- =====================================================================

-- 1) المحافظة كعمود منفصل عن المدينة، وبيانات شركة الشحن/رقم التتبّع
alter table public.orders add column if not exists governorate text;
alter table public.orders add column if not exists courier_name text;
alter table public.orders add column if not exists tracking_number text;

comment on column public.orders.city is
  'المدينة/المركز اللي اختاره العميل بعد المحافظة (قبل 9 ديسمبر 2026 كان بيخزّن المحافظة)';
comment on column public.orders.governorate is
  'المحافظة — عمود منفصل عن المدينة من 9 ديسمبر 2026';
comment on column public.orders.tracking_number is
  'رقم بوليصة الشحن عند شركة التوصيل — يظهر للعميل في صفحة تتبّع الطلب';

-- الطلبات القديمة: city كانت بتخزّن المحافظة، فننسخها للمحافظة
update public.orders
   set governorate = city
 where governorate is null
   and city is not null;

-- 2) سجل حالات الطلب — كل تغيير حالة بيتسجّل بوقته لعرضه للعميل
create table if not exists public.order_status_history (
  id         uuid primary key default gen_random_uuid(),
  order_id   uuid not null references public.orders(id) on delete cascade,
  status     text not null check (status in ('pending', 'confirmed', 'preparing', 'shipped', 'delivered', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists order_status_history_order_idx
  on public.order_status_history (order_id, created_at);

alter table public.order_status_history enable row level security;

-- القراءة: الأدمن، أو صاحب الطلب المسجَّل. مفيش كتابة من العميل —
-- السجل بيتكتب من trigger على orders بس.
drop policy if exists order_status_history_select on public.order_status_history;
create policy order_status_history_select on public.order_status_history
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.orders o
      where o.id = order_status_history.order_id
        and o.user_id = auth.uid()
    )
  );

create or replace function public.log_order_status()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, status, created_at)
    values (new.id, new.status, coalesce(new.created_at, now()));
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.order_status_history (order_id, status)
    values (new.id, new.status);
  end if;
  return null;
end;
$function$;

drop trigger if exists orders_log_status_insert on public.orders;
create trigger orders_log_status_insert
  after insert on public.orders
  for each row execute function public.log_order_status();

drop trigger if exists orders_log_status_update on public.orders;
create trigger orders_log_status_update
  after update on public.orders
  for each row execute function public.log_order_status();

-- تعبئة السجل للطلبات الموجودة قبل الإضافة
insert into public.order_status_history (order_id, status, created_at)
select o.id, 'pending', o.created_at
from public.orders o
where not exists (
  select 1 from public.order_status_history h where h.order_id = o.id
);

insert into public.order_status_history (order_id, status, created_at)
select o.id, o.status, o.updated_at
from public.orders o
where o.status <> 'pending'
  and not exists (
    select 1 from public.order_status_history h
    where h.order_id = o.id and h.status = o.status
  );

-- 3) create_order: يستقبل المدينة والمحافظة منفصلين
create or replace function public.create_order(payload jsonb)
 returns table(id uuid, order_number text)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_order_id     uuid;
  v_order_number text;
  v_item         jsonb;
  v_variant_id   uuid;
  v_product_id   uuid;
  v_stock        integer;
  v_product_name text;
  v_quantity     integer;
  v_count        integer;
  v_payment      text;
  v_reference    text;
  v_receipt      text;
  v_settings     public.store_settings%rowtype;
begin
  if coalesce(trim(payload->>'customer_name'), '') = '' then
    raise exception 'اسم العميل مطلوب';
  end if;
  if coalesce(trim(payload->>'phone'), '') = '' then
    raise exception 'رقم الهاتف مطلوب';
  end if;
  if coalesce(trim(payload->>'address'), '') = '' then
    raise exception 'العنوان مطلوب';
  end if;
  if coalesce(trim(payload->>'city'), '') = '' then
    raise exception 'المدينة مطلوبة';
  end if;
  if length(payload->>'customer_name') > 100
     or length(payload->>'address') > 500
     or length(coalesce(payload->>'notes', '')) > 1000
     or length(coalesce(payload->>'email', '')) > 254
     or length(coalesce(payload->>'city', '')) > 100
     or length(coalesce(payload->>'governorate', '')) > 100 then
    raise exception 'بيانات الطلب طويلة جدًا';
  end if;
  if length(regexp_replace(payload->>'phone', '[^0-9]', '', 'g')) not between 8 and 15 then
    raise exception 'رقم الهاتف غير صحيح';
  end if;

  -- طريقة الدفع: كاش افتراضيًا، والتحويل فقط لو مفعّل من الإعدادات
  v_payment := coalesce(nullif(trim(payload->>'payment_method'), ''), 'cod');
  if v_payment not in ('cod', 'transfer_wallet', 'transfer_instapay') then
    raise exception 'طريقة الدفع غير مدعومة';
  end if;

  if v_payment <> 'cod' then
    select s.* into v_settings from public.store_settings s where s.id = 1;
    if not coalesce(v_settings.transfer_enabled, false) then
      raise exception 'الدفع بالتحويل غير متاح حاليًا';
    end if;

    v_reference := nullif(trim(coalesce(payload->>'transfer_reference', '')), '');
    if v_reference is null or length(v_reference) > 100 then
      raise exception 'بيانات التحويل مطلوبة';
    end if;

    if v_payment = 'transfer_wallet' then
      if coalesce(trim(coalesce(v_settings.transfer_wallet_number, '')), '') = '' then
        raise exception 'التحويل بالمحفظة غير متاح حاليًا';
      end if;
      if length(regexp_replace(v_reference, '[^0-9]', '', 'g')) not between 8 and 15 then
        raise exception 'رقم المحفظة المُدخل غير صحيح';
      end if;
    elsif v_payment = 'transfer_instapay' then
      if coalesce(trim(coalesce(v_settings.instapay_handle, '')), '') = '' then
        raise exception 'التحويل بإنستا باي غير متاح حاليًا';
      end if;
      if v_reference !~ '^[^@[:space:]]+@[^@[:space:]]+$' then
        raise exception 'عنوان إنستا باي المُدخل غير صحيح';
      end if;
    end if;

    v_receipt := nullif(trim(coalesce(payload->>'transfer_receipt_path', '')), '');
    if v_receipt is not null and (length(v_receipt) > 300 or v_receipt like '%..%') then
      raise exception 'بيانات الإيصال غير صحيحة';
    end if;
  end if;

  v_count := jsonb_array_length(coalesce(payload->'items', '[]'::jsonb));
  if v_count = 0 then
    raise exception 'لا يمكن إنشاء طلب بدون منتجات';
  end if;
  if v_count > 20 then
    raise exception 'عدد المنتجات في الطلب كبير جدًا';
  end if;

  insert into public.orders (
    user_id, customer_name, phone, email, address, city, governorate, notes,
    payment_method, transfer_reference, transfer_receipt_path,
    subtotal, shipping_fee, discount_amount, total
  ) values (
    auth.uid(),
    trim(payload->>'customer_name'),
    trim(payload->>'phone'),
    nullif(trim(payload->>'email'), ''),
    trim(payload->>'address'),
    trim(payload->>'city'),
    nullif(trim(coalesce(payload->>'governorate', '')), ''),
    payload->>'notes',
    v_payment,
    v_reference,
    v_receipt,
    0, 0, 0, 0 -- تُصحَّح تلقائيًا بواسطة trigger recalc_order_totals بعد إدراج السطور
  )
  returning public.orders.id, public.orders.order_number into v_order_id, v_order_number;

  for v_item in select * from jsonb_array_elements(payload->'items')
  loop
    v_product_id := nullif(v_item->>'product_id', '')::uuid;
    v_variant_id := nullif(v_item->>'variant_id', '')::uuid;
    v_quantity   := coalesce((v_item->>'quantity')::integer, 1);

    if v_product_id is null
       or not exists (select 1 from public.products p where p.id = v_product_id and p.is_active) then
      raise exception 'منتج غير متاح';
    end if;

    if v_quantity < 1 or v_quantity > 10 then
      raise exception 'الكمية غير صحيحة';
    end if;

    if v_variant_id is not null then
      select pv.stock into v_stock
      from public.product_variants pv
      where pv.id = v_variant_id and pv.product_id = v_product_id
      for update;

      if v_stock is null then
        raise exception 'المتغيّر المطلوب غير موجود';
      end if;

      if v_stock < v_quantity then
        select name into v_product_name from public.products where id = v_product_id;
        raise exception 'الكمية المطلوبة من "%" غير متوفرة، المتوفر حاليًا: % فقط',
          coalesce(v_product_name, 'المنتج'), v_stock;
      end if;
    end if;

    insert into public.order_items (
      order_id, product_id, variant_id, product_name, size, color_name, unit_price, quantity, line_total
    ) values (
      v_order_id, v_product_id, v_variant_id,
      coalesce(v_item->>'product_name', ''),
      v_item->>'size', v_item->>'color_name',
      0, v_quantity, 0
    );
  end loop;

  -- كوبون الخصم (اختياري): القاعدة هي اللي بتتحقق منه وبتخصم، مش الموقع
  if coalesce(trim(payload->>'coupon_code'), '') <> '' then
    perform public.apply_order_coupon(v_order_id, payload->>'coupon_code');
  end if;

  return query select v_order_id, v_order_number;
end;
$function$;

-- 4) track_order — تتبّع الزائر لطلبه برقم الطلب + رقم الهاتف
-- (العميل الزائر مالوش حساب، وسياسة RLS بتمنعه يقرأ orders مباشرة،
-- فالدالة دي هي الطريق الوحيد: لازم يعرف الرقم والتليفون مع بعض).
create or replace function public.track_order(p_order_number text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_order  public.orders%rowtype;
  v_digits text;
begin
  v_digits := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');

  if coalesce(trim(p_order_number), '') = '' or length(v_digits) < 8 then
    return null;
  end if;

  select * into v_order
  from public.orders o
  where upper(trim(o.order_number)) = upper(trim(p_order_number))
    and regexp_replace(o.phone, '[^0-9]', '', 'g') = v_digits
  limit 1;

  if v_order.id is null then
    return null;
  end if;

  return jsonb_build_object(
    'order', jsonb_build_object(
      'order_number',    v_order.order_number,
      'status',          v_order.status,
      'payment_method',  v_order.payment_method,
      'payment_status',  v_order.payment_status,
      'customer_name',   v_order.customer_name,
      'address',         v_order.address,
      'city',            v_order.city,
      'governorate',     v_order.governorate,
      'subtotal',        v_order.subtotal,
      'discount_amount', v_order.discount_amount,
      'shipping_fee',    v_order.shipping_fee,
      'total',           v_order.total,
      'coupon_code',     v_order.coupon_code,
      'courier_name',    v_order.courier_name,
      'tracking_number', v_order.tracking_number,
      'created_at',      v_order.created_at,
      'updated_at',      v_order.updated_at
    ),
    'items', coalesce((
      select jsonb_agg(
               jsonb_build_object(
                 'product_name', i.product_name,
                 'size',         i.size,
                 'color_name',   i.color_name,
                 'quantity',     i.quantity,
                 'unit_price',   i.unit_price,
                 'line_total',   i.line_total
               ) order by i.id
             )
      from public.order_items i
      where i.order_id = v_order.id
    ), '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(
               jsonb_build_object('status', h.status, 'created_at', h.created_at)
               order by h.created_at, h.id
             )
      from public.order_status_history h
      where h.order_id = v_order.id
    ), '[]'::jsonb)
  );
end;
$function$;

revoke all on function public.track_order(text, text) from public;
grant execute on function public.track_order(text, text) to anon, authenticated;

-- =====================================================================
-- 15) إرجاع المخزون عند إلغاء الطلب — 9 ديسمبر 2026
--     (مطبَّق على قاعدة البيانات الحية)
-- =====================================================================

-- =====================================================================
-- 15) إرجاع المخزون عند إلغاء الطلب — 9 ديسمبر 2026
-- =====================================================================
-- المشكلة: إنشاء الطلب بينقّص مخزون المقاس (trigger على order_items)،
-- لكن إلغاء الطلب — سواء من العميل أو من لوحة التحكم (رفض الطلب أو
-- "التحويل ماوصلش") — مكانش بيرجّع الكمية، فالمخزون بيفضل ناقص للأبد.
--
-- الحل: الإرجاع بقى في قاعدة البيانات نفسها، على تغيّر حالة الطلب،
-- فأي مسار إلغاء (حالي أو مستقبلي) بيمشي عليه. والحماية من الإرجاع
-- المكرر في شرط الـ trigger نفسه (WHEN)، مش في كود الواجهة:
--   * إرجاع لما الحالة تتحول لـ cancelled وهي مش cancelled أصلًا.
--   * خصم تاني لو الطلب رجع من cancelled لحالة تانية (عشان الحساب
--     يفضل مظبوط لو الأدمن غيّر رأيه).
--   * حذف الطلب بيرجّع الكمية بس لو كانت لسه محجوزة (pending /
--     confirmed / preparing)، ومش بيرجّعها لو الطلب ملغي (اترجعت
--     خلاص) ولا لو اتشحن/اتسلّم (البضاعة خرجت فعلًا).
-- =====================================================================

-- 1) إرجاع كميات الطلب للمخزون
create or replace function public.restore_order_stock(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  update public.product_variants pv
  set stock = pv.stock + t.q
  from (
    select i.variant_id, sum(i.quantity) as q
    from public.order_items i
    where i.order_id = p_order_id
      and i.variant_id is not null
    group by i.variant_id
  ) t
  where pv.id = t.variant_id;
end;
$function$;

-- 2) خصم كميات الطلب تاني (لما طلب ملغي يرجع لحالة نشطة)
create or replace function public.deduct_order_stock(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  update public.product_variants pv
  set stock = greatest(pv.stock - t.q, 0)
  from (
    select i.variant_id, sum(i.quantity) as q
    from public.order_items i
    where i.order_id = p_order_id
      and i.variant_id is not null
    group by i.variant_id
  ) t
  where pv.id = t.variant_id;
end;
$function$;

-- 3) دالة الـ trigger (دوال الـ trigger مبتاخدش باراميترز — بتقرا NEW/OLD)
create or replace function public.trg_sync_order_stock()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if tg_op = 'DELETE' then
    perform public.restore_order_stock(old.id);
    -- BEFORE DELETE: لازم return old، وإلا الحذف نفسه بيتلغى بصمت
    return old;
  elsif new.status = 'cancelled' and old.status is distinct from 'cancelled' then
    perform public.restore_order_stock(new.id);
  elsif old.status = 'cancelled' and new.status is distinct from 'cancelled' then
    perform public.deduct_order_stock(new.id);
  end if;
  return new;
end;
$function$;

-- 4) الـ triggers — الشرط نفسه هو ضمانة "مرة واحدة بس"
drop trigger if exists trg_restore_stock_on_cancel on public.orders;
create trigger trg_restore_stock_on_cancel
  after update on public.orders
  for each row
  when (new.status = 'cancelled' and old.status is distinct from 'cancelled')
  execute function public.trg_sync_order_stock();

drop trigger if exists trg_deduct_stock_on_reactivate on public.orders;
create trigger trg_deduct_stock_on_reactivate
  after update on public.orders
  for each row
  when (old.status = 'cancelled' and new.status is distinct from 'cancelled')
  execute function public.trg_sync_order_stock();

drop trigger if exists trg_restore_stock_on_delete on public.orders;
create trigger trg_restore_stock_on_delete
  before delete on public.orders
  for each row
  when (old.status in ('pending', 'confirmed', 'preparing'))
  execute function public.trg_sync_order_stock();

comment on function public.restore_order_stock(uuid) is
  'بترجّع كميات الطلب للمخزون. بتتنادى من trigger على orders بس — متتناداش مرتين لنفس الطلب.';
comment on function public.deduct_order_stock(uuid) is
  'بتخصم كميات الطلب من المخزون تاني لما طلب ملغي يرجع لحالة نشطة.';

-- =====================================================================
-- 16) حذف الطلب نهائيًا من لوحة التحكم — 9 ديسمبر 2026
--     (مطبَّق على قاعدة البيانات الحية)
-- =====================================================================

-- =====================================================================
-- 16) حذف الطلب نهائيًا من لوحة التحكم — 9 ديسمبر 2026
-- =====================================================================
-- الحذف بيتم من كارت الطلب في لوحة التحكم (بعد تأكيد واضح). عشان مفيش
-- حاجة تفضل "نص حذف":
--   * سطور الطلب وسجل الحالات بيتمسحوا تلقائيًا (on delete cascade).
--   * المخزون بيرجع — trigger trg_restore_stock_on_delete (قسم 15)، وبس
--     للطلبات اللي الكمية لسه محجوزة (pending/confirmed/preparing).
--     الطلب الملغي اترجّع مخزونه وقت الإلغاء، فالحذف مش بيرجّعه تاني.
--   * استخدام الكوبون بيتفك: coupon_usage بيتمسح بالـ cascade، وهنا
--     بننقّص coupons.times_used بعدد مرات الاستخدام الفعلية للطلب.
-- =====================================================================

-- 1) الأدمن بس هو اللي يقدر يحذف طلب
drop policy if exists orders_delete_admin on public.orders;
create policy orders_delete_admin on public.orders
  for delete to authenticated
  using (public.is_admin());

-- 2) تفكيك الكوبون قبل الحذف (قبل ما الـ cascade يمسح صفوف الاستخدام)
create or replace function public.release_order_coupon(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  update public.coupons c
  set times_used = greatest(c.times_used - t.n, 0)
  from (
    select cu.coupon_id, count(*) as n
    from public.coupon_usage cu
    where cu.order_id = p_order_id
    group by cu.coupon_id
  ) t
  where c.id = t.coupon_id;
end;
$function$;

create or replace function public.trg_release_coupon_on_order_delete()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  perform public.release_order_coupon(old.id);
  -- BEFORE DELETE: return old، مش null — الـ null بيلغي الحذف (اتظبط بعد اختبار على الإنتاج)
  return old;
end;
$function$;

drop trigger if exists trg_release_coupon_on_delete on public.orders;
create trigger trg_release_coupon_on_delete
  before delete on public.orders
  for each row
  execute function public.trg_release_coupon_on_order_delete();

comment on function public.release_order_coupon(uuid) is
  'بتفكّ استخدام الكوبون لطلب بيتمسح: بتنقّص coupons.times_used بعدد مرات الاستخدام الفعلية.';

-- =====================================================================
-- 17) فك الكوبون عند الإلغاء — 9 ديسمبر 2026
--     (مطبَّق على قاعدة البيانات الحية)
-- =====================================================================

-- 17) فك استخدام الكوبون عند الإلغاء، وإعادة استخدامه لو الطلب رجع شغّال
create or replace function public.release_order_coupon_on_cancel(p_order_id uuid)
returns void language plpgsql security definer set search_path to 'public'
as $function$
begin
  with gone as (
    delete from public.coupon_usage cu where cu.order_id = p_order_id
    returning cu.coupon_id
  )
  update public.coupons c
  set times_used = greatest(c.times_used - t.n, 0)
  from (select coupon_id, count(*) as n from gone group by coupon_id) t
  where c.id = t.coupon_id;
end;
$function$;

create or replace function public.reconsume_order_coupon(p_order_id uuid)
returns void language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_coupon_id uuid;
  v_user_id uuid;
begin
  select c.id, o.user_id into v_coupon_id, v_user_id
  from public.orders o join public.coupons c on c.code = o.coupon_code
  where o.id = p_order_id;
  if v_coupon_id is null then return; end if;
  insert into public.coupon_usage (coupon_id, order_id, user_id)
  values (v_coupon_id, p_order_id, v_user_id);
  update public.coupons set times_used = times_used + 1 where id = v_coupon_id;
end;
$function$;

create or replace function public.trg_release_coupon_on_order_cancel()
returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  perform public.release_order_coupon_on_cancel(old.id);
  return new;
end;
$function$;

create or replace function public.trg_reconsume_coupon_on_order_reactivate()
returns trigger language plpgsql security definer set search_path to 'public'
as $function$
begin
  perform public.reconsume_order_coupon(new.id);
  return new;
end;
$function$;

drop trigger if exists trg_release_coupon_on_cancel on public.orders;
create trigger trg_release_coupon_on_cancel
  after update on public.orders for each row
  when (new.status = 'cancelled' and old.status is distinct from 'cancelled')
  execute function public.trg_release_coupon_on_order_cancel();

drop trigger if exists trg_reconsume_coupon_on_reactivate on public.orders;
create trigger trg_reconsume_coupon_on_reactivate
  after update on public.orders for each row
  when (old.status = 'cancelled' and new.status is distinct from 'cancelled')
  execute function public.trg_reconsume_coupon_on_order_reactivate();

select tgname from pg_trigger where tgrelid='public.orders'::regclass and not tgisinternal order by tgname;
