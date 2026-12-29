# Dimaji Finance ERP

# SOFTWARE DEVELOPMENT ASSIGNMENT
## DIMAJI WELFARE FOUNDATION – KOHLAPUR

**Founder:** Jagdish Mudevar

**Project:** All-in-One Financial Management ERP Software Demo

### 1. PROJECT OBJECTIVE

Develop a premium, professional, fully interactive ERP-style Financial Management Software Demo for DIMAJI WELFARE FOUNDATION, Kolhapur.

This must NOT be a normal business portfolio website or a simple landing page.

The primary objective is to develop an internal business management ERP system where administrators and employees can manage clients, financial services, loans, EMI collections, transactions, expenses, documents, accounts, and daily operations from one centralized dashboard.

The software should look and function like a professional financial management ERP application.

### 2. STRICT TECHNOLOGY REQUIREMENTS

Use ONLY:

- React.js
- Vite
- Tailwind CSS
- React built-in capabilities

IMPORTANT:
- No additional UI libraries.
- No component libraries.
- No external CSS frameworks.
- No backend.
- No database.
- No Firebase.
- No Supabase.
- No MongoDB.
- No API integration.
- No unnecessary dependencies.
- Use realistic Mock Data throughout the application.
- All demo operations should work on the frontend using React state.
- Use localStorage for demo data persistence where appropriate.

Do not introduce Next.js or any other technology.

### 3. DESIGN DIRECTION AND COLOR PALETTE

Create a premium financial ERP interface.

Suggested brand colors:

- Primary Navy: #142D4E
- Secondary Blue: #245B91
- Accent Teal: #13A89E
- Background: #F4F7FB
- Card Background: #FFFFFF
- Main Text: #172B4D
- Secondary Text: #64748B
- Success: #16A36A
- Warning: #F59E0B
- Danger: #DC4545

Design should communicate financial trust, transparency, security, and professionalism.

UI/UX requirements:
- Premium modern SaaS ERP design.
- Smooth and professional typography.
- Use clean fonts such as Inter through CSS font configuration where available.
- Consistent spacing and alignment.
- Professional tables and dashboard cards.
- Subtle shadows and rounded corners.
- Smooth hover effects and transitions.
- Beautiful charts and financial visualizations using CSS and SVG.
- Professional icons using inline SVG or text-based icons.
- No oversized unnecessary sections.
- Avoid generic website templates.
- Avoid excessive gradients and animations.

### 4. APPLICATION STRUCTURE

Create two separate experiences:

**A. Internal ERP Application (Main Application)**

This is the primary application and should open after login.

**B. Public Demo Landing Page (Secondary)**

A small professional introduction page for DIMAJI WELFARE FOUNDATION, with a login entry point.

Do not make the public landing page the main application.

### 5. LOGIN SYSTEM AND ROLE MANAGEMENT

Create a professional login screen.

Login roles:

1. Super Admin
2. Admin
3. Manager
4. Accountant
5. Employee

Display demo login credentials on the login screen.

DEMO ADMIN CREDENTIALS:

Email: admin@dimaji.com
Password: Admin@123

DEMO EMPLOYEE CREDENTIALS:

Email: employee@dimaji.com
Password: Employee@123

Add separate Auto-Fill Demo Credentials buttons.

Login requirements:
- Email and password fields.
- Show/hide password.
- Remember me checkbox.
- Role-based login.
- Form validation.
- Logout functionality.
- Redirect users to the correct dashboard according to their role.
- Maintain demo session using localStorage.

### 6. ERP LAYOUT

Create a professional ERP layout with:

**Left Sidebar:**
- Company logo and name.
- Dashboard.
- Clients.
- Loan Management.
- Financial Services.
- EMI Management.
- Payment Collection.
- Transactions.
- Income & Expenses.
- Accounts.
- Documents.
- Reports & Analytics.
- Employee Management.
- Settings.

**Top Navigation Bar:**
- Global search.
- Notification icon.
- Current date.
- User profile.
- User role.
- Profile settings.
- Logout.

Sidebar requirements:
- Collapsible sidebar.
- Active menu highlighting.
- Separate route for every module.
- Responsive mobile sidebar drawer.
- Smooth navigation.

IMPORTANT ROUTING RULE:

Every navigation item MUST open its own separate page.

Do not redirect all navigation items to the Home or Dashboard page.

Create separate working routes such as:

/login
/dashboard
/clients
/loans
/services
/emi
/payments
/transactions
/income-expenses
/accounts
/documents
/reports
/employees
/settings

Each route must display its own relevant content, tables, forms, and actions.

Do not create multiple navigation buttons that show the same dashboard content.

### 7. DASHBOARD

Create an advanced financial overview dashboard.

Display summary cards:

- Total Registered Clients.
- Active Clients.
- Total Loans Distributed.
- Total Outstanding Loan Amount.
- Total Amount Collected.
- Today's Collections.
- Upcoming EMI.
- Overdue EMI.
- Total Income.
- Total Expenses.
- Net Profit/Loss.

Dashboard sections:

**Financial Overview**
- Monthly income and expense chart.
- Monthly collection chart.
- Loan distribution overview.
- EMI collection performance.

**Recent Activities**
- Recently registered clients.
- Latest transactions.
- Recent loan approvals.
- Recent payment collections.

**Payment Alerts**
- Today's EMI due.
- Upcoming EMI.
- Overdue payments.

**Quick Actions**
- Register New Client.
- Create New Loan.
- Collect Payment.
- Add Expense.
- Add Employee.

All dashboard cards should display realistic mock financial values.

Charts should update according to the mock data wherever practical.

### 8. CLIENT REGISTRATION & PROFILE MANAGEMENT

Create a complete Client Management module.

Features:

- Add New Client.
- View Client Details.
- Edit Client Details.
- Delete Client.
- Search Clients.
- Filter Clients.
- Export Client Records.
- Client Status Management.

Client registration form:

- Client ID (auto-generated).
- Full Name.
- Father's/Husband's Name.
- Mobile Number.
- Alternate Mobile Number.
- Email.
- Date of Birth.
- Gender.
- Address.
- City.
- District.
- State.
- PIN Code.
- Occupation.
- Monthly Income.
- Registration Date.
- Profile Photo.
- Identity Document Details.
- Client Status.

Client profile page should display:

- Personal Information.
- Financial Service History.
- Loan History.
- Payment History.
- EMI History.
- Outstanding Balance.
- Uploaded Documents.
- Recent Activities.

### 9. LOAN MANAGEMENT

Create a complete Loan Management module.

Features:

- Create New Loan Application.
- View Loan Applications.
- Edit Loan Details.
- Approve Loan.
- Reject Loan.
- Disburse Loan.
- Loan Status Tracking.
- Loan Repayment History.

Loan application form:

- Loan ID.
- Client Name.
- Client ID.
- Loan Type.
- Loan Amount.
- Interest Rate.
- Loan Tenure.
- EMI Frequency.
- Processing Fee.
- Application Date.
- Approval Date.
- Disbursement Date.
- Loan Purpose.
- Guarantor Details.
- Loan Status.

Loan statuses:

- Pending.
- Under Review.
- Approved.
- Rejected.
- Active.
- Completed.

Create a detailed loan profile page with loan amount, interest, EMI schedule, paid amount, remaining amount, and transaction history.

### 10. FINANCIAL SERVICES MANAGEMENT

Create a separate Financial Services module.

Features:

- Add Financial Service.
- Edit Service.
- Delete Service.
- View Service Details.
- Assign Services to Clients.
- Track Service Status.

Add realistic demo service categories such as:

- Personal Financial Assistance.
- Small Business Financial Assistance.
- Microfinance Services.
- Community Financial Support.
- Emergency Financial Assistance.

Allow admin to manage service names, descriptions, eligibility, and status.

### 11. EMI MANAGEMENT

Develop a dedicated EMI Tracking System.

Features:

- Automatic EMI schedule generation based on loan details.
- Upcoming EMI list.
- Today's EMI list.
- Overdue EMI list.
- Paid EMI list.
- Partial payment tracking.
- Remaining balance calculation.
- EMI payment history.
- Due date tracking.

EMI table columns:

- EMI ID.
- Client Name.
- Loan ID.
- EMI Amount.
- Due Date.
- Paid Amount.
- Remaining Amount.
- Payment Status.
- Action.

Payment statuses:

- Paid.
- Pending.
- Partially Paid.
- Overdue.

Provide filters for date, client, loan, and payment status.

### 12. PAYMENT COLLECTION

Create a professional payment collection module.

Features:

- Collect Payment.
- Search Client.
- Select Active Loan.
- Select EMI.
- Enter Payment Amount.
- Select Payment Method.
- Add Transaction Reference.
- Add Payment Date.
- Add Notes.

Payment methods:

- Cash.
- UPI.
- Bank Transfer.
- Cheque.
- Other.

After successful demo payment collection:

- Generate unique transaction ID.
- Update the corresponding EMI record.
- Update the loan outstanding balance.
- Update client payment history.
- Update dashboard collection figures.
- Generate a professional payment receipt.

Create a printable payment receipt with foundation details, client details, amount, transaction ID, date, payment method, and authorized signature section.

### 13. TRANSACTION MANAGEMENT

Create a dedicated Transactions page.

Display:

- Transaction ID.
- Client Name.
- Transaction Type.
- Loan ID.
- Amount.
- Payment Method.
- Transaction Date.
- Reference Number.
- Status.

Features:

- Search.
- Date Filters.
- Transaction Type Filters.
- Status Filters.
- View Transaction Details.
- Print Receipt.
- Export CSV.

### 14. INCOME & EXPENSE MANAGEMENT

Create an independent Income & Expenses module.

Income categories:

- Loan Processing Fees.
- Service Charges.
- Interest Income.
- Other Income.

Expense categories:

- Employee Salaries.
- Office Rent.
- Electricity.
- Transportation.
- Administrative Expenses.
- Other Expenses.

Features:

- Add Income.
- Edit Income.
- Delete Income.
- Add Expense.
- Edit Expense.
- Delete Expense.
- Upload Supporting Documents.
- Filter by Date.
- Filter by Category.
- View Transaction Details.

Automatically calculate:

Net Profit/Loss = Total Income - Total Expenses.

### 15. ACCOUNTS MANAGEMENT

Create a centralized Accounts module.

Include:

- Total Income.
- Total Expenses.
- Total Collections.
- Total Outstanding.
- Cash Balance.
- Bank Balance.
- Financial Transactions.
- Account Ledger.
- Daily Financial Summary.
- Monthly Financial Summary.

Add separate views for cash and bank transactions.

Allow the administrator to add and manage account entries.

### 16. DOCUMENT MANAGEMENT

Create a Document Management System.

Features:

- Upload Document (demo simulation).
- View Document.
- Download Demo Files where available.
- Delete Document.
- Search Documents.
- Categorize Documents.
- Link Documents to Clients.
- Link Documents to Loans.

Document categories:

- Aadhaar Card.
- PAN Card.
- Address Proof.
- Income Proof.
- Loan Application.
- Agreement.
- Payment Receipt.
- Other Documents.

Store document metadata and simulated upload information in localStorage.

Clearly indicate that document uploads are simulated in this frontend-only demo.

### 17. REPORTS & ANALYTICS

Create a dedicated Reports module.

Include:

- Daily Collection Report.
- Monthly Collection Report.
- Yearly Collection Report.
- Loan Distribution Report.
- Outstanding Loan Report.
- EMI Due Report.
- Overdue Payment Report.
- Client Registration Report.
- Income Report.
- Expense Report.
- Profit & Loss Report.

Features:

- Date range selection.
- Month selection.
- Year selection.
- Report filters.
- Summary cards.
- Tables and charts.
- Print Report.
- Export CSV.

Reports should be generated from the current mock application data, not hardcoded static screens.

### 18. EMPLOYEE MANAGEMENT

Create a complete Employee Management module.

Features:

- Add Employee.
- Edit Employee.
- View Employee Profile.
- Deactivate Employee.
- Delete Employee.
- Assign Roles.
- Assign Permissions.
- Employee Activity History.

Employee fields:

- Employee ID.
- Full Name.
- Email.
- Mobile Number.
- Address.
- Joining Date.
- Department.
- Designation.
- Role.
- Status.

### 19. ROLE-BASED ACCESS CONTROL

Create separate access permissions for different roles.

**Super Admin:**
Full system access, employee management, role permissions, financial settings, and all modules.

**Admin:**
Access to clients, loans, EMI, payments, transactions, reports, documents, and daily operations.

**Manager:**
Access to assigned clients, loan applications, collections, and operational reports.

**Accountant:**
Access to payment collection, transactions, accounts, income, expenses, and financial reports.

**Employee:**
Access only to assigned clients, basic client registration, and permitted collection activities.

Hide unauthorized sidebar items and protect restricted routes.

### 20. NOTIFICATIONS & REMINDERS

Create a notification center.

Include:

- Upcoming EMI Alerts.
- Overdue EMI Alerts.
- New Client Registration.
- Loan Approval Updates.
- Payment Collection Updates.
- Employee Activity Notifications.

Add a notification badge and mark-as-read functionality.

Since this is a frontend-only demo, reminders should be displayed inside the application. Do not claim actual SMS, WhatsApp, or email notifications are being sent.

### 21. ADMIN SETTINGS

Create an Admin Settings module.

Admin should be able to manage:

- Foundation Name.
- Logo.
- Address.
- Contact Details.
- Email.
- Financial Service Categories.
- Loan Types.
- Interest Rate Defaults.
- Payment Methods.
- EMI Settings.
- Employee Roles.
- Access Permissions.
- Profile Settings.

Most operational and financial modules must be manageable through the admin panel.

### 22. MOCK DATA AND FUNCTIONALITY

Preload realistic Indian demo data.

Create:

- At least 15 sample clients.
- At least 10 loan records.
- At least 20 EMI records.
- At least 25 payment transactions.
- At least 10 income/expense records.
- At least 5 employees.

Use realistic Indian names, Kolhapur locations, Indian Rupee formatting (₹), dates, and phone numbers.

IMPORTANT:

All CRUD operations must work.

- Create records.
- View records.
- Edit records.
- Delete records.
- Search records.
- Filter records.
- Update payment statuses.
- Update outstanding amounts.
- Update dashboard statistics.
- Update reports.

Use shared React state and localStorage to keep changes consistent across modules.

Deleting or editing a record should reflect in related modules wherever applicable.

Do not make buttons decorative or non-functional.

### 23. PUBLIC DEMO LANDING PAGE

Create a small professional introduction page for DIMAJI WELFARE FOUNDATION.

Hero section:
- Premium financial services banner image.
- Foundation name.
- Founder: Jagdish Mudevar.
- Kolhapur location.
- Short professional introduction.
- Login to ERP button.

Add sections:
- About Foundation.
- Financial Services.
- Our Mission.
- Contact Information.

Keep this public page separate from the internal ERP application.

### 24. FLOATING CONTACT BUTTONS

Add fixed floating contact buttons at the bottom-right corner:

- Instagram.
- WhatsApp.
- Call.

Requirements:
- Attractive circular icons.
- Smooth hover animation.
- Mobile-friendly spacing.
- Proper clickable links.
- Do not overlap important mobile navigation or content.

Use editable demo contact links and placeholders where actual details are unavailable.

### 25. FOOTER

Add a professional footer on the public landing page.

Include:

- Foundation Information.
- Contact Details.
- Quick Links.
- Social Media Links.
- Admin Login Redirect Link.

Admin Login link must redirect to /login.

Display this exact credit:

**Designed and development by SOSynch Ai Tech**

Do not change the spelling or wording.

### 26. RESPONSIVE DESIGN

The entire application must be fully responsive on:

- Desktop.
- Laptop.
- Tablet.
- Android Mobile.
- iPhone.

Desktop:
- Fixed/collapsible sidebar.
- Full ERP dashboard.
- Optimized tables.
- Proper content spacing.

Mobile:
- Sidebar becomes a drawer.
- Responsive dashboard cards.
- Horizontally scrollable data tables where needed.
- Mobile-friendly forms.
- Properly sized buttons.
- No horizontal page overflow.
- Optimized top navigation.
- Touch-friendly interactions.

Do not simply shrink the desktop layout. Design a proper mobile ERP experience.

### 27. IMAGE AND VERCEL DEPLOYMENT REQUIREMENTS

The hero section must include a relevant professional financial services banner image.

IMPORTANT: Images sometimes fail to display after deployment on Vercel.

Prevent this issue:

- Use reliable HTTPS image sources.
- Prefer stable, publicly accessible image URLs.
- Do not use temporary blob URLs.
- Do not reference local image paths that are unavailable after deployment.
- Use appropriate image fallbacks.
- Add background colors while images load.
- Set correct image dimensions and object-fit.
- Avoid broken image icons.
- Verify every image URL.
- Ensure images load after refreshing deployed routes.
- Check image rendering in the production build.
- Ensure public assets use correct Vite-compatible paths.
- Test direct route access and page refresh on Vercel.

Do not leave blank hero sections or broken images.

### 28. FINAL QUALITY CHECK

Before completing the project, verify:

1. Login works for every demo role.
2. Auto-fill credentials work.
3. Role-based access works.
4. Every sidebar navigation item opens its own separate page.
5. No navigation item redirects incorrectly to Dashboard.
6. All CRUD operations work.
7. Client data updates across related modules.
8. Loan calculations and outstanding amounts update correctly.
9. EMI payment collection updates records.
10. Transaction history updates correctly.
11. Income and expense calculations work.
12. Profit/Loss reports use actual current demo data.
13. Search and filters work.
14. CSV exports work.
15. Payment receipts can be printed.
16. Notifications work within the demo.
17. Mobile and desktop layouts work properly.
18. No horizontal overflow.
19. No broken images.
20. No console errors.
21. No broken routes.
22. Production build succeeds.
23. Vercel deployment and direct route refresh work.

### 29. MOST IMPORTANT INSTRUCTIONS

- This is an ERP software demo, NOT a portfolio website.
- The internal ERP dashboard is the main priority.
- Do not create a normal public website as the primary interface.
- Do not put every module on one page.
- Every module must have its own separate route and interface.
- Dashboard should contain an overview of all important financial information.
- Admin should control most application modules.
- Employee access must be permission-based.
- Use only React + Vite + Tailwind CSS.
- Use Mock Data only.
- No database or backend.
- All demo operations must be interactive.
- Use premium financial SaaS design.
- Ensure responsive desktop and mobile experiences.

Build the complete application, not just a UI prototype or a collection of static screens.

**Final Expected Result:** A premium, realistic, fully interactive, responsive Financial Management ERP Software Demo for DIMAJI WELFARE FOUNDATION, Kolhapur, ready for client presentation and Vercel deployment.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4684eea3-9828-4d4c-a522-b9fc76fc4765).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
