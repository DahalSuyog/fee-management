// Shapes of the API responses. Money values arrive as 2-decimal strings
// ("1500.00") and dates as ISO strings.

export type StudentStatus = "ACTIVE" | "INACTIVE";
export type InvoiceStatus = "UNPAID" | "PARTIAL" | "PAID";
export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "CHEQUE" | "ONLINE";

export const INVOICE_STATUSES: InvoiceStatus[] = ["UNPAID", "PARTIAL", "PAID"];
export const PAYMENT_METHODS: PaymentMethod[] = [
  "CASH",
  "BANK_TRANSFER",
  "CHEQUE",
  "ONLINE",
];

export interface Admin {
  id: string;
  name: string;
  email: string;
}

export interface LoginResponse {
  accessToken: string;
  admin: Admin;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface Student {
  id: string;
  studentCode: string;
  firstName: string;
  lastName: string;
  className: string;
  section: string | null;
  guardianName: string;
  guardianPhone: string;
  email: string | null;
  address: string | null;
  status: StudentStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StudentDetail extends Student {
  invoiceSummary: {
    invoiceCount: number;
    totalInvoiced: string;
    totalPaid: string;
    balance: string;
  };
}

export type StudentSummary = Pick<
  Student,
  "id" | "studentCode" | "firstName" | "lastName" | "className" | "section"
>;

export interface StudentInput {
  firstName: string;
  lastName: string;
  className: string;
  section?: string | null;
  guardianName: string;
  guardianPhone: string;
  email?: string | null;
  address?: string | null;
  status?: StudentStatus;
}

export interface FeeCategory {
  id: string;
  name: string;
  description: string | null;
  defaultAmount: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FeeCategoryInput {
  name: string;
  description?: string | null;
  defaultAmount: string;
  isActive?: boolean;
}

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  feeCategoryId: string;
  description: string;
  amount: string;
  feeCategory?: { id: string; name: string };
}

export interface Payment {
  id: string;
  invoiceId: string;
  amount: string;
  method: PaymentMethod;
  reference: string | null;
  paidAt: string;
  note: string | null;
  createdAt: string;
  invoice?: {
    id: string;
    invoiceNumber: string;
    student?: Pick<Student, "id" | "studentCode" | "firstName" | "lastName">;
  };
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  studentId: string;
  issueDate: string;
  dueDate: string;
  totalAmount: string;
  paidAmount: string;
  balance: string;
  status: InvoiceStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  student?: StudentSummary;
}

export interface InvoiceDetail extends Invoice {
  student: StudentSummary;
  items: InvoiceItem[];
  payments: Payment[];
}

export interface InvoiceInput {
  studentId: string;
  issueDate: string;
  dueDate: string;
  notes?: string | null;
  items: { feeCategoryId: string; description?: string; amount?: string }[];
}

export interface PaymentInput {
  amount: string;
  method: PaymentMethod;
  reference?: string | null;
  paidAt?: string;
  note?: string | null;
}

export interface RecordPaymentResponse {
  payment: Payment;
  invoice: Invoice;
}

export interface DashboardStats {
  totalStudents: number;
  activeStudents: number;
  totalInvoiced: string;
  totalCollected: string;
  totalOutstanding: string;
  invoicesByStatus: Record<InvoiceStatus, number>;
  recentPayments: Payment[];
}
