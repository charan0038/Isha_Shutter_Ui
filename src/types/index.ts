export interface UserMenuPrivilege {
  menuId: number;
  menuCode: string;
  menuName: string;
  parentId?: number | null;
  routePath?: string | null;
  iconName?: string | null;
  sortOrder: number;
  canView: boolean;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canPrint: boolean;
}

export interface AuthUser {
  userId: number;
  fullName: string;
  userName: string;
  email?: string | null;
  mobile?: string | null;
  roles: string[];
  menus: UserMenuPrivilege[];
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: AuthUser;
}

export interface BankAccount {
  bankAccountId: number;
  companyId: number;
  bankName: string;
  accountName: string;
  accountNumber: string;
  ifscCode: string;
  branch?: string | null;
  isDefault: boolean;
  isActive: boolean;
}

export interface CompanyProfile {
  companyId: number;
  companyName: string;
  tagline?: string | null;
  gstin?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  stateCode?: string | null;
  pincode?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  logoPath?: string | null;
  signaturePath?: string | null;
  bankAccounts: BankAccount[];
}

export interface Customer {
  customerId: number;
  customerCode: string;
  customerName: string;
  phone: string;
  altPhone?: string | null;
  email?: string | null;
  gstin?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  stateCode?: string | null;
  pincode?: string | null;
  isActive: boolean;
}

export interface Unit {
  unitId: number;
  unitName: string;
}

export interface Item {
  itemId: number;
  itemCode: string;
  itemName: string;
  description?: string | null;
  hsnCode?: string | null;
  unitId: number;
  unitName: string;
  defaultRate: number;
  gstPercent: number;
  isAreaBased: boolean;
  isActive: boolean;
}

export interface TermsTemplate {
  termsId: number;
  title: string;
  docType: 'QUOTATION' | 'INVOICE';
  termsText: string;
  isDefault: boolean;
  isActive: boolean;
}

export interface DocumentSequence {
  sequenceId: number;
  docType: string;
  prefix: string;
  finYear: string;
  lastNumber: number;
}

export interface QuotationItem {
  quotationItemId?: number;
  sNo: number;
  itemId?: number | null;
  material: string;
  size?: string | null;
  sq?: number | null;
  qty: number;
  rate: number;
  gstPercent: number;
  amount: number;
}

export interface QuotationList {
  quotationId: number;
  quotNo: string;
  quotDate: string;
  validUntil?: string | null;
  customerId: number;
  customerName: string;
  customerPhone: string;
  subTotal: number;
  discountAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  roundOff: number;
  totalAmount: number;
  status: string;
  itemCount: number;
}

export interface QuotationDetail {
  quotationId: number;
  quotNo: string;
  quotDate: string;
  validUntil?: string | null;
  customerId: number;
  customer: Customer;
  subTotal: number;
  discountAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  roundOff: number;
  totalAmount: number;
  notes?: string | null;
  status: string;
  items: QuotationItem[];
}

export interface InvoiceItem {
  invoiceItemId?: number;
  sNo: number;
  itemId?: number | null;
  material: string;
  hsnCode?: string | null;
  size?: string | null;
  sq?: number | null;
  qty: number;
  rate: number;
  gstPercent: number;
  amount: number;
}

export interface InvoicePayment {
  paymentId: number;
  invoiceId: number;
  paymentDate: string;
  amount: number;
  paymentMode: 'CASH' | 'UPI' | 'BANK' | 'CHEQUE' | string;
  referenceNo?: string | null;
  paymentType: 'ADVANCE' | 'BALANCE' | string;
  remarks?: string | null;
}

export interface InvoiceList {
  invoiceId: number;
  invoiceNo: string;
  invoiceDate: string;
  dueDate?: string | null;
  quotationId?: number | null;
  quotNo?: string | null;
  customerId: number;
  customerName: string;
  customerPhone: string;
  subTotal: number;
  discountAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  roundOff: number;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  paymentStatus: string;
  status: string;
  itemCount: number;
}

export interface InvoiceDetail {
  invoiceId: number;
  invoiceNo: string;
  invoiceDate: string;
  dueDate?: string | null;
  quotationId?: number | null;
  quotNo?: string | null;
  customerId: number;
  customer: Customer;
  subTotal: number;
  discountAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  roundOff: number;
  totalAmount: number;
  paidAmount: number;
  balanceAmount: number;
  notes?: string | null;
  paymentStatus: string;
  status: string;
  items: InvoiceItem[];
  payments: InvoicePayment[];
}

export interface Role {
  roleId: number;
  roleName: string;
  description?: string | null;
  isActive: boolean;
}

export interface SecurityUser {
  userId: number;
  fullName: string;
  userName: string;
  email?: string | null;
  mobile?: string | null;
  isActive: boolean;
  lastLoginAt?: string | null;
  roleIds: number[];
  roleNames: string[];
}

export interface RolePrivilegeItem {
  menuId: number;
  menuCode: string;
  menuName: string;
  canView: boolean;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canPrint: boolean;
}

export interface AuditLog {
  auditId: number;
  userId?: number | null;
  userName?: string | null;
  action: string;
  tableName?: string | null;
  recordId?: string | null;
  details?: string | null;
  createdAt: string;
}

export interface DashboardSummary {
  totalInvoicedThisMonth: number;
  totalCollectedThisMonth: number;
  totalOutstandingBalance: number;
  activeInvoicesCount: number;
  openQuotationsCount: number;
  totalCustomersCount: number;
  recentInvoices: InvoiceList[];
  recentQuotations: QuotationList[];
  monthlyRevenue: { month: string; invoiced: number; collected: number; quoted?: number }[];
  totalItemsCount?: number;
  totalQuotedThisMonth?: number;
}
