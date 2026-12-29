export const ROLES = ["Super Admin", "Admin", "Manager", "Accountant", "Employee"] as const;
export type Role = (typeof ROLES)[number];

export type ClientStatus = "Active" | "Inactive" | "Suspended";
export type LoanStatus =
  | "Pending"
  | "Under Review"
  | "Approved"
  | "Rejected"
  | "Active"
  | "Completed";
export type Frequency = "Weekly" | "Fortnightly" | "Monthly" | "Quarterly";
export type EmiStatus = "Paid" | "Pending" | "Partially Paid" | "Overdue";
export type TxnType =
  | "EMI Collection"
  | "Loan Disbursement"
  | "Processing Fee"
  | "Income"
  | "Expense";
export type TxnStatus = "Success" | "Pending" | "Failed" | "Reversed";
export type AccountName = "Cash" | "Bank";

export interface Client {
  id: string;
  name: string;
  guardian: string;
  mobile: string;
  altMobile: string;
  email: string;
  dob: string;
  gender: string;
  address: string;
  city: string;
  district: string;
  state: string;
  pin: string;
  occupation: string;
  income: number;
  regDate: string;
  photo: string;
  idType: string;
  idNumber: string;
  status: ClientStatus;
  assignedTo: string;
}

export interface Loan {
  id: string;
  clientId: string;
  type: string;
  amount: number;
  rate: number;
  tenure: number;
  frequency: Frequency;
  fee: number;
  applicationDate: string;
  approvalDate: string;
  disbursementDate: string;
  firstEmiDate: string;
  purpose: string;
  guarantorName: string;
  guarantorMobile: string;
  guarantorRelation: string;
  /** "Completed" is never stored: it follows from every EMI being paid. */
  status: Exclude<LoanStatus, "Completed">;
  remarks: string;
}

export interface Emi {
  id: string;
  loanId: string;
  clientId: string;
  no: number;
  dueDate: string;
  amount: number;
  principal: number;
  interest: number;
  paid: number;
  remaining: number;
  status: EmiStatus;
}

export interface LoanView extends Omit<Loan, "status"> {
  status: LoanStatus;
  clientName: string;
  emis: Emi[];
  emiAmount: number;
  totalInterest: number;
  totalPayable: number;
  paid: number;
  /** Principal and interest still to be collected. Zero until the loan is disbursed. */
  outstanding: number;
  overdue: number;
}

export interface Txn {
  id: string;
  type: TxnType;
  clientId: string;
  loanId: string;
  emiId: string;
  amount: number;
  method: string;
  date: string;
  reference: string;
  status: TxnStatus;
  notes: string;
  createdBy: string;
}

export interface TxnView extends Txn {
  party: string;
  /** Set when the row mirrors an income or expense entry. */
  entryId: string;
  category: string;
}

export interface Attachment {
  name: string;
  sizeKb: number;
}

export interface Entry {
  id: string;
  kind: "Income" | "Expense";
  category: string;
  amount: number;
  date: string;
  method: string;
  party: string;
  description: string;
  attachment: Attachment | null;
}

export interface EntryView extends Entry {
  /** Receipt that produced this entry automatically; empty for manual entries. */
  sourceTxn: string;
}

export interface AccountEntry {
  id: string;
  date: string;
  kind: "Credit" | "Debit" | "Transfer";
  account: AccountName;
  amount: number;
  description: string;
}

export interface LedgerLine {
  key: string;
  date: string;
  account: AccountName;
  particulars: string;
  ref: string;
  inflow: number;
  outflow: number;
  accountEntryId: string;
}

export interface Service {
  id: string;
  name: string;
  category: string;
  description: string;
  eligibility: string;
  maxAmount: number;
  status: "Active" | "Inactive";
}

export type AssignmentStatus = "Requested" | "In Progress" | "Completed" | "Cancelled";
export interface Assignment {
  id: string;
  serviceId: string;
  clientId: string;
  date: string;
  status: AssignmentStatus;
  notes: string;
}

export interface DocumentRec {
  id: string;
  title: string;
  category: string;
  clientId: string;
  loanId: string;
  fileName: string;
  sizeKb: number;
  uploadedAt: string;
  uploadedBy: string;
  /** Small images are kept as a data URL so they can be previewed. */
  data: string;
}

export interface Employee {
  id: string;
  name: string;
  email: string;
  password: string;
  mobile: string;
  address: string;
  joiningDate: string;
  department: string;
  designation: string;
  role: Role;
  status: "Active" | "Inactive";
  reportsTo: string;
  photo: string;
  /** Null means the employee follows the permissions of their role. */
  permissions: string[] | null;
}

export type ActivityKind =
  | "client"
  | "loan"
  | "payment"
  | "employee"
  | "service"
  | "document"
  | "finance"
  | "settings";
export interface Activity {
  id: string;
  at: string;
  userId: string;
  kind: ActivityKind;
  title: string;
  detail: string;
  clientId: string;
  loanId: string;
}

export interface LoanType {
  name: string;
  rate: number;
}

export interface Settings {
  name: string;
  founder: string;
  logo: string;
  address: string;
  phone: string;
  whatsapp: string;
  instagram: string;
  email: string;
  hours: string;
  serviceCategories: string[];
  loanTypes: LoanType[];
  paymentMethods: string[];
  processingFeePct: number;
  defaultFrequency: Frequency;
  graceDays: number;
  reminderDays: number;
}

export interface Db {
  version: number;
  settings: Settings;
  clients: Client[];
  loans: Loan[];
  txns: Txn[];
  entries: Entry[];
  accountEntries: AccountEntry[];
  services: Service[];
  assignments: Assignment[];
  documents: DocumentRec[];
  employees: Employee[];
  activities: Activity[];
  rolePermissions: Record<Role, string[]>;
  readNotifications: Record<string, string[]>;
  counters: Record<CounterKey, number>;
}

export type CounterKey =
  | "client"
  | "loan"
  | "txn"
  | "entry"
  | "account"
  | "service"
  | "assignment"
  | "document"
  | "employee"
  | "activity";

export const GENDERS = ["Female", "Male", "Other"];
export const ID_TYPES = ["Aadhaar Card", "PAN Card", "Voter ID", "Driving Licence", "Ration Card"];
export const FREQUENCIES: Frequency[] = ["Weekly", "Fortnightly", "Monthly", "Quarterly"];
export const INCOME_CATEGORIES = [
  "Loan Processing Fees",
  "Service Charges",
  "Interest Income",
  "Other Income",
];
export const EXPENSE_CATEGORIES = [
  "Employee Salaries",
  "Office Rent",
  "Electricity",
  "Transportation",
  "Administrative Expenses",
  "Other Expenses",
];
export const DOCUMENT_CATEGORIES = [
  "Aadhaar Card",
  "PAN Card",
  "Address Proof",
  "Income Proof",
  "Loan Application",
  "Agreement",
  "Payment Receipt",
  "Other Documents",
];
export const DEPARTMENTS = [
  "Administration",
  "Loans & Recovery",
  "Accounts",
  "Field Operations",
  "Client Services",
];
