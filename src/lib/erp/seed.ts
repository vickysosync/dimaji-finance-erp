import { buildSchedule } from "./calc";
import { addDays, addMonths, daysBetween, monthKey } from "./format";
import { DEFAULT_ROLE_PERMISSIONS } from "./permissions";
import type {
  Activity,
  Client,
  Db,
  DocumentRec,
  Employee,
  Entry,
  Frequency,
  Loan,
  Settings,
  Txn,
} from "./types";

export const DB_VERSION = 1;

/* Every person, number and address below is fictional demo data. */

export const DEFAULT_SETTINGS: Settings = {
  name: "Dimaji Welfare Foundation",
  founder: "Jagdish Mudevar",
  logo: "",
  address: "Office address (demo), Kolhapur, Maharashtra 416001",
  phone: "+91 00000 00000",
  whatsapp: "+91 00000 00000",
  instagram: "dimajiwelfarefoundation",
  email: "contact@dimaji.example",
  hours: "Monday to Saturday, 10:00 am to 6:00 pm",
  serviceCategories: [
    "Personal Financial Assistance",
    "Small Business Financial Assistance",
    "Microfinance Services",
    "Community Financial Support",
    "Emergency Financial Assistance",
  ],
  loanTypes: [
    { name: "Personal Loan", rate: 16 },
    { name: "Small Business Loan", rate: 15 },
    { name: "Microfinance Loan", rate: 18 },
    { name: "Education Loan", rate: 12 },
    { name: "Emergency Loan", rate: 14 },
  ],
  paymentMethods: ["Cash", "UPI", "Bank Transfer", "Cheque", "Other"],
  processingFeePct: 2,
  defaultFrequency: "Monthly",
  graceDays: 0,
  reminderDays: 7,
};

export const DEFAULT_SERVICES: Db["services"] = [
  {
    id: "SRV-01",
    name: "Personal Financial Assistance",
    category: "Personal Financial Assistance",
    description:
      "Loans for household needs such as medical bills, home repairs and family occasions, repaid in monthly instalments.",
    eligibility: "Age 21 to 60, monthly income of ₹12,000 or more, one guarantor.",
    maxAmount: 200000,
    status: "Active",
  },
  {
    id: "SRV-02",
    name: "Small Business Financial Assistance",
    category: "Small Business Financial Assistance",
    description:
      "Working capital and equipment finance for shops, workshops and home-run businesses across Kolhapur district.",
    eligibility: "Business running for at least one year, shop licence or Udyam registration.",
    maxAmount: 500000,
    status: "Active",
  },
  {
    id: "SRV-03",
    name: "Microfinance Services",
    category: "Microfinance Services",
    description:
      "Small loans with weekly or fortnightly instalments for self-help groups, vendors and first-time borrowers.",
    eligibility: "Aadhaar and address proof, group or individual guarantor.",
    maxAmount: 75000,
    status: "Active",
  },
  {
    id: "SRV-04",
    name: "Community Financial Support",
    category: "Community Financial Support",
    description:
      "Education support and savings guidance for families, run with local groups and village committees.",
    eligibility: "Resident of Kolhapur district, reviewed by the foundation.",
    maxAmount: 150000,
    status: "Active",
  },
  {
    id: "SRV-05",
    name: "Emergency Financial Assistance",
    category: "Emergency Financial Assistance",
    description: "Fast review for medical emergencies, flood damage and sudden loss of income.",
    eligibility: "Proof of the emergency, existing client or one guarantor.",
    maxAmount: 100000,
    status: "Active",
  },
];

type ClientSeed = [
  name: string,
  guardian: string,
  gender: string,
  address: string,
  city: string,
  pin: string,
  occupation: string,
  income: number,
  dob: string,
  registeredMonthsAgo: number,
  assignedTo: string,
  status?: Client["status"],
];

const CLIENTS: ClientSeed[] = [
  [
    "Sunita Ramesh Patil",
    "Ramesh Patil",
    "Female",
    "12, Rajarampuri 5th Lane",
    "Kolhapur",
    "416008",
    "Tailoring shop owner",
    28000,
    "1981-04-16",
    13,
    "EMP-105",
  ],
  [
    "Mahesh Vasant Jadhav",
    "Vasant Jadhav",
    "Male",
    "Near Laxmipuri Market",
    "Kolhapur",
    "416002",
    "Grocery store owner",
    42000,
    "1978-11-02",
    12,
    "EMP-105",
  ],
  [
    "Shubhangi Anil Chougule",
    "Anil Chougule",
    "Female",
    "Plot 7, Tarabai Park",
    "Kolhapur",
    "416003",
    "Beauty parlour owner",
    31000,
    "1987-07-21",
    12,
    "EMP-106",
  ],
  [
    "Dattatray Ganpati Mane",
    "Ganpati Mane",
    "Male",
    "Main Road, Kagal",
    "Kagal",
    "416216",
    "Dairy farmer",
    36000,
    "1974-01-30",
    11,
    "EMP-105",
  ],
  [
    "Vaishali Suresh Kamble",
    "Suresh Kamble",
    "Female",
    "Subhash Nagar",
    "Kolhapur",
    "416012",
    "Chappal artisan",
    19000,
    "1985-09-12",
    11,
    "EMP-105",
  ],
  [
    "Prakash Bhimrao Shinde",
    "Bhimrao Shinde",
    "Male",
    "Shahupuri 2nd Lane",
    "Kolhapur",
    "416001",
    "Auto rickshaw driver",
    24000,
    "1980-03-08",
    10,
    "EMP-106",
  ],
  [
    "Rekha Dilip Desai",
    "Dilip Desai",
    "Female",
    "Ichalkaranji Road, Hatkanangale",
    "Hatkanangale",
    "416109",
    "Self-help group leader",
    21000,
    "1983-12-19",
    9,
    "EMP-105",
  ],
  [
    "Santosh Maruti Powar",
    "Maruti Powar",
    "Male",
    "Shiroli MIDC",
    "Shiroli",
    "416122",
    "Foundry workshop owner",
    65000,
    "1976-06-25",
    9,
    "EMP-106",
  ],
  [
    "Ashwini Rajendra Kulkarni",
    "Rajendra Kulkarni",
    "Female",
    "Nagala Park",
    "Kolhapur",
    "416003",
    "School teacher",
    38000,
    "1990-02-14",
    8,
    "EMP-106",
  ],
  [
    "Imran Yusuf Mulla",
    "Yusuf Mulla",
    "Male",
    "Bindu Chowk",
    "Kolhapur",
    "416002",
    "Mobile repair shop owner",
    33000,
    "1988-10-05",
    7,
    "EMP-105",
  ],
  [
    "Savita Tanaji Salokhe",
    "Tanaji Salokhe",
    "Female",
    "Phulewadi Ring Road",
    "Kolhapur",
    "416010",
    "Vegetable vendor",
    16500,
    "1979-08-28",
    7,
    "EMP-105",
  ],
  [
    "Nitin Baburao Gaikwad",
    "Baburao Gaikwad",
    "Male",
    "Jaysingpur Station Road",
    "Jaysingpur",
    "416101",
    "Textile trader",
    54000,
    "1982-05-17",
    6,
    "EMP-106",
  ],
  [
    "Pooja Sagar Nikam",
    "Sagar Nikam",
    "Female",
    "Kalamba Main Road",
    "Kolhapur",
    "416007",
    "Nursing student",
    14000,
    "2001-01-09",
    5,
    "EMP-106",
  ],
  [
    "Ravindra Shankar Bhosale",
    "Shankar Bhosale",
    "Male",
    "Panhala Fort Road",
    "Panhala",
    "416201",
    "Homestay owner",
    47000,
    "1977-03-03",
    5,
    "EMP-105",
  ],
  [
    "Manisha Vijay Sutar",
    "Vijay Sutar",
    "Female",
    "Gandhinagar Market",
    "Kolhapur",
    "416119",
    "Saree retailer",
    39000,
    "1986-11-23",
    4,
    "EMP-106",
  ],
  [
    "Kiran Ashok Lohar",
    "Ashok Lohar",
    "Male",
    "Gokul Shirgaon",
    "Kolhapur",
    "416234",
    "Welding contractor",
    30000,
    "1991-07-07",
    2,
    "EMP-105",
  ],
  [
    "Archana Balasaheb Patole",
    "Balasaheb Patole",
    "Female",
    "Mangalwar Peth",
    "Kolhapur",
    "416012",
    "Home food business",
    22000,
    "1984-04-01",
    1,
    "EMP-106",
  ],
  [
    "Sachin Pandurang Khot",
    "Pandurang Khot",
    "Male",
    "Gadhinglaj Naka",
    "Gadhinglaj",
    "416502",
    "Sugarcane farmer",
    34000,
    "1979-12-12",
    0,
    "EMP-105",
  ],
  [
    "Jyoti Mohan Ghatge",
    "Mohan Ghatge",
    "Female",
    "Ruikar Colony",
    "Kolhapur",
    "416005",
    "Accounts clerk",
    26000,
    "1993-06-30",
    10,
    "EMP-106",
    "Inactive",
  ],
];

interface LoanSeed {
  client: number;
  type: string;
  amount: number;
  rate: number;
  tenure: number;
  freq: Frequency;
  /** Months since the first EMI fell due. */
  age: number;
  /** Days from today to this month's (or week's) EMI. */
  offset: number;
  /** Latest due EMIs left unpaid, and what was paid towards the oldest of them. */
  missed?: number;
  partial?: number;
  paysToday?: boolean;
  purpose: string;
  guarantor: [string, string];
  method: string;
}

const LOANS: LoanSeed[] = [
  {
    client: 1,
    type: "Small Business Loan",
    amount: 150000,
    rate: 15,
    tenure: 18,
    freq: "Monthly",
    age: 11,
    offset: 0,
    purpose: "Two industrial sewing machines",
    guarantor: ["Ramesh Patil", "Husband"],
    method: "UPI",
  },
  {
    client: 2,
    type: "Small Business Loan",
    amount: 300000,
    rate: 15,
    tenure: 24,
    freq: "Monthly",
    age: 10,
    offset: 3,
    purpose: "Shop renovation and stock",
    guarantor: ["Nilesh Jadhav", "Brother"],
    method: "Bank Transfer",
  },
  {
    client: 3,
    type: "Personal Loan",
    amount: 80000,
    rate: 16,
    tenure: 10,
    freq: "Monthly",
    age: 9,
    offset: -6,
    purpose: "Parlour chairs and equipment",
    guarantor: ["Anil Chougule", "Husband"],
    method: "UPI",
  },
  {
    client: 4,
    type: "Small Business Loan",
    amount: 250000,
    rate: 15,
    tenure: 24,
    freq: "Monthly",
    age: 9,
    offset: -11,
    missed: 1,
    purpose: "Three milch buffaloes",
    guarantor: ["Suresh Mane", "Brother"],
    method: "Cash",
  },
  {
    client: 5,
    type: "Microfinance Loan",
    amount: 40000,
    rate: 18,
    tenure: 12,
    freq: "Weekly",
    age: 6,
    offset: 0,
    paysToday: true,
    purpose: "Leather stock for chappals",
    guarantor: ["Suresh Kamble", "Husband"],
    method: "Cash",
  },
  {
    client: 6,
    type: "Personal Loan",
    amount: 120000,
    rate: 16,
    tenure: 18,
    freq: "Monthly",
    age: 8,
    offset: -4,
    missed: 2,
    partial: 3000,
    purpose: "Rickshaw engine and permit",
    guarantor: ["Deepak Shinde", "Brother"],
    method: "UPI",
  },
  {
    client: 7,
    type: "Microfinance Loan",
    amount: 60000,
    rate: 18,
    tenure: 12,
    freq: "Fortnightly",
    age: 5,
    offset: 2,
    purpose: "Papad unit for the self-help group",
    guarantor: ["Dilip Desai", "Husband"],
    method: "Cash",
  },
  {
    client: 8,
    type: "Small Business Loan",
    amount: 500000,
    rate: 14,
    tenure: 36,
    freq: "Monthly",
    age: 7,
    offset: 5,
    purpose: "Moulding machine for the foundry",
    guarantor: ["Amol Powar", "Son"],
    method: "Bank Transfer",
  },
  {
    client: 9,
    type: "Education Loan",
    amount: 100000,
    rate: 12,
    tenure: 24,
    freq: "Monthly",
    age: 6,
    offset: 0,
    paysToday: true,
    purpose: "B.Ed. course fees",
    guarantor: ["Rajendra Kulkarni", "Father"],
    method: "UPI",
  },
  {
    client: 10,
    type: "Small Business Loan",
    amount: 175000,
    rate: 15,
    tenure: 18,
    freq: "Monthly",
    age: 6,
    offset: -9,
    purpose: "Spare parts and display counter",
    guarantor: ["Salim Mulla", "Brother"],
    method: "UPI",
  },
  {
    client: 11,
    type: "Microfinance Loan",
    amount: 30000,
    rate: 18,
    tenure: 6,
    freq: "Weekly",
    age: 3,
    offset: 1,
    missed: 1,
    partial: 700,
    purpose: "Vegetable cart and weighing scale",
    guarantor: ["Tanaji Salokhe", "Husband"],
    method: "Cash",
  },
  {
    client: 12,
    type: "Small Business Loan",
    amount: 400000,
    rate: 15,
    tenure: 30,
    freq: "Monthly",
    age: 5,
    offset: 6,
    purpose: "Powerloom fabric stock",
    guarantor: ["Vikas Gaikwad", "Brother"],
    method: "Cheque",
  },
  {
    client: 14,
    type: "Small Business Loan",
    amount: 350000,
    rate: 14,
    tenure: 24,
    freq: "Monthly",
    age: 3,
    offset: -2,
    missed: 1,
    purpose: "Two guest rooms at Panhala",
    guarantor: ["Sunil Bhosale", "Cousin"],
    method: "Bank Transfer",
  },
  {
    client: 15,
    type: "Small Business Loan",
    amount: 200000,
    rate: 15,
    tenure: 18,
    freq: "Monthly",
    age: 2,
    offset: 12,
    purpose: "Festival season saree stock",
    guarantor: ["Vijay Sutar", "Husband"],
    method: "UPI",
  },
];

function reference(method: string, n: number): string {
  if (method === "Cash") return "";
  if (method === "UPI") return `4${String(38200000000 + n * 7919331).slice(0, 11)}`;
  if (method === "Cheque") return `CHQ ${String(204100 + n)}`;
  return `NEFT${String(52600000 + n * 3571)}`;
}

/** Builds the demo book around the given day so that today, upcoming and overdue EMIs exist. */
export function createSeed(today: string): Db {
  const mobile = (n: number) => `9${String(822014375 + n * 7345117).slice(-9)}`;

  const clients: Client[] = CLIENTS.map((c, i) => {
    const first = (c[0].split(" ")[0] ?? "client").toLowerCase();
    return {
      id: `CL-${1001 + i}`,
      name: c[0],
      guardian: c[1],
      mobile: mobile(i),
      altMobile: i % 3 === 0 ? mobile(i + 40) : "",
      email: i % 4 === 3 ? "" : `${first}.${1001 + i}@example.com`,
      dob: c[8],
      gender: c[2],
      address: c[3],
      city: c[4],
      district: "Kolhapur",
      state: "Maharashtra",
      pin: c[5],
      occupation: c[6],
      income: c[7],
      regDate: c[9] === 0 ? addDays(today, -1) : addDays(addMonths(today, -c[9]), -((i * 3) % 9)),
      photo: "",
      idType: i % 5 === 4 ? "Voter ID" : "Aadhaar Card",
      idNumber: i % 5 === 4 ? `XXXXXX${4120 + i * 37}` : `XXXX XXXX ${4120 + i * 37}`,
      status: c[11] ?? "Active",
      assignedTo: c[10],
    };
  });

  const loans: Loan[] = [];
  const raw: Omit<Txn, "id">[] = [];

  LOANS.forEach((s, i) => {
    const thisDue = addDays(today, s.offset);
    const firstEmiDate =
      s.freq === "Monthly"
        ? addMonths(thisDue, -s.age)
        : addDays(
            thisDue,
            -Math.round((s.age * 30) / (s.freq === "Weekly" ? 7 : 14)) *
              (s.freq === "Weekly" ? 7 : 14),
          );
    const disbursementDate =
      s.freq === "Monthly"
        ? addMonths(firstEmiDate, -1)
        : addDays(firstEmiDate, s.freq === "Weekly" ? -7 : -14);
    const loan: Loan = {
      id: `LN-${2001 + i}`,
      clientId: `CL-${1000 + s.client}`,
      type: s.type,
      amount: s.amount,
      rate: s.rate,
      tenure: s.tenure,
      frequency: s.freq,
      fee: Math.round(s.amount * 0.02),
      applicationDate: addDays(disbursementDate, -9),
      approvalDate: addDays(disbursementDate, -3),
      disbursementDate,
      firstEmiDate,
      purpose: s.purpose,
      guarantorName: s.guarantor[0],
      guarantorRelation: s.guarantor[1],
      guarantorMobile: mobile(60 + i),
      status: "Active",
      remarks: "",
    };
    loans.push(loan);
    const base = { clientId: loan.clientId, loanId: loan.id, status: "Success" as const };
    raw.push({
      ...base,
      type: "Loan Disbursement",
      emiId: "",
      amount: loan.amount,
      method: "Bank Transfer",
      date: disbursementDate,
      reference: `NEFT${70010000 + i * 911}`,
      notes: "",
      createdBy: "EMP-102",
    });
    raw.push({
      ...base,
      type: "Processing Fee",
      emiId: "",
      amount: loan.fee,
      method: s.method === "Cheque" ? "Bank Transfer" : s.method,
      date: disbursementDate,
      reference: reference(s.method, i + 3),
      notes: "",
      createdBy: "EMP-104",
    });

    const due = buildSchedule(loan).filter(
      (r) => r.dueDate < today || (r.dueDate === today && s.paysToday),
    );
    const paidCount = due.length - (s.missed ?? 0);
    due.forEach((row, k) => {
      const isPartial = k === paidCount && s.partial;
      if (k >= paidCount && !isPartial) return;
      const lag = (i * 5 + k * 3) % 4 === 0 ? 2 : 0;
      const date = addDays(row.dueDate, daysBetween(row.dueDate, today) >= lag ? lag : 0);
      // Regular payers still switch between methods now and then.
      const method = (i + k) % 6 === 5 ? (s.method === "Cash" ? "UPI" : "Cash") : s.method;
      raw.push({
        ...base,
        type: "EMI Collection",
        emiId: `${loan.id}-${String(row.no).padStart(2, "0")}`,
        amount: isPartial ? (s.partial ?? 0) : row.amount,
        method,
        date,
        reference: reference(method, i * 31 + k),
        notes: isPartial ? "Part payment, balance promised next week" : "",
        createdBy: CLIENTS[s.client - 1]?.[10] ?? "EMP-105",
      });
    });
  });

  const lateRickshaw = `LN-2006-${String(8).padStart(2, "0")}`;
  raw.push(
    {
      type: "EMI Collection",
      clientId: "CL-1006",
      loanId: "LN-2006",
      emiId: lateRickshaw,
      amount: 3000,
      method: "UPI",
      date: addDays(today, -3),
      reference: reference("UPI", 901),
      status: "Failed",
      notes: "Bank server did not respond",
      createdBy: "EMP-106",
    },
    {
      type: "EMI Collection",
      clientId: "CL-1014",
      loanId: "LN-2013",
      emiId: "LN-2013-04",
      amount: 16805,
      method: "Cheque",
      date: addDays(today, -1),
      reference: "CHQ 204388",
      status: "Pending",
      notes: "Cheque deposited, awaiting clearance",
      createdBy: "EMP-105",
    },
  );

  // Applications at every earlier stage of the process.
  const open: [
    number,
    string,
    number,
    number,
    number,
    Loan["status"],
    number,
    string,
    [string, string],
  ][] = [
    [
      13,
      "Education Loan",
      90000,
      12,
      24,
      "Approved",
      8,
      "Final year nursing fees",
      ["Sagar Nikam", "Brother"],
    ],
    [
      16,
      "Small Business Loan",
      125000,
      15,
      18,
      "Under Review",
      5,
      "Welding generator",
      ["Ashok Lohar", "Father"],
    ],
    [
      17,
      "Microfinance Loan",
      45000,
      18,
      12,
      "Pending",
      2,
      "Commercial oven for food orders",
      ["Balasaheb Patole", "Husband"],
    ],
    [
      18,
      "Emergency Loan",
      60000,
      14,
      12,
      "Pending",
      1,
      "Borewell repair before the crop dries",
      ["Ganesh Khot", "Brother"],
    ],
    [
      19,
      "Personal Loan",
      150000,
      16,
      24,
      "Rejected",
      40,
      "Two-wheeler purchase",
      ["Mohan Ghatge", "Father"],
    ],
  ];
  open.forEach(([client, type, amount, rate, tenure, status, ago, purpose, g], i) => {
    const n = LOANS.length + i;
    loans.push({
      id: `LN-${2001 + n}`,
      clientId: `CL-${1000 + client}`,
      type,
      amount,
      rate,
      tenure,
      frequency: "Monthly",
      fee: Math.round(amount * 0.02),
      applicationDate: addDays(today, -ago),
      approvalDate: status === "Approved" ? addDays(today, -1) : "",
      disbursementDate: "",
      firstEmiDate: "",
      purpose,
      guarantorName: g[0],
      guarantorRelation: g[1],
      guarantorMobile: mobile(80 + i),
      status,
      remarks: status === "Rejected" ? "Income proof does not support the requested EMI" : "",
    });
  });

  const txns: Txn[] = raw
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t, i) => ({ ...t, id: `TXN-${10001 + i}` }));

  const entries: Omit<Entry, "id">[] = [];
  const thisMonth = `${monthKey(today)}-01`;
  const monthly: [number, Entry["kind"], string, number, number, string, string, string][] = [
    [1, "Expense", "Office Rent", 12000, 0, "Bank Transfer", "Shri Datta Estates", "Office rent"],
    [
      5,
      "Expense",
      "Employee Salaries",
      64000,
      1500,
      "Bank Transfer",
      "Staff payroll",
      "Monthly staff salaries",
    ],
    [
      8,
      "Income",
      "Service Charges",
      41000,
      2600,
      "Bank Transfer",
      "Client service desk",
      "Documentation and advisory charges",
    ],
    [11, "Expense", "Electricity", 2850, 140, "UPI", "MSEDCL", "Office electricity bill"],
    [
      15,
      "Income",
      "Other Income",
      30000,
      900,
      "Bank Transfer",
      "Community partners",
      "Programme support received",
    ],
    [
      19,
      "Expense",
      "Transportation",
      4600,
      210,
      "Cash",
      "Field team",
      "Fuel and travel for field visits",
    ],
    [
      23,
      "Expense",
      "Administrative Expenses",
      5400,
      180,
      "UPI",
      "Shahu Stationers",
      "Stationery, internet and phone",
    ],
  ];
  for (let back = 11; back >= 0; back--) {
    monthly.forEach(([day, kind, category, amount, growth, method, party, description], k) => {
      const date = addDays(addMonths(thisMonth, -back), day - 1);
      if (date > today) return;
      const wobble = ((back * 7 + k * 5) % 6) * Math.round(growth / 2);
      entries.push({
        kind,
        category,
        amount: amount + (11 - back) * growth + wobble,
        date,
        method,
        party,
        description,
        attachment:
          category === "Electricity" || category === "Office Rent"
            ? {
                name: `${category.toLowerCase().replace(" ", "-")}-${monthKey(date)}.pdf`,
                sizeKb: 148 + back * 6,
              }
            : null,
      });
    });
  }
  entries.push({
    kind: "Expense",
    category: "Other Expenses",
    amount: 8200,
    date: addDays(today, -34),
    method: "Cash",
    party: "Rajarshi Hall",
    description: "Financial literacy camp for self-help groups",
    attachment: { name: "camp-hall-bill.pdf", sizeKb: 96 },
  });
  const datedEntries: Entry[] = entries
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e, i) => ({ ...e, id: `IE-${3001 + i}` }));

  const employee = (
    id: number,
    name: string,
    email: string,
    password: string,
    role: Employee["role"],
    department: string,
    designation: string,
    reportsTo: string,
    joinedMonthsAgo: number,
    address: string,
    status: Employee["status"] = "Active",
  ): Employee => ({
    id: `EMP-${id}`,
    name,
    email,
    password,
    mobile: mobile(id),
    address,
    joiningDate: addMonths(today, -joinedMonthsAgo),
    department,
    designation,
    role,
    status,
    reportsTo,
    photo: "",
    permissions: null,
  });
  const employees: Employee[] = [
    employee(
      101,
      "Jagdish Mudevar",
      "superadmin@dimaji.com",
      "Super@123",
      "Super Admin",
      "Administration",
      "Founder",
      "",
      38,
      "Kolhapur",
    ),
    employee(
      102,
      "Sneha Vilas Kadam",
      "admin@dimaji.com",
      "Admin@123",
      "Admin",
      "Administration",
      "Operations Head",
      "EMP-101",
      30,
      "Rajarampuri, Kolhapur",
    ),
    employee(
      103,
      "Amit Prataprao Ghorpade",
      "manager@dimaji.com",
      "Manager@123",
      "Manager",
      "Loans & Recovery",
      "Branch Manager",
      "EMP-102",
      24,
      "Shahupuri, Kolhapur",
    ),
    employee(
      104,
      "Priyanka Sanjay Joshi",
      "accountant@dimaji.com",
      "Accountant@123",
      "Accountant",
      "Accounts",
      "Senior Accountant",
      "EMP-102",
      20,
      "Mangalwar Peth, Kolhapur",
    ),
    employee(
      105,
      "Rohit Dinkar Sawant",
      "employee@dimaji.com",
      "Employee@123",
      "Employee",
      "Field Operations",
      "Field Officer",
      "EMP-103",
      16,
      "Kasba Bawada, Kolhapur",
    ),
    employee(
      106,
      "Komal Arun Yadav",
      "komal@dimaji.com",
      "Employee@123",
      "Employee",
      "Field Operations",
      "Field Officer",
      "EMP-103",
      11,
      "Uchgaon, Kolhapur",
    ),
    employee(
      107,
      "Tejas Mohan Naik",
      "tejas@dimaji.com",
      "Employee@123",
      "Employee",
      "Client Services",
      "Front Desk Executive",
      "EMP-102",
      14,
      "Kalamba, Kolhapur",
      "Inactive",
    ),
  ];

  const documents: Omit<DocumentRec, "id">[] = [];
  const doc = (
    title: string,
    category: string,
    clientNo: number,
    loanId: string,
    file: string,
    sizeKb: number,
    ago: number,
  ) =>
    documents.push({
      title,
      category,
      clientId: `CL-${1000 + clientNo}`,
      loanId,
      fileName: file,
      sizeKb,
      uploadedAt: addDays(today, -ago),
      uploadedBy: ago % 2 ? "EMP-105" : "EMP-106",
      data: "",
    });
  doc("Aadhaar card, front and back", "Aadhaar Card", 1, "", "sunita-aadhaar.pdf", 412, 368);
  doc("Loan agreement signed", "Agreement", 1, "LN-2001", "ln-2001-agreement.pdf", 684, 364);
  doc("Shop licence", "Income Proof", 2, "LN-2002", "jadhav-shop-licence.pdf", 298, 340);
  doc("PAN card", "PAN Card", 2, "", "mahesh-pan.jpg", 187, 339);
  doc("Electricity bill", "Address Proof", 4, "", "mane-light-bill.pdf", 156, 301);
  doc("Loan agreement signed", "Agreement", 5, "LN-2005", "ln-2005-agreement.pdf", 655, 190);
  doc(
    "Self-help group resolution",
    "Other Documents",
    7,
    "LN-2007",
    "shg-resolution.pdf",
    233,
    163,
  );
  doc("GST returns, last two quarters", "Income Proof", 8, "LN-2008", "powar-gst.pdf", 905, 240);
  doc("College fee structure", "Loan Application", 13, "LN-2015", "nursing-fees.pdf", 342, 8);
  doc("Bank statement, six months", "Income Proof", 16, "LN-2016", "lohar-statement.pdf", 1240, 5);
  doc("Aadhaar card", "Aadhaar Card", 17, "", "archana-aadhaar.pdf", 398, 3);
  doc("Loan application form", "Loan Application", 18, "LN-2018", "khot-application.pdf", 276, 1);

  const stamp = (daysAgo: number, time: string) =>
    new Date(`${addDays(today, -daysAgo)}T${time}:00`).toISOString();
  const activities: Activity[] = [
    [
      "EMP-105",
      "client",
      "New client registered",
      "Sachin Pandurang Khot (CL-1018)",
      "CL-1018",
      "",
      1,
      "11:20",
    ],
    [
      "EMP-105",
      "loan",
      "Loan application received",
      "LN-2018 for ₹60,000, Sachin Pandurang Khot",
      "CL-1018",
      "LN-2018",
      1,
      "11:52",
    ],
    [
      "EMP-103",
      "loan",
      "Loan approved",
      "LN-2015 for ₹90,000, Pooja Sagar Nikam",
      "CL-1013",
      "LN-2015",
      1,
      "15:10",
    ],
    [
      "EMP-105",
      "payment",
      "Cheque received",
      "₹16,805 from Ravindra Shankar Bhosale, awaiting clearance",
      "CL-1014",
      "LN-2013",
      1,
      "16:35",
    ],
    [
      "EMP-106",
      "loan",
      "Loan application received",
      "LN-2017 for ₹45,000, Archana Balasaheb Patole",
      "CL-1017",
      "LN-2017",
      2,
      "12:05",
    ],
    [
      "EMP-103",
      "loan",
      "Loan under review",
      "LN-2016 for ₹1,25,000, Kiran Ashok Lohar",
      "CL-1016",
      "LN-2016",
      4,
      "10:40",
    ],
    [
      "EMP-102",
      "employee",
      "Employee deactivated",
      "Tejas Mohan Naik (EMP-107)",
      "",
      "",
      6,
      "17:30",
    ],
    [
      "EMP-106",
      "document",
      "Document uploaded",
      "College fee structure, Pooja Sagar Nikam",
      "CL-1013",
      "LN-2015",
      8,
      "13:15",
    ],
    ["EMP-104", "finance", "Expense recorded", "Monthly staff salaries", "", "", 24, "11:00"],
    [
      "EMP-106",
      "client",
      "New client registered",
      "Archana Balasaheb Patole (CL-1017)",
      "CL-1017",
      "",
      31,
      "12:45",
    ],
  ].map((a, i) => ({
    id: `ACT-${9000 - i}`,
    userId: String(a[0]),
    kind: a[1] as Activity["kind"],
    title: String(a[2]),
    detail: String(a[3]),
    clientId: String(a[4]),
    loanId: String(a[5]),
    at: stamp(Number(a[6]), String(a[7])),
  }));

  const opening = addMonths(thisMonth, -14);
  return {
    version: DB_VERSION,
    settings: structuredClone(DEFAULT_SETTINGS),
    clients,
    loans,
    txns,
    entries: datedEntries,
    accountEntries: [
      {
        id: "AC-4001",
        date: opening,
        kind: "Credit",
        account: "Bank",
        amount: 3200000,
        description: "Opening balance, foundation corpus",
      },
      {
        id: "AC-4002",
        date: opening,
        kind: "Credit",
        account: "Cash",
        amount: 60000,
        description: "Opening cash in hand",
      },
      {
        id: "AC-4003",
        date: addDays(today, -62),
        kind: "Transfer",
        account: "Cash",
        amount: 75000,
        description: "Cash deposited to bank",
      },
      {
        id: "AC-4004",
        date: addDays(today, -21),
        kind: "Transfer",
        account: "Cash",
        amount: 50000,
        description: "Cash deposited to bank",
      },
      {
        id: "AC-4005",
        date: addDays(today, -12),
        kind: "Debit",
        account: "Bank",
        amount: 590,
        description: "Bank charges",
      },
    ],
    services: structuredClone(DEFAULT_SERVICES),
    assignments: [
      ["SRV-02", 1, 368, "Completed", "Loan LN-2001 sanctioned"],
      ["SRV-02", 2, 340, "Completed", "Loan LN-2002 sanctioned"],
      ["SRV-03", 5, 195, "Completed", "Weekly instalments suited to daily sales"],
      ["SRV-03", 7, 168, "In Progress", "Group savings review every quarter"],
      ["SRV-04", 9, 210, "In Progress", "Education support, second year"],
      ["SRV-04", 13, 9, "In Progress", "College documents verified"],
      ["SRV-03", 17, 2, "Requested", "First-time borrower"],
      ["SRV-05", 18, 1, "Requested", "Crop at risk, asked for a quick decision"],
    ].map((a, i) => ({
      id: `SA-${501 + i}`,
      serviceId: String(a[0]),
      clientId: `CL-${1000 + Number(a[1])}`,
      date: addDays(today, -Number(a[2])),
      status: a[3] as Db["assignments"][number]["status"],
      notes: String(a[4]),
    })),
    documents: documents.map((d, i) => ({ ...d, id: `DOC-${701 + i}` })),
    employees,
    activities,
    rolePermissions: structuredClone(DEFAULT_ROLE_PERMISSIONS),
    readNotifications: {},
    counters: {
      client: 1000 + clients.length,
      loan: 2000 + loans.length,
      txn: 10000 + txns.length,
      entry: 3000 + datedEntries.length,
      account: 4005,
      service: 5,
      assignment: 508,
      document: 700 + documents.length,
      employee: 107,
      activity: 9000,
    },
  };
}
