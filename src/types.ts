export type UserRole = 'super_admin' | 'manager' | 'staff';

export type ProductCategory =
  | 'Auto Battery Casings'
  | 'Trays & Covers'
  | 'Industrial Plastics'
  | 'Custom Molded Parts';

export type PlasticGrade =
  | 'Virgin PP Copolymer'
  | 'Heavy Duty HDPE'
  | 'Acid-Resistant ABS'
  | 'Industrial Polymer';

export type UnitType = 'Piece' | 'Dozen' | 'Set' | 'Carton/Bosta';

export type DeliveryZone = 'inside_dhaka' | 'outside_dhaka' | 'transport';

export type PaymentMethod =
  | 'Cash'
  | 'bKash'
  | 'Nagad'
  | 'Rocket'
  | 'Bank'
  | 'Cheque'
  | 'COD';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Packed'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Returned';

export type OrderPlatform = 'Storefront' | 'POS' | 'Facebook' | 'WhatsApp';

export interface Product {
  id: string;
  sku: string;
  name: string;
  nameBn: string;
  category: ProductCategory;
  subCategory: string;
  brand: string;
  grade: PlasticGrade;
  capacitySize: string;
  colors: string[];
  unitType: UnitType;
  packConversionQty: number;
  retailPrice: number;
  wholesalePrice: number;
  minWholesaleQty: number;
  purchaseCost: number;
  stockQty: number;
  stockAlertThreshold: number;
  imageUrl: string;
  description: string;
  featured?: boolean;
  active: boolean;
  createdAt: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  customerName: string;
  location: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  size: string;
  color: string;
  unitType: UnitType;
  qty: number;
  unitPrice: number;
  discountAmount: number;
  lineTotal: number;
  unitCost: number;
}

export interface Order {
  id: string;
  orderCode: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  deliveryZone: DeliveryZone;
  transportName?: string;
  courierTrackingNo?: string;
  platform: OrderPlatform;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: 'Paid' | 'Partial' | 'Due';
  paidAmount: number;
  trxId?: string;
  couponCode?: string;
  subtotal: number;
  discountTotal: number;
  deliveryFee: number;
  netTotal: number;
  notes?: string;
  items: OrderItem[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// Staff & Payroll (15+ Staff, Daily 10 BDT Tiffin, 2x Overtime, Extra OT, Advances)
export interface StaffMember {
  id: string;
  name: string;
  designation: string;
  phone: string;
  address: string;
  basicSalary: number;
  dailyTiffinRate: number; // Default 10 BDT
  photoUrl: string;
  active: boolean;
  joinedAt: string;
}

export type StaffLedgerType = 'tiffin' | 'overtime' | 'extra_ot' | 'advance' | 'salary_paid';

export interface StaffLedgerEntry {
  id: string;
  staffId: string;
  staffName: string;
  type: StaffLedgerType;
  units: number; // e.g. 1 day tiffin, 1 overtime (2 hazira), etc.
  amount: number; // positive = earning (+), negative or tracked as deduction for advance/salary_paid
  date: string; // YYYY-MM-DD
  note: string;
  recordedBy: string;
  createdAt: string;
}

// Baki Khata (Customer Credit / Receivable Ledger)
export interface BakiTransaction {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  type: 'sale_due' | 'payment_received';
  description: string;
  qty: number;
  rate: number;
  totalAmount: number;
  paidAmount: number;
  paymentMethod: PaymentMethod;
  note: string;
  date: string;
  recordedBy: string;
  createdAt: string;
}

// Raw Material & Powder Purchase
export interface RawMaterialPurchase {
  id: string;
  materialName: string; // e.g., PP Granules, Battery Compound Powder, Color Masterbatch
  supplierName: string;
  qtyKg: number;
  ratePerKg: number;
  totalCost: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: PaymentMethod;
  date: string;
  note: string;
  recordedBy: string;
}

// Van Drivers (3+ Drivers paid daily per piece delivered)
export interface VanDriver {
  id: string;
  name: string;
  phone: string;
  address: string;
  ratePerPiece: number;
  photoUrl: string;
  active: boolean;
}

export interface VanDeliveryLog {
  id: string;
  driverId: string;
  driverName: string;
  date: string;
  piecesDelivered: number;
  ratePerPiece: number;
  totalWage: number;
  paidAmount: number;
  note: string;
  recordedBy: string;
}

// Bank Loan Tracker
export interface BankLoan {
  id: string;
  bankName: string;
  accountNo: string;
  totalLoanAmount: number;
  totalPaid: number;
  monthlyInstallment: number;
  note: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  address: string;
  totalBilled: number;
  totalPaid: number;
  balanceDue: number;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  type: 'in' | 'out' | 'damage' | 'return' | 'sale';
  qtyDelta: number;
  unitCost: number;
  supplierId?: string;
  supplierName?: string;
  invoiceNo?: string;
  paidAmount?: number;
  dueAmount?: number;
  note: string;
  performedBy: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'ওয়ার্কশপ ও গোডাউন'
  | 'চা-নাস্তা আপ্যায়ন'
  | 'বিদ্যুৎ বিল'
  | 'ঘর ভাড়া'
  | 'ব্যাংক লোন কিস্তি'
  | 'বসের খরচ'
  | 'পরিবহন ও লেবার'
  | 'অন্যান্য';

export interface Expense {
  id: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  date: string;
  note?: string;
  recordedBy: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  pin?: string;
  address: string;
  defaultZone: DeliveryZone;
  totalOrders: number;
  totalSpent: number;
  bakiBalance: number; // Current receivable due
  lastOrderAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minOrderAmount: number;
  active: boolean;
}

export interface AuditLogEntry {
  id: string;
  actorRole: UserRole | 'Customer';
  actorName: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface TeamAccessMember {
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
}

export interface StoreSettings {
  shopName: string;
  shopNameBn: string;
  motto: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  address: string;
  chawkAddress: string;
  globalDiscountPercent: number;
  freeDeliveryThreshold: number;
  insideDhakaFee: number;
  outsideDhakaFee: number;
  transportBookingFee: number;
  bkashNumber: string;
  nagadNumber: string;
  rocketNumber: string;
  facebookUrl: string;
  instagramUrl: string;
  gtmId: string;
  metaPixelId: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
}
