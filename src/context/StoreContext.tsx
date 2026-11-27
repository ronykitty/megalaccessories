import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  INITIAL_AUDIT_LOGS,
  INITIAL_BAKI_TXNS,
  INITIAL_BANK_LOANS,
  INITIAL_COUPONS,
  INITIAL_CUSTOMERS,
  INITIAL_EXPENSES,
  INITIAL_MOVEMENTS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_RAW_MATERIALS,
  INITIAL_REVIEWS,
  INITIAL_STAFF,
  INITIAL_STAFF_LEDGER,
  INITIAL_SUPPLIERS,
  INITIAL_VAN_DRIVERS,
  INITIAL_VAN_LOGS,
} from '../data/seedData';
import { getSupabaseClient } from '../lib/supabase';
import type {
  AuditLogEntry,
  BakiTransaction,
  BankLoan,
  Coupon,
  Customer,
  DeliveryZone,
  Expense,
  Order,
  OrderItem,
  OrderPlatform,
  OrderStatus,
  PaymentMethod,
  Product,
  ProductReview,
  RawMaterialPurchase,
  StaffLedgerEntry,
  StaffLedgerType,
  StaffMember,
  StockMovement,
  StoreSettings,
  Supplier,
  UserRole,
  VanDeliveryLog,
  VanDriver,
} from '../types';

export interface CartLine {
  productId: string;
  color: string;
  qty: number;
}

export interface AuthUser {
  email: string;
  role: UserRole;
  name: string;
}

interface PersistedState {
  products: Product[];
  orders: Order[];
  suppliers: Supplier[];
  movements: StockMovement[];
  expenses: Expense[];
  customers: Customer[];
  coupons: Coupon[];
  reviews: ProductReview[];
  auditLogs: AuditLogEntry[];
  staffMembers: StaffMember[];
  staffLedger: StaffLedgerEntry[];
  bakiTransactions: BakiTransaction[];
  rawMaterials: RawMaterialPurchase[];
  vanDrivers: VanDriver[];
  vanLogs: VanDeliveryLog[];
  bankLoans: BankLoan[];
  settings: StoreSettings;
}

const STORAGE_KEY = 'megal_accessories_erp_v3';
const CART_STORAGE_KEY = 'megal_accessories_cart_v3';
const WISHLIST_STORAGE_KEY = 'megal_accessories_wishlist_v3';

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      const mergedSettings: StoreSettings = { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) };
      if (mergedSettings.phone === '01711-004820' || !mergedSettings.phone) {
        mergedSettings.phone = DEFAULT_SETTINGS.phone;
        mergedSettings.whatsapp = DEFAULT_SETTINGS.whatsapp;
        mergedSettings.bkashNumber = DEFAULT_SETTINGS.bkashNumber;
        mergedSettings.nagadNumber = DEFAULT_SETTINGS.nagadNumber;
        mergedSettings.rocketNumber = DEFAULT_SETTINGS.rocketNumber;
      }
      if (
        mergedSettings.chawkAddress.includes('চকবাজার প্লাস্টিক মার্কেট') ||
        mergedSettings.address.includes('কামরাঙ্গীরচর')
      ) {
        mergedSettings.chawkAddress = DEFAULT_SETTINGS.chawkAddress;
        mergedSettings.address = DEFAULT_SETTINGS.address;
      }
      return {
        products: parsed.products ?? INITIAL_PRODUCTS,
        orders: parsed.orders ?? INITIAL_ORDERS,
        suppliers: parsed.suppliers ?? INITIAL_SUPPLIERS,
        movements: parsed.movements ?? INITIAL_MOVEMENTS,
        expenses: parsed.expenses ?? INITIAL_EXPENSES,
        customers: parsed.customers ?? INITIAL_CUSTOMERS,
        coupons: parsed.coupons ?? INITIAL_COUPONS,
        reviews: parsed.reviews ?? INITIAL_REVIEWS,
        auditLogs: parsed.auditLogs ?? INITIAL_AUDIT_LOGS,
        staffMembers: parsed.staffMembers ?? INITIAL_STAFF,
        staffLedger: parsed.staffLedger ?? INITIAL_STAFF_LEDGER,
        bakiTransactions: parsed.bakiTransactions ?? INITIAL_BAKI_TXNS,
        rawMaterials: parsed.rawMaterials ?? INITIAL_RAW_MATERIALS,
        vanDrivers: parsed.vanDrivers ?? INITIAL_VAN_DRIVERS,
        vanLogs: parsed.vanLogs ?? INITIAL_VAN_LOGS,
        bankLoans: parsed.bankLoans ?? INITIAL_BANK_LOANS,
        settings: mergedSettings,
      };
    }
  } catch {
    // ignore corrupted storage
  }
  return {
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    suppliers: INITIAL_SUPPLIERS,
    movements: INITIAL_MOVEMENTS,
    expenses: INITIAL_EXPENSES,
    customers: INITIAL_CUSTOMERS,
    coupons: INITIAL_COUPONS,
    reviews: INITIAL_REVIEWS,
    auditLogs: INITIAL_AUDIT_LOGS,
    staffMembers: INITIAL_STAFF,
    staffLedger: INITIAL_STAFF_LEDGER,
    bakiTransactions: INITIAL_BAKI_TXNS,
    rawMaterials: INITIAL_RAW_MATERIALS,
    vanDrivers: INITIAL_VAN_DRIVERS,
    vanLogs: INITIAL_VAN_LOGS,
    bankLoans: INITIAL_BANK_LOANS,
    settings: DEFAULT_SETTINGS,
  };
}

export interface PlaceOrderInput {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  deliveryZone: DeliveryZone;
  transportName?: string;
  platform: OrderPlatform;
  paymentMethod: PaymentMethod;
  paymentStatus?: 'Paid' | 'Partial' | 'Due';
  paidAmount?: number;
  trxId?: string;
  couponCode?: string;
  deliveryFee: number;
  discountTotal: number;
  notes?: string;
  items: OrderItem[];
  createdBy: string;
}

interface StoreContextValue extends PersistedState {
  cart: CartLine[];
  wishlist: string[];
  addToCart: (productId: string, color: string, qty?: number) => void;
  updateCartQty: (productId: string, color: string, qty: number) => void;
  removeFromCart: (productId: string, color: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;

  authToken: string | null;
  authUser: AuthUser | null;
  setSession: (token: string | null, user: AuthUser | null) => void;
  logout: () => void;

  placeOrder: (input: PlaceOrderInput) => Promise<{ ok: boolean; order?: Order; error?: string }>;
  updateOrderStatus: (orderId: string, status: OrderStatus, trackingNo?: string) => void;
  updateOrderPayment: (orderId: string, paidAmount: number, paymentStatus: 'Paid' | 'Partial' | 'Due') => void;
  addProduct: (product: Omit<Product, 'id' | 'createdAt'>) => Product;
  updateProduct: (id: string, patch: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  recordStockMovement: (input: {
    productId: string;
    type: 'in' | 'out' | 'damage' | 'return';
    qty: number;
    unitCost: number;
    supplierId?: string;
    invoiceNo?: string;
    paidAmount?: number;
    note: string;
  }) => { ok: boolean; error?: string };

  // Staff & Payroll
  addStaffMember: (staff: Omit<StaffMember, 'id'>) => void;
  updateStaffMember: (id: string, patch: Partial<StaffMember>) => void;
  recordStaffLedgerEntry: (input: {
    staffId: string;
    type: StaffLedgerType;
    units: number;
    amount: number;
    date: string;
    note: string;
  }) => void;
  generateDailyTiffinForAll: (date: string) => number;

  // Baki Khata
  addBakiEntry: (input: {
    customerName: string;
    customerPhone: string;
    customerAddress?: string;
    description: string;
    qty: number;
    rate: number;
    paidAmount: number;
    paymentMethod: PaymentMethod;
    note: string;
    date: string;
  }) => void;
  recordBakiPayment: (input: {
    customerId: string;
    amount: number;
    paymentMethod: PaymentMethod;
    note: string;
    date: string;
  }) => void;

  // Raw Material, Van Drivers & Loans
  addRawMaterialPurchase: (input: Omit<RawMaterialPurchase, 'id' | 'recordedBy'>) => void;
  addVanDriver: (driver: Omit<VanDriver, 'id'>) => void;
  recordVanDelivery: (input: Omit<VanDeliveryLog, 'id' | 'recordedBy'>) => void;
  addBankLoan: (loan: Omit<BankLoan, 'id'>) => void;
  recordLoanPayment: (loanId: string, amount: number, date: string, note: string) => void;

  addSupplier: (supplier: Omit<Supplier, 'id'>) => void;
  recordSupplierPayment: (supplierId: string, amount: number, note?: string) => void;
  addExpense: (expense: Omit<Expense, 'id' | 'recordedBy'>) => void;
  addCoupon: (coupon: Omit<Coupon, 'id'>) => void;
  toggleCoupon: (id: string) => void;
  addReview: (review: Omit<ProductReview, 'id' | 'createdAt'>) => void;
  customerSignInOrRegister: (phone: string, name?: string, address?: string, pin?: string) => Customer | null;
  updateSettings: (patch: Partial<StoreSettings>) => void;
  importFullBackup: (json: PersistedState) => boolean;
  clearSampleDemoData: () => void;
  resetAllData: () => void;
  supabaseStatus: 'checking' | 'connected' | 'tables_missing' | 'not_configured';
  pushCatalogToSupabase: () => Promise<{ ok: boolean; message: string }>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedState>(loadInitialState);
  const [cart, setCart] = useState<CartLine[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartLine[]) : [];
    } catch {
      return [];
    }
  });
  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [supabaseStatus, setSupabaseStatus] = useState<
    'checking' | 'connected' | 'tables_missing' | 'not_configured'
  >('checking');

  useEffect(() => {
    const client = getSupabaseClient(state.settings.supabaseUrl, state.settings.supabaseAnonKey);
    if (!client) {
      setSupabaseStatus('not_configured');
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const { error } = await client.from('products').select('id').limit(1);
        if (cancelled) return;
        if (!error) {
          setSupabaseStatus('connected');
        } else if (error.code === 'PGRST205' || error.message.includes('schema cache')) {
          setSupabaseStatus('tables_missing');
        } else {
          setSupabaseStatus('connected');
        }
      } catch {
        if (!cancelled) setSupabaseStatus('not_configured');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [state.settings.supabaseUrl, state.settings.supabaseAnonKey]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);

  const setSession = useCallback((token: string | null, user: AuthUser | null) => {
    setAuthToken(token);
    setAuthUser(user);
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setAuthUser(null);
  }, []);

  const appendAudit = (
    logs: AuditLogEntry[],
    action: string,
    detail: string,
    actorRole: UserRole | 'Customer' = authUser?.role ?? 'Customer',
    actorName: string = authUser?.name ?? 'Public Customer'
  ): AuditLogEntry[] => {
    const entry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorRole,
      actorName,
      action,
      detail,
      createdAt: new Date().toISOString(),
    };
    return [entry, ...logs].slice(0, 300);
  };

  const addToCart = useCallback((productId: string, color: string, qty = 1) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.productId === productId && c.color === color);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + qty };
        return next;
      }
      return [...prev, { productId, color, qty }];
    });
  }, []);

  const updateCartQty = useCallback((productId: string, color: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) {
        return prev.filter((c) => !(c.productId === productId && c.color === color));
      }
      return prev.map((c) => (c.productId === productId && c.color === color ? { ...c, qty } : c));
    });
  }, []);

  const removeFromCart = useCallback((productId: string, color: string) => {
    setCart((prev) => prev.filter((c) => !(c.productId === productId && c.color === color)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback((productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, []);

  const placeOrder = useCallback(
    async (input: PlaceOrderInput): Promise<{ ok: boolean; order?: Order; error?: string }> => {
      if (!input.items.length) {
        return { ok: false, error: 'অর্ডার কার্ট খালি।' };
      }

      for (const item of input.items) {
        const prod = state.products.find((p) => p.id === item.productId);
        if (!prod) {
          return { ok: false, error: `${item.name} পাওয়া যায়নি।` };
        }
        if (prod.stockQty < item.qty) {
          return {
            ok: false,
            error: `${prod.name}-এর পর্যাপ্ত স্টক নেই (বর্তমান স্টক: ${prod.stockQty})।`,
          };
        }
      }

      const subtotal = input.items.reduce((acc, i) => acc + i.lineTotal, 0);
      const netTotal = Math.max(0, subtotal - input.discountTotal + input.deliveryFee);
      const nowIso = new Date().toISOString();
      const todayStr = nowIso.slice(0, 10);
      const ym = `${new Date().getFullYear().toString().slice(-2)}${String(new Date().getMonth() + 1).padStart(2, '0')}`;
      const orderCode = `MGL-${ym}-${Math.floor(1000 + Math.random() * 9000)}`;
      const paidAmount = input.paidAmount ?? (input.paymentStatus === 'Paid' ? netTotal : 0);
      const dueAmount = Math.max(0, netTotal - paidAmount);
      const paymentStatus =
        input.paymentStatus ??
        (paidAmount >= netTotal ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Due');

      const newOrder: Order = {
        id: `ord-${Date.now()}`,
        orderCode,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim(),
        customerAddress: input.customerAddress.trim(),
        deliveryZone: input.deliveryZone,
        transportName: input.transportName,
        platform: input.platform,
        status: input.platform === 'POS' ? 'Confirmed' : 'Pending',
        paymentMethod: input.paymentMethod,
        paymentStatus,
        paidAmount,
        trxId: input.trxId?.trim(),
        couponCode: input.couponCode?.trim(),
        subtotal,
        discountTotal: input.discountTotal,
        deliveryFee: input.deliveryFee,
        netTotal,
        notes: input.notes?.trim(),
        items: input.items,
        createdBy: input.createdBy,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const supabase = getSupabaseClient(state.settings.supabaseUrl, state.settings.supabaseAnonKey);
      if (supabase) {
        try {
          await supabase.rpc('place_order_atomic', {
            p_customer_name: newOrder.customerName,
            p_customer_phone: newOrder.customerPhone,
            p_customer_address: newOrder.customerAddress,
            p_delivery_zone: newOrder.deliveryZone,
            p_payment_method: newOrder.paymentMethod,
            p_trx_id: newOrder.trxId ?? '',
            p_coupon_code: newOrder.couponCode ?? '',
            p_delivery_fee: newOrder.deliveryFee,
            p_discount_total: newOrder.discountTotal,
            p_platform: newOrder.platform,
            p_items: newOrder.items,
          });
        } catch {
          // fallback cleanly to local state
        }
      }

      setState((prev) => {
        const nextProducts = prev.products.map((p) => {
          const orderedQty = input.items
            .filter((i) => i.productId === p.id)
            .reduce((s, i) => s + i.qty, 0);
          return orderedQty > 0 ? { ...p, stockQty: Math.max(0, p.stockQty - orderedQty) } : p;
        });

        const newMovements: StockMovement[] = input.items.map((item, idx) => ({
          id: `mov-${Date.now()}-${idx}`,
          productId: item.productId,
          productName: item.name,
          sku: item.sku,
          type: 'sale',
          qtyDelta: -item.qty,
          unitCost: item.unitCost,
          note: `অর্ডার ${orderCode} (${input.platform})`,
          performedBy: input.createdBy,
          createdAt: nowIso,
        }));

        const cleanPhone = input.customerPhone.replace(/\s+/g, '');
        const existingCust = prev.customers.find(
          (c) => c.phone.replace(/\s+/g, '') === cleanPhone
        );
        const custId = existingCust?.id ?? `cust-${Date.now()}`;
        let nextCustomers: Customer[];
        if (existingCust) {
          nextCustomers = prev.customers.map((c) =>
            c.id === existingCust.id
              ? {
                  ...c,
                  name: input.customerName.trim(),
                  address: input.customerAddress.trim(),
                  defaultZone: input.deliveryZone,
                  totalOrders: c.totalOrders + 1,
                  totalSpent: c.totalSpent + netTotal,
                  bakiBalance: c.bakiBalance + dueAmount,
                  lastOrderAt: nowIso,
                }
              : c
          );
        } else {
          nextCustomers = [
            {
              id: custId,
              name: input.customerName.trim(),
              phone: input.customerPhone.trim(),
              address: input.customerAddress.trim(),
              defaultZone: input.deliveryZone,
              totalOrders: 1,
              totalSpent: netTotal,
              bakiBalance: dueAmount,
              lastOrderAt: nowIso,
            },
            ...prev.customers,
          ];
        }

        // Sync unpaid order balance directly into Baki Khata
        let nextBaki = prev.bakiTransactions;
        if (dueAmount > 0) {
          const totalQty = input.items.reduce((s, i) => s + i.qty, 0);
          const avgRate = totalQty > 0 ? Math.round((netTotal / totalQty) * 100) / 100 : netTotal;
          const bakiEntry: BakiTransaction = {
            id: `bk-ord-${Date.now()}`,
            customerId: custId,
            customerName: newOrder.customerName,
            customerPhone: newOrder.customerPhone,
            type: 'sale_due',
            description: input.items.map((i) => `${i.name} × ${i.qty}`).join(', '),
            qty: totalQty,
            rate: avgRate,
            totalAmount: netTotal,
            paidAmount,
            paymentMethod: input.paymentMethod,
            note: `চালান ${orderCode} থেকে বাকি`,
            date: todayStr,
            recordedBy: input.createdBy,
            createdAt: nowIso,
          };
          nextBaki = [bakiEntry, ...prev.bakiTransactions];
        }

        return {
          ...prev,
          products: nextProducts,
          orders: [newOrder, ...prev.orders],
          movements: [...newMovements, ...prev.movements],
          customers: nextCustomers,
          bakiTransactions: nextBaki,
          auditLogs: appendAudit(
            prev.auditLogs,
            `${input.platform} অর্ডার তৈরি`,
            `চালান ${orderCode} · ${input.customerName} (মোট ৳${Math.round(netTotal)}, জমা ৳${Math.round(paidAmount)})`,
            authUser?.role ?? 'Customer',
            input.createdBy
          ),
        };
      });

      return { ok: true, order: newOrder };
    },
    [authUser, state.products, state.settings.supabaseAnonKey, state.settings.supabaseUrl]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus, trackingNo?: string) => {
      setState((prev) => {
        const target = prev.orders.find((o) => o.id === orderId);
        if (!target) return prev;

        const wasRestored = target.status === 'Cancelled' || target.status === 'Returned';
        const willRestore = status === 'Cancelled' || status === 'Returned';
        const shouldRestoreStock = !wasRestored && willRestore;
        const shouldDeductAgain = wasRestored && !willRestore;

        let nextProducts = prev.products;
        let nextMovements = prev.movements;
        const nowIso = new Date().toISOString();

        if (shouldRestoreStock) {
          nextProducts = prev.products.map((p) => {
            const qty = target.items
              .filter((i) => i.productId === p.id)
              .reduce((s, i) => s + i.qty, 0);
            return qty > 0 ? { ...p, stockQty: p.stockQty + qty } : p;
          });
          const restockMovements: StockMovement[] = target.items.map((item, idx) => ({
            id: `mov-ret-${Date.now()}-${idx}`,
            productId: item.productId,
            productName: item.name,
            sku: item.sku,
            type: 'return',
            qtyDelta: item.qty,
            unitCost: item.unitCost,
            note: `অর্ডার ${target.orderCode} (${status}) স্টক ফেরত`,
            performedBy: authUser?.name ?? 'System',
            createdAt: nowIso,
          }));
          nextMovements = [...restockMovements, ...prev.movements];
        } else if (shouldDeductAgain) {
          nextProducts = prev.products.map((p) => {
            const qty = target.items
              .filter((i) => i.productId === p.id)
              .reduce((s, i) => s + i.qty, 0);
            return qty > 0 ? { ...p, stockQty: Math.max(0, p.stockQty - qty) } : p;
          });
        }

        const nextOrders = prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status,
                courierTrackingNo: trackingNo !== undefined ? trackingNo : o.courierTrackingNo,
                updatedAt: nowIso,
              }
            : o
        );

        return {
          ...prev,
          products: nextProducts,
          orders: nextOrders,
          movements: nextMovements,
          auditLogs: appendAudit(
            prev.auditLogs,
            'অর্ডার স্ট্যাটাস আপডেট',
            `${target.orderCode}: ${target.status} → ${status}`
          ),
        };
      });
    },
    [authUser]
  );

  const updateOrderPayment = useCallback(
    (orderId: string, paidAmount: number, paymentStatus: 'Paid' | 'Partial' | 'Due') => {
      setState((prev) => {
        const ord = prev.orders.find((o) => o.id === orderId);
        if (!ord) return prev;
        const extraPaid = Math.max(0, paidAmount - ord.paidAmount);
        const cleanPhone = ord.customerPhone.replace(/\s+/g, '');
        return {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId
              ? { ...o, paidAmount, paymentStatus, updatedAt: new Date().toISOString() }
              : o
          ),
          customers:
            extraPaid > 0
              ? prev.customers.map((c) =>
                  c.phone.replace(/\s+/g, '') === cleanPhone
                    ? { ...c, bakiBalance: Math.max(0, c.bakiBalance - extraPaid) }
                    : c
                )
              : prev.customers,
          auditLogs: appendAudit(
            prev.auditLogs,
            'পেমেন্ট আপডেট',
            `চালান ${ord.orderCode} পেমেন্ট ${paymentStatus} (৳${paidAmount})`
          ),
        };
      });
    },
    [authUser]
  );

  const addProduct = useCallback(
    (prod: Omit<Product, 'id' | 'createdAt'>): Product => {
      const created: Product = {
        ...prod,
        id: `prod-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        products: [created, ...prev.products],
        auditLogs: appendAudit(prev.auditLogs, 'নতুন প্রোডাক্ট যোগ', `${created.sku} — ${created.name}`),
      }));
      return created;
    },
    [authUser]
  );

  const updateProduct = useCallback(
    (id: string, patch: Partial<Product>) => {
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        auditLogs: appendAudit(
          prev.auditLogs,
          'প্রোডাক্ট আপডেট',
          `আপডেট: ${prev.products.find((p) => p.id === id)?.sku ?? id}`
        ),
      }));
    },
    [authUser]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.products.find((p) => p.id === id);
        return {
          ...prev,
          products: prev.products.filter((p) => p.id !== id),
          auditLogs: appendAudit(
            prev.auditLogs,
            'প্রোডাক্ট ডিলিট',
            `ডিলিট: ${target?.sku ?? id} — ${target?.name ?? ''}`
          ),
        };
      });
    },
    [authUser]
  );

  const recordStockMovement = useCallback(
    (input: {
      productId: string;
      type: 'in' | 'out' | 'damage' | 'return';
      qty: number;
      unitCost: number;
      supplierId?: string;
      invoiceNo?: string;
      paidAmount?: number;
      note: string;
    }): { ok: boolean; error?: string } => {
      if (input.qty <= 0) return { ok: false, error: 'পরিমাণ ০ এর বেশি হতে হবে।' };
      const prod = state.products.find((p) => p.id === input.productId);
      if (!prod) return { ok: false, error: 'প্রোডাক্ট পাওয়া যায়নি।' };

      const delta = input.type === 'in' || input.type === 'return' ? input.qty : -input.qty;
      if (delta < 0 && prod.stockQty < Math.abs(delta)) {
        return { ok: false, error: `পর্যাপ্ত স্টক নেই (বর্তমান: ${prod.stockQty})।` };
      }

      const supplier = state.suppliers.find((s) => s.id === input.supplierId);
      const totalCost = input.qty * input.unitCost;
      const paid = input.paidAmount ?? (input.type === 'in' ? totalCost : 0);
      const due = input.type === 'in' ? Math.max(0, totalCost - paid) : 0;

      const movement: StockMovement = {
        id: `mov-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        productId: prod.id,
        productName: prod.name,
        sku: prod.sku,
        type: input.type,
        qtyDelta: delta,
        unitCost: input.unitCost,
        supplierId: supplier?.id,
        supplierName: supplier?.name,
        invoiceNo: input.invoiceNo,
        paidAmount: input.type === 'in' ? paid : undefined,
        dueAmount: input.type === 'in' ? due : undefined,
        note: input.note,
        performedBy: authUser?.name ?? 'Manager',
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) =>
          p.id === prod.id
            ? {
                ...p,
                stockQty: Math.max(0, p.stockQty + delta),
                purchaseCost: input.type === 'in' && input.unitCost > 0 ? input.unitCost : p.purchaseCost,
              }
            : p
        ),
        suppliers:
          input.type === 'in' && supplier
            ? prev.suppliers.map((s) =>
                s.id === supplier.id
                  ? {
                      ...s,
                      totalBilled: s.totalBilled + totalCost,
                      totalPaid: s.totalPaid + paid,
                      balanceDue: s.balanceDue + due,
                    }
                  : s
              )
            : prev.suppliers,
        movements: [movement, ...prev.movements],
        auditLogs: appendAudit(
          prev.auditLogs,
          `স্টক ${input.type.toUpperCase()}`,
          `${prod.sku}: ${delta > 0 ? '+' : ''}${delta} (${input.note})`
        ),
      }));

      return { ok: true };
    },
    [authUser, state.products, state.suppliers]
  );

  // Staff & Payroll Actions
  const addStaffMember = useCallback(
    (staff: Omit<StaffMember, 'id'>) => {
      const created: StaffMember = { ...staff, id: `stf-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        staffMembers: [created, ...prev.staffMembers],
        auditLogs: appendAudit(
          prev.auditLogs,
          'নতুন স্টাফ যোগ',
          `${created.name} (${created.designation}) — মূল বেতন ৳${created.basicSalary}`
        ),
      }));
    },
    [authUser]
  );

  const updateStaffMember = useCallback(
    (id: string, patch: Partial<StaffMember>) => {
      setState((prev) => ({
        ...prev,
        staffMembers: prev.staffMembers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
    },
    []
  );

  const recordStaffLedgerEntry = useCallback(
    (input: {
      staffId: string;
      type: StaffLedgerType;
      units: number;
      amount: number;
      date: string;
      note: string;
    }) => {
      setState((prev) => {
        const staff = prev.staffMembers.find((s) => s.id === input.staffId);
        if (!staff) return prev;
        const entry: StaffLedgerEntry = {
          id: `sl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          staffId: staff.id,
          staffName: staff.name,
          type: input.type,
          units: input.units,
          amount: input.amount,
          date: input.date,
          note: input.note,
          recordedBy: authUser?.name ?? 'Manager',
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          staffLedger: [entry, ...prev.staffLedger],
          auditLogs: appendAudit(
            prev.auditLogs,
            `স্টাফ ${input.type}`,
            `${staff.name}: ৳${input.amount} (${input.note})`
          ),
        };
      });
    },
    [authUser]
  );

  const generateDailyTiffinForAll = useCallback(
    (date: string): number => {
      let addedCount = 0;
      setState((prev) => {
        const newEntries: StaffLedgerEntry[] = [];
        prev.staffMembers
          .filter((s) => s.active)
          .forEach((s) => {
            const alreadyGiven = prev.staffLedger.some(
              (l) => l.staffId === s.id && l.type === 'tiffin' && l.date === date
            );
            if (!alreadyGiven) {
              addedCount++;
              newEntries.push({
                id: `sl-tif-${date}-${s.id}`,
                staffId: s.id,
                staffName: s.name,
                type: 'tiffin',
                units: 1,
                amount: s.dailyTiffinRate || 10,
                date,
                note: `দৈনিক নাস্তা (${date})`,
                recordedBy: authUser?.name ?? 'Manager',
                createdAt: new Date().toISOString(),
              });
            }
          });
        if (!newEntries.length) return prev;
        return {
          ...prev,
          staffLedger: [...newEntries, ...prev.staffLedger],
          auditLogs: appendAudit(
            prev.auditLogs,
            'দৈনিক নাস্তা ভাতা অটো-জেনারেট',
            `${date} তারিখে ${newEntries.length} জন স্টাফের নাস্তা (৳১০) যোগ হয়েছে`
          ),
        };
      });
      return addedCount;
    },
    [authUser]
  );

  // Baki Khata Actions
  const addBakiEntry = useCallback(
    (input: {
      customerName: string;
      customerPhone: string;
      customerAddress?: string;
      description: string;
      qty: number;
      rate: number;
      paidAmount: number;
      paymentMethod: PaymentMethod;
      note: string;
      date: string;
    }) => {
      const totalAmount = Math.round(input.qty * input.rate);
      const due = Math.max(0, totalAmount - input.paidAmount);
      const nowIso = new Date().toISOString();
      const cleanPhone = input.customerPhone.replace(/\s+/g, '');

      setState((prev) => {
        const existing = prev.customers.find(
          (c) => c.phone.replace(/\s+/g, '') === cleanPhone
        );
        const custId = existing?.id ?? `cust-${Date.now()}`;
        const nextCustomers = existing
          ? prev.customers.map((c) =>
              c.id === existing.id
                ? {
                    ...c,
                    name: input.customerName.trim(),
                    totalSpent: c.totalSpent + totalAmount,
                    bakiBalance: c.bakiBalance + due,
                    lastOrderAt: nowIso,
                  }
                : c
            )
          : [
              {
                id: custId,
                name: input.customerName.trim(),
                phone: input.customerPhone.trim(),
                address: input.customerAddress?.trim() || '',
                defaultZone: 'inside_dhaka' as DeliveryZone,
                totalOrders: 1,
                totalSpent: totalAmount,
                bakiBalance: due,
                lastOrderAt: nowIso,
              },
              ...prev.customers,
            ];

        const txn: BakiTransaction = {
          id: `bk-${Date.now()}`,
          customerId: custId,
          customerName: input.customerName.trim(),
          customerPhone: input.customerPhone.trim(),
          type: 'sale_due',
          description: input.description.trim(),
          qty: input.qty,
          rate: input.rate,
          totalAmount,
          paidAmount: input.paidAmount,
          paymentMethod: input.paymentMethod,
          note: input.note.trim(),
          date: input.date,
          recordedBy: authUser?.name ?? 'Manager',
          createdAt: nowIso,
        };

        return {
          ...prev,
          customers: nextCustomers,
          bakiTransactions: [txn, ...prev.bakiTransactions],
          auditLogs: appendAudit(
            prev.auditLogs,
            'বাকি খাতা এন্ট্রি',
            `${txn.customerName} (${txn.customerPhone}): মোট ৳${totalAmount}, জমা ৳${input.paidAmount}, বাকি ৳${due}`
          ),
        };
      });
    },
    [authUser]
  );

  const recordBakiPayment = useCallback(
    (input: {
      customerId: string;
      amount: number;
      paymentMethod: PaymentMethod;
      note: string;
      date: string;
    }) => {
      if (input.amount <= 0) return;
      const nowIso = new Date().toISOString();
      setState((prev) => {
        const cust = prev.customers.find((c) => c.id === input.customerId);
        if (!cust) return prev;
        const txn: BakiTransaction = {
          id: `bk-pay-${Date.now()}`,
          customerId: cust.id,
          customerName: cust.name,
          customerPhone: cust.phone,
          type: 'payment_received',
          description: `বাকি আদায় (${input.paymentMethod})`,
          qty: 1,
          rate: input.amount,
          totalAmount: 0,
          paidAmount: input.amount,
          paymentMethod: input.paymentMethod,
          note: input.note.trim() || `${input.paymentMethod} মাধ্যমে জমা`,
          date: input.date,
          recordedBy: authUser?.name ?? 'Manager',
          createdAt: nowIso,
        };
        return {
          ...prev,
          customers: prev.customers.map((c) =>
            c.id === cust.id
              ? { ...c, bakiBalance: Math.max(0, c.bakiBalance - input.amount) }
              : c
          ),
          bakiTransactions: [txn, ...prev.bakiTransactions],
          auditLogs: appendAudit(
            prev.auditLogs,
            'বাকি টাকা আদায়',
            `${cust.name}: ৳${input.amount} (${input.paymentMethod})`
          ),
        };
      });
    },
    [authUser]
  );

  // Raw Material, Van Drivers & Bank Loans
  const addRawMaterialPurchase = useCallback(
    (input: Omit<RawMaterialPurchase, 'id' | 'recordedBy'>) => {
      const entry: RawMaterialPurchase = {
        ...input,
        id: `rm-${Date.now()}`,
        recordedBy: authUser?.name ?? 'Manager',
      };
      setState((prev) => ({
        ...prev,
        rawMaterials: [entry, ...prev.rawMaterials],
        auditLogs: appendAudit(
          prev.auditLogs,
          'কাঁচামাল/পাউডার ক্রয়',
          `${entry.materialName} (${entry.qtyKg} কেজি) = ৳${entry.totalCost}`
        ),
      }));
    },
    [authUser]
  );

  const addVanDriver = useCallback(
    (driver: Omit<VanDriver, 'id'>) => {
      const created: VanDriver = { ...driver, id: `van-${Date.now()}` };
      setState((prev) => ({
        ...prev,
        vanDrivers: [...prev.vanDrivers, created],
        auditLogs: appendAudit(prev.auditLogs, 'নতুন ভ্যান চালক যোগ', created.name),
      }));
    },
    [authUser]
  );

  const recordVanDelivery = useCallback(
    (input: Omit<VanDeliveryLog, 'id' | 'recordedBy'>) => {
      const entry: VanDeliveryLog = {
        ...input,
        id: `vlog-${Date.now()}`,
        recordedBy: authUser?.name ?? 'Manager',
      };
      setState((prev) => ({
        ...prev,
        vanLogs: [entry, ...prev.vanLogs],
        auditLogs: appendAudit(
          prev.auditLogs,
          'ভ্যানগাড়ি ডেলিভারি হিসাব',
          `${entry.driverName}: ${entry.piecesDelivered} পিস = ৳${entry.totalWage}`
        ),
      }));
    },
    [authUser]
  );

  const addBankLoan = useCallback(
    (loan: Omit<BankLoan, 'id'>) => {
      setState((prev) => ({
        ...prev,
        bankLoans: [{ ...loan, id: `loan-${Date.now()}` }, ...prev.bankLoans],
      }));
    },
    []
  );

  const recordLoanPayment = useCallback(
    (loanId: string, amount: number, date: string, note: string) => {
      if (amount <= 0) return;
      setState((prev) => {
        const loan = prev.bankLoans.find((l) => l.id === loanId);
        if (!loan) return prev;
        const exp: Expense = {
          id: `exp-loan-${Date.now()}`,
          category: 'ব্যাংক লোন কিস্তি',
          title: `${loan.bankName} কিস্তি পরিশোধ`,
          amount,
          date,
          note,
          recordedBy: authUser?.name ?? 'Owner',
        };
        return {
          ...prev,
          bankLoans: prev.bankLoans.map((l) =>
            l.id === loanId ? { ...l, totalPaid: l.totalPaid + amount } : l
          ),
          expenses: [exp, ...prev.expenses],
          auditLogs: appendAudit(
            prev.auditLogs,
            'ব্যাংক লোন কিস্তি পরিশোধ',
            `${loan.bankName}: ৳${amount}`
          ),
        };
      });
    },
    [authUser]
  );

  const addSupplier = useCallback(
    (supplier: Omit<Supplier, 'id'>) => {
      setState((prev) => ({
        ...prev,
        suppliers: [{ ...supplier, id: `sup-${Date.now()}` }, ...prev.suppliers],
        auditLogs: appendAudit(prev.auditLogs, 'সাপ্লায়ার যোগ', supplier.name),
      }));
    },
    [authUser]
  );

  const recordSupplierPayment = useCallback(
    (supplierId: string, amount: number, note?: string) => {
      if (amount <= 0) return;
      setState((prev) => {
        const sup = prev.suppliers.find((s) => s.id === supplierId);
        if (!sup) return prev;
        return {
          ...prev,
          suppliers: prev.suppliers.map((s) =>
            s.id === supplierId
              ? {
                  ...s,
                  totalPaid: s.totalPaid + amount,
                  balanceDue: Math.max(0, s.balanceDue - amount),
                }
              : s
          ),
          auditLogs: appendAudit(
            prev.auditLogs,
            'সাপ্লায়ার পেমেন্ট',
            `${sup.name}-কে ৳${amount} পরিশোধ${note ? ` (${note})` : ''}`
          ),
        };
      });
    },
    [authUser]
  );

  const addExpense = useCallback(
    (expense: Omit<Expense, 'id' | 'recordedBy'>) => {
      const created: Expense = {
        ...expense,
        id: `exp-${Date.now()}`,
        recordedBy: authUser?.name ?? 'Manager',
      };
      setState((prev) => ({
        ...prev,
        expenses: [created, ...prev.expenses],
        auditLogs: appendAudit(
          prev.auditLogs,
          'ব্যয় এন্ট্রি',
          `${created.category}: ${created.title} (৳${created.amount})`
        ),
      }));
    },
    [authUser]
  );

  const addCoupon = useCallback(
    (coupon: Omit<Coupon, 'id'>) => {
      setState((prev) => ({
        ...prev,
        coupons: [{ ...coupon, code: coupon.code.toUpperCase(), id: `cpn-${Date.now()}` }, ...prev.coupons],
      }));
    },
    []
  );

  const toggleCoupon = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      coupons: prev.coupons.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
    }));
  }, []);

  const addReview = useCallback((review: Omit<ProductReview, 'id' | 'createdAt'>) => {
    setState((prev) => ({
      ...prev,
      reviews: [{ ...review, id: `rev-${Date.now()}`, createdAt: new Date().toISOString() }, ...prev.reviews],
    }));
  }, []);

  const customerSignInOrRegister = useCallback(
    (phone: string, name?: string, address?: string, pin?: string): Customer | null => {
      const clean = phone.replace(/\s+/g, '');
      const existing = state.customers.find((c) => c.phone.replace(/\s+/g, '') === clean);
      if (existing) {
        if (existing.pin && pin && existing.pin !== pin) return null;
        return existing;
      }
      if (!name) return null;
      const created: Customer = {
        id: `cust-${Date.now()}`,
        name: name.trim(),
        phone: phone.trim(),
        pin: pin?.trim() || undefined,
        address: address?.trim() || '',
        defaultZone: 'inside_dhaka',
        totalOrders: 0,
        totalSpent: 0,
        bakiBalance: 0,
        lastOrderAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, customers: [created, ...prev.customers] }));
      return created;
    },
    [state.customers]
  );

  const updateSettings = useCallback(
    (patch: Partial<StoreSettings>) => {
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        auditLogs: appendAudit(prev.auditLogs, 'সেটিংস আপডেট', Object.keys(patch).join(', ')),
      }));
    },
    [authUser]
  );

  const importFullBackup = useCallback((json: PersistedState): boolean => {
    if (!json || !Array.isArray(json.products) || !Array.isArray(json.orders)) {
      return false;
    }
    setState((prev) => ({
      ...prev,
      ...json,
      settings: { ...DEFAULT_SETTINGS, ...(json.settings ?? {}) },
    }));
    return true;
  }, []);

  // Super Admin only: Clear sample/demo entries cleanly for live factory operations
  const clearSampleDemoData = useCallback(() => {
    setState((prev) => ({
      ...prev,
      orders: [],
      movements: [],
      expenses: [],
      customers: [],
      bakiTransactions: [],
      staffLedger: [],
      rawMaterials: [],
      vanLogs: [],
      reviews: [],
      auditLogs: [
        {
          id: `aud-clr-${Date.now()}`,
          actorRole: 'super_admin',
          actorName: authUser?.name ?? 'Burhan Uddin Rony',
          action: 'স্যাম্পল ডেমো ডাটা ক্লিয়ার',
          detail: 'লাইভ বিজনেস শুরু করার জন্য সব ডেমো লেনদেন পরিষ্কার করা হয়েছে',
          createdAt: new Date().toISOString(),
        },
      ],
    }));
  }, [authUser]);

  const resetAllData = useCallback(() => {
    setState({
      products: INITIAL_PRODUCTS,
      orders: INITIAL_ORDERS,
      suppliers: INITIAL_SUPPLIERS,
      movements: INITIAL_MOVEMENTS,
      expenses: INITIAL_EXPENSES,
      customers: INITIAL_CUSTOMERS,
      coupons: INITIAL_COUPONS,
      reviews: INITIAL_REVIEWS,
      auditLogs: INITIAL_AUDIT_LOGS,
      staffMembers: INITIAL_STAFF,
      staffLedger: INITIAL_STAFF_LEDGER,
      bakiTransactions: INITIAL_BAKI_TXNS,
      rawMaterials: INITIAL_RAW_MATERIALS,
      vanDrivers: INITIAL_VAN_DRIVERS,
      vanLogs: INITIAL_VAN_LOGS,
      bankLoans: INITIAL_BANK_LOANS,
      settings: DEFAULT_SETTINGS,
    });
  }, []);

  const pushCatalogToSupabase = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const client = getSupabaseClient(state.settings.supabaseUrl, state.settings.supabaseAnonKey);
    if (!client) {
      return { ok: false, message: 'প্রথমে Supabase URL এবং Anon Key সেট করুন।' };
    }
    try {
      const payload = state.products.map((p) => ({
        sku: p.sku,
        name: p.name,
        name_bn: p.nameBn,
        category: p.category,
        sub_category: p.subCategory,
        brand: p.brand,
        grade: p.grade,
        capacity_size: p.capacitySize,
        colors: p.colors,
        unit_type: p.unitType,
        pack_conversion_qty: p.packConversionQty,
        retail_price: p.retailPrice,
        wholesale_price: p.wholesalePrice,
        min_wholesale_qty: p.minWholesaleQty,
        purchase_cost: p.purchaseCost,
        stock_qty: p.stockQty,
        stock_alert_threshold: p.stockAlertThreshold,
        image_url: p.imageUrl,
        description: p.description,
        featured: Boolean(p.featured),
        active: p.active,
      }));
      const { error } = await client.from('products').upsert(payload, { onConflict: 'sku' });
      if (error) return { ok: false, message: error.message };
      return { ok: true, message: `${payload.length}টি প্রোডাক্ট Supabase-এ সিঙ্ক হয়েছে।` };
    } catch (err) {
      return { ok: false, message: err instanceof Error ? err.message : 'Sync failed' };
    }
  }, [state.products, state.settings.supabaseAnonKey, state.settings.supabaseUrl]);

  return (
    <StoreContext.Provider
      value={{
        ...state,
        cart,
        wishlist,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        toggleWishlist,
        authToken,
        authUser,
        setSession,
        logout,
        placeOrder,
        updateOrderStatus,
        updateOrderPayment,
        addProduct,
        updateProduct,
        deleteProduct,
        recordStockMovement,
        addStaffMember,
        updateStaffMember,
        recordStaffLedgerEntry,
        generateDailyTiffinForAll,
        addBakiEntry,
        recordBakiPayment,
        addRawMaterialPurchase,
        addVanDriver,
        recordVanDelivery,
        addBankLoan,
        recordLoanPayment,
        addSupplier,
        recordSupplierPayment,
        addExpense,
        addCoupon,
        toggleCoupon,
        addReview,
        customerSignInOrRegister,
        updateSettings,
        importFullBackup,
        clearSampleDemoData,
        resetAllData,
        supabaseStatus,
        pushCatalogToSupabase,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
