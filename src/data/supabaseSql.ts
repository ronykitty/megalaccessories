export const SUPABASE_COMPLETE_SQL = `-- ============================================================================
-- Megal Accessories — Auto Battery Casings & Industrial Plastics ERP (Supabase)
-- Includes: Products, Orders, Staff & Payroll, Baki Khata, Raw Materials, Van Drivers, Loans & RLS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Products Catalog
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  name_bn TEXT DEFAULT '',
  category TEXT NOT NULL,
  sub_category TEXT DEFAULT '',
  brand TEXT NOT NULL DEFAULT 'Megal Accessories',
  grade TEXT NOT NULL DEFAULT 'Acid-Resistant ABS',
  capacity_size TEXT NOT NULL DEFAULT '',
  colors JSONB NOT NULL DEFAULT '[]'::jsonb,
  unit_type TEXT NOT NULL DEFAULT 'Piece',
  pack_conversion_qty INTEGER NOT NULL DEFAULT 1,
  retail_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  wholesale_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  min_wholesale_qty INTEGER NOT NULL DEFAULT 50,
  purchase_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  stock_qty INTEGER NOT NULL DEFAULT 0,
  stock_alert_threshold INTEGER NOT NULL DEFAULT 150,
  image_url TEXT DEFAULT '',
  description TEXT DEFAULT '',
  featured BOOLEAN NOT NULL DEFAULT false,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE VIEW public.public_products AS
SELECT
  id, sku, name, name_bn, category, sub_category, brand, grade,
  capacity_size, colors, unit_type, pack_conversion_qty,
  retail_price, wholesale_price, min_wholesale_qty,
  stock_qty, image_url, description, featured, active, created_at
FROM public.products
WHERE active = true;

-- 2. Customers & Baki Khata
CREATE TABLE IF NOT EXISTS public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  pin_hash TEXT DEFAULT NULL,
  address TEXT DEFAULT '',
  default_zone TEXT NOT NULL DEFAULT 'inside_dhaka',
  total_orders INTEGER NOT NULL DEFAULT 0,
  total_spent NUMERIC(12,2) NOT NULL DEFAULT 0,
  baki_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  last_order_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.baki_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('sale_due', 'payment_received')),
  description TEXT NOT NULL,
  qty INTEGER NOT NULL DEFAULT 1,
  rate NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'Cash',
  note TEXT DEFAULT '',
  txn_date DATE NOT NULL DEFAULT CURRENT_DATE,
  recorded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Orders & Order Items
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT UNIQUE NOT NULL,
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_address TEXT NOT NULL,
  delivery_zone TEXT NOT NULL DEFAULT 'inside_dhaka',
  transport_name TEXT DEFAULT '',
  courier_tracking_no TEXT DEFAULT '',
  platform TEXT NOT NULL DEFAULT 'POS',
  status TEXT NOT NULL DEFAULT 'Pending',
  payment_method TEXT NOT NULL DEFAULT 'Cash',
  payment_status TEXT NOT NULL DEFAULT 'Due',
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  trx_id TEXT DEFAULT '',
  coupon_code TEXT DEFAULT '',
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
  discount_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  delivery_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  net_total NUMERIC(12,2) NOT NULL DEFAULT 0,
  notes TEXT DEFAULT '',
  created_by TEXT NOT NULL DEFAULT 'Storefront',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  size TEXT DEFAULT '',
  color TEXT DEFAULT '',
  unit_type TEXT NOT NULL DEFAULT 'Piece',
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price NUMERIC(12,2) NOT NULL,
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  line_total NUMERIC(12,2) NOT NULL,
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0
);

-- 4. Staff & Payroll (15+ Staff, Daily Tiffin, 2x Overtime, Advances)
CREATE TABLE IF NOT EXISTS public.staff_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  designation TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT DEFAULT '',
  basic_salary NUMERIC(12,2) NOT NULL DEFAULT 0,
  daily_tiffin_rate NUMERIC(10,2) NOT NULL DEFAULT 10,
  photo_url TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  joined_at DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS public.staff_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id UUID NOT NULL REFERENCES public.staff_members(id) ON DELETE CASCADE,
  staff_name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('tiffin', 'overtime', 'extra_ot', 'advance', 'salary_paid')),
  units INTEGER NOT NULL DEFAULT 1,
  amount NUMERIC(12,2) NOT NULL,
  entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
  note TEXT DEFAULT '',
  recorded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Raw Materials, Van Drivers, Bank Loans & Expenses
CREATE TABLE IF NOT EXISTS public.raw_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_name TEXT NOT NULL,
  supplier_name TEXT NOT NULL,
  qty_kg NUMERIC(12,2) NOT NULL,
  rate_per_kg NUMERIC(12,2) NOT NULL,
  total_cost NUMERIC(12,2) NOT NULL,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  due_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'Cash',
  purchase_date DATE NOT NULL DEFAULT CURRENT_DATE,
  note TEXT DEFAULT '',
  recorded_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.van_drivers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT DEFAULT '',
  rate_per_piece NUMERIC(10,2) NOT NULL DEFAULT 2.5,
  photo_url TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.van_delivery_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id UUID NOT NULL REFERENCES public.van_drivers(id) ON DELETE CASCADE,
  driver_name TEXT NOT NULL,
  delivery_date DATE NOT NULL DEFAULT CURRENT_DATE,
  pieces_delivered INTEGER NOT NULL,
  rate_per_piece NUMERIC(10,2) NOT NULL,
  total_wage NUMERIC(12,2) NOT NULL,
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  note TEXT DEFAULT '',
  recorded_by TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.bank_loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bank_name TEXT NOT NULL,
  account_no TEXT DEFAULT '',
  total_loan_amount NUMERIC(12,2) NOT NULL,
  total_paid NUMERIC(12,2) NOT NULL DEFAULT 0,
  monthly_installment NUMERIC(12,2) NOT NULL DEFAULT 0,
  note TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_person TEXT DEFAULT '',
  phone TEXT NOT NULL,
  address TEXT DEFAULT '',
  total_billed NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_paid NUMERIC(12,2) NOT NULL DEFAULT 0,
  balance_due NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  product_name TEXT NOT NULL,
  sku TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('in', 'out', 'damage', 'return', 'sale')),
  qty_delta INTEGER NOT NULL,
  unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
  supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
  invoice_no TEXT DEFAULT '',
  paid_amount NUMERIC(12,2) DEFAULT 0,
  due_amount NUMERIC(12,2) DEFAULT 0,
  note TEXT DEFAULT '',
  performed_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  amount NUMERIC(12,2) NOT NULL,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  note TEXT DEFAULT '',
  recorded_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('percent', 'flat')),
  value NUMERIC(12,2) NOT NULL,
  min_order_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  location TEXT DEFAULT 'Dhaka',
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  verified_purchase BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_role TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  action TEXT NOT NULL,
  detail TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.app_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.baki_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raw_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_drivers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_delivery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bank_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

-- Public Read Policies
CREATE POLICY "Public read active products" ON public.products FOR SELECT USING (active = true);
CREATE POLICY "Public read active coupons" ON public.coupons FOR SELECT USING (active = true);
CREATE POLICY "Public read reviews" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "Public insert reviews" ON public.reviews FOR INSERT WITH CHECK (true);

-- Atomic RPC: Place Order
CREATE OR REPLACE FUNCTION public.place_order_atomic(
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_address TEXT,
  p_delivery_zone TEXT,
  p_payment_method TEXT,
  p_trx_id TEXT,
  p_coupon_code TEXT,
  p_delivery_fee NUMERIC,
  p_discount_total NUMERIC,
  p_platform TEXT,
  p_items JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order_id UUID;
  v_order_code TEXT;
  v_customer_id UUID;
  v_subtotal NUMERIC := 0;
  v_net_total NUMERIC := 0;
  v_item JSONB;
  v_prod RECORD;
  v_qty INTEGER;
  v_unit_price NUMERIC;
  v_line_total NUMERIC;
BEGIN
  v_order_code := 'MGL-' || TO_CHAR(NOW(), 'YYMM') || '-' || LPAD((FLOOR(RANDOM() * 9000 + 1000))::TEXT, 4, '0');

  INSERT INTO public.customers (name, phone, address, default_zone)
  VALUES (p_customer_name, p_customer_phone, p_customer_address, p_delivery_zone)
  ON CONFLICT (phone) DO UPDATE SET name = EXCLUDED.name, address = EXCLUDED.address, last_order_at = NOW()
  RETURNING id INTO v_customer_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO v_prod FROM public.products WHERE id = (v_item->>'productId')::UUID FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;
    v_qty := (v_item->>'qty')::INTEGER;
    IF v_prod.stock_qty < v_qty THEN RAISE EXCEPTION 'Insufficient stock for %', v_prod.name; END IF;
    v_unit_price := COALESCE((v_item->>'unitPrice')::NUMERIC, v_prod.retail_price);
    v_line_total := (v_unit_price * v_qty) - COALESCE((v_item->>'discountAmount')::NUMERIC, 0);
    v_subtotal := v_subtotal + v_line_total;
  END LOOP;

  v_net_total := GREATEST(0, v_subtotal - COALESCE(p_discount_total, 0) + COALESCE(p_delivery_fee, 0));

  INSERT INTO public.orders (
    order_code, customer_id, customer_name, customer_phone, customer_address,
    delivery_zone, platform, status, payment_method, trx_id, coupon_code,
    subtotal, discount_total, delivery_fee, net_total
  ) VALUES (
    v_order_code, v_customer_id, p_customer_name, p_customer_phone, p_customer_address,
    p_delivery_zone, COALESCE(p_platform, 'POS'), 'Pending', p_payment_method, p_trx_id, p_coupon_code,
    v_subtotal, COALESCE(p_discount_total, 0), COALESCE(p_delivery_fee, 0), v_net_total
  ) RETURNING id INTO v_order_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    SELECT * INTO v_prod FROM public.products WHERE id = (v_item->>'productId')::UUID;
    v_qty := (v_item->>'qty')::INTEGER;
    v_unit_price := COALESCE((v_item->>'unitPrice')::NUMERIC, v_prod.retail_price);
    v_line_total := (v_unit_price * v_qty) - COALESCE((v_item->>'discountAmount')::NUMERIC, 0);
    UPDATE public.products SET stock_qty = stock_qty - v_qty WHERE id = v_prod.id;
    INSERT INTO public.order_items (
      order_id, product_id, sku, name, size, color, unit_type,
      qty, unit_price, discount_amount, line_total, unit_cost
    ) VALUES (
      v_order_id, v_prod.id, v_prod.sku, v_prod.name, v_prod.capacity_size,
      COALESCE(v_item->>'color', ''), v_prod.unit_type, v_qty, v_unit_price,
      COALESCE((v_item->>'discountAmount')::NUMERIC, 0), v_line_total, v_prod.purchase_cost
    );
  END LOOP;

  RETURN jsonb_build_object('order_id', v_order_id, 'order_code', v_order_code, 'net_total', v_net_total);
END;
$$;
`;
