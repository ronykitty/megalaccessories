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
  bundleQty?: number;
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
  factoryName?: string;
  district?: string;
  upazila?: string;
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
  bankName?: string;
  senderNumber?: string;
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

// Staff & Payroll (15+ Staff, Daily 10 BDT Tiffin, 2x Overtime, Extra OT, Bonus, Load/Unload, Advances)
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

export type StaffLedgerType =
  | 'tiffin'
  | 'overtime'
  | 'extra_ot'
  | 'bonus'
  | 'load_unload'
  | 'advance'
  | 'salary_paid';

export interface StaffLedgerEntry {
  id: string;
  staffId: string;
  staffName: string;
  type: StaffLedgerType;
  units: number;
  amount: number;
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
  bankName?: string;
  senderNumber?: string;
  trxId?: string;
  note: string;
  date: string;
  recordedBy: string;
  createdAt: string;
}

// Raw Material & Powder Purchase / Deposit
export interface RawMaterialPurchase {
  id: string;
  entryType?: 'purchase' | 'payment';
  supplierId?: string;
  materialName: string;
  supplierName: string;
  qtyKg: number;
  ratePerKg: number;
  previousDue: number;
  totalCost: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: PaymentMethod;
  bankName?: string;
  senderNumber?: string;
  trxId?: string;
  date: string;
  note: string;
  recordedBy: string;
  createdAt: string;
}

// Van Drivers (3+ Drivers paid daily per piece delivered)
export interface VanDriver {
  id: string;
  name: string;
  phone: string;
  address: string;
  ratePerPiece: number;
  rateDouble?: number;
  rateSingle?: number;
  rate7Inch?: number;
  rate4Inch?: number;
  photoUrl: string;
  active: boolean;
}

export interface VanDeliveryLog {
  id: string;
  driverId: string;
  driverName: string;
  entryType?: 'delivery' | 'advance' | 'weekly_clear';
  date: string;
  piecesDelivered: number;
  doubleQty?: number;
  singleQty?: number;
  sevenInchQty?: number;
  fourInchQty?: number;
  otherItemName?: string;
  otherQty?: number;
  otherRate?: number;
  courierLocation?: string;
  ratePerPiece: number;
  totalWage: number;
  paidAmount: number;
  note: string;
  recordedBy: string;
  createdAt?: string;
}

// Load / Unload Labor (e.g. 5 BDT per Bosta/Unit, split evenly among participating staff)
export interface LoadUnloadEntry {
  id: string;
  profileId?: string;
  mode: 'load' | 'unload';
  partyName: string;
  materialType: string;
  qty: number;
  ratePerUnit: number;
  totalWage: number;
  paymentMethod: PaymentMethod;
  bankName?: string;
  staffIds: string[];
  staffNames: string[];
  manualHelpers?: string;
  date: string;
  note: string;
  recordedBy: string;
  createdAt: string;
}

// Daily Machine Production (70oz, 40oz, 25oz machines, Shifts & Overtime, Good vs Bad/Cut)
export type ProductionShift = 'day' | 'night' | 'both' | 'sick_leave' | 'custom';

export interface ProductionEntry {
  id: string;
  date: string;
  machineName: string;
  shift: ProductionShift;
  customShiftLabel?: string;
  overtimeMode?: 'none' | 'standard' | 'custom';
  overtimeAmount?: number;
  overtimeNote?: string;
  dieName: string;
  operator1: string;
  operator2: string;
  goodQty: number;
  badQty: number;
  netGoodQty: number;
  linkedProductId?: string;
  syncedToStock?: boolean;
  note: string;
  recordedBy: string;
  createdAt: string;
}

// Daily Khata Cash-In / Owner Deposit / Haolat In
export interface DailyCashInEntry {
  id: string;
  profileId?: string;
  type: 'owner_deposit' | 'haolat_in' | 'other_in';
  partyName: string;
  amount: number;
  paymentMethod: PaymentMethod;
  bankName?: string;
  date: string;
  note: string;
  recordedBy: string;
  createdAt: string;
}

// Return Casing / Damage / Money Less
export interface ReturnDamageEntry {
  id: string;
  customerId?: string;
  partyName: string;
  partyAddress: string;
  partyPhone: string;
  orderCode?: string;
  productId?: string;
  productDescription: string;
  qty: number;
  rate: number;
  totalAmount: number;
  mode: 'money_less' | 'replacement';
  date: string;
  note: string;
  recordedBy: string;
  createdAt: string;
}

// Custom Making Orders (Party/Company Mold or Custom Batch Production Orders)
export interface MakingOrderPayment {
  id: string;
  amount: number;
  paymentMethod: PaymentMethod;
  bankName?: string;
  senderNumber?: string;
  trxId?: string;
  date: string;
  note?: string;
  recordedBy: string;
}

export interface MakingOrder {
  id: string;
  companyName: string;
  address: string;
  phone: string;
  productDescription: string;
  qty: number;
  rate: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  status: 'Pending' | 'In Progress' | 'Completed' | 'Delivered';
  payments: MakingOrderPayment[];
  date: string;
  note?: string;
  recordedBy: string;
  createdAt: string;
}

// Bank Loan Tracker (IDLC / BRAC installments & dates)
export interface BankLoan {
  id: string;
  bankName: string;
  accountNo: string;
  totalLoanAmount: number;
  totalPaid: number;
  monthlyInstallment: number;
  paidInstallments?: number;
  remainingInstallments?: number;
  nextInstallmentDate?: string;
  lastPaidDate?: string;
  note: string;
}

export type CustomSuggestionBucket =
  | 'workshop'
  | 'cnc'
  | 'shaper'
  | 'dice_machine'
  | 'raw_material'
  | 'license_vat'
  | 'general_expense';

export type KhataProfileGroup =
  | 'workshop'
  | 'cnc'
  | 'shaper'
  | 'dice_machine'
  | 'haolat'
  | 'load_unload'
  | 'license_vat'
  | 'utility_bill'
  | 'general_party';

export interface KhataProfile {
  id: string;
  group: KhataProfileGroup;
  name: string;
  phone?: string;
  address?: string;
  specialty?: string;
  defaultAmount?: number;
  openingBalance?: number;
  photoUrl?: string;
  active: boolean;
  note?: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  address: string;
  materialSpecialty?: string;
  photoUrl?: string;
  openingDue?: number;
  active?: boolean;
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
  | 'ডাইশ ও মেশিন'
  | 'ওয়ার্কশপ'
  | 'ওয়ার্কশপ ও গোডাউন'
  | 'লোড-আনলোড মজুরি'
  | 'চা-নাস্তা আপ্যায়ন'
  | 'বিদ্যুৎ বিল'
  | 'ওয়াশা পানি ও গ্যাস বিল'
  | 'ঘর ভাড়া'
  | 'ব্যাংক লোন কিস্তি'
  | 'সাপ্লায়ার বকেয়া পরিশোধ'
  | 'বসের খরচ'
  | 'পরিবহন ও লেবার'
  | 'ফ্যাক্টরি খুচরা ও মেশিন খরচ'
  | 'হাওলাদ ও দেনা পরিশোধ'
  | 'লাইসেন্স ও বাৎসরিক কর'
  | 'অন্যান্য';

export interface Expense {
  id: string;
  profileId?: string;
  profileName?: string;
  category: ExpenseCategory;
  subType?: string;
  title: string;
  amount: number;
  paymentMethod?: PaymentMethod;
  bankName?: string;
  senderNumber?: string;
  trxId?: string;
  date: string;
  note?: string;
  recordedBy: string;
  createdAt?: string;
}

export interface Customer {
  id: string;
  name: string;
  factoryName?: string;
  district?: string;
  upazila?: string;
  phone: string;
  pin?: string;
  address: string;
  defaultZone: DeliveryZone;
  totalOrders: number;
  totalSpent: number;
  bakiBalance: number;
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

export type DeletedEntityType =
  | 'order'
  | 'expense'
  | 'raw_material'
  | 'van_log'
  | 'load_unload'
  | 'production'
  | 'return_damage'
  | 'making_order'
  | 'product'
  | 'baki_txn'
  | 'daily_cash_in'
  | 'staff_ledger'
  | 'stock_movement';

export interface DeletedRecord {
  id: string;
  entityType: DeletedEntityType;
  label: string;
  summary: string;
  data: Record<string, unknown>;
  deletedBy: string;
  deletedRole: UserRole;
  deletedAt: string;
}

export interface UserPermissions {
  canDelete: boolean;
  canViewReports: boolean;
  canManageSettings: boolean;
  canRestoreDeleted: boolean;
  canManageUsers: boolean;
}

export interface TeamAccessMember {
  email: string;
  name: string;
  role: UserRole;
  active: boolean;
  permissions?: UserPermissions;
}

export interface StoreSettings {
  shopName: string;
  shopNameBn: string;
  motto: string;
  tagline: string;
  phone: string;
  managerPhone: string;
  whatsapp: string;
  address: string;
  chawkAddress: string;
  globalDiscountPercent: number;
  freeDeliveryThreshold: number;
  insideDhakaFee: number;
  outsideDhakaFee: number;
  transportBookingFee: number;
  openingCashBalance: number;
  openingBankBalance: number;
  openingPreviousBaki: number;
  openingPreviousSupplierDue: number;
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
