import type { InvoiceExtraction, InvoiceRecord, ValidationReport } from "./types";

/** Built-in sample invoice (generated synthetic invoice_0000.pdf from the invoice-extract-api project). */
export const DEMO_EXTRACTION: InvoiceExtraction = {
  vendor_name: "Aurora Print House",
  invoice_number: "INV-2024-1000",
  invoice_date: "2024-12-09",
  currency: "INR",
  line_items: [
    { description: "Ergonomic Chair", quantity: 6, unit_price: 6895.9, amount: 41375.4 },
    { description: "LED Panel Light 24W", quantity: 6, unit_price: 999.51, amount: 5997.06 },
  ],
  subtotal: 47372.46,
  tax: 8527.04,
  discount: 0.0,
  total: 55899.5,
  field_confidence: { vendor_name: 0.96, invoice_date: 0.94, total: 0.97, line_items: 0.91, tax: 0.62 },
};

export const DEMO_VALIDATION: ValidationReport = {
  checks: [
    { code: "required_vendor_name", passed: true, message: "vendor_name is present" },
    { code: "required_invoice_date", passed: true, message: "invoice_date is present" },
    { code: "required_total", passed: true, message: "total is present" },
    { code: "date_parseable", passed: true, message: "invoice_date='2024-12-09' parsed as 2024-12-09" },
    { code: "line_items_present", passed: true, message: "2 line item(s) extracted" },
    { code: "line_item_math", passed: true, message: "all line amounts equal quantity x unit price" },
    { code: "subtotal_matches_items", passed: true, message: "items sum 47372.46 vs subtotal 47372.46" },
    { code: "total_adds_up", passed: true, message: "expected total 55899.50, extracted 55899.50" },
    { code: "ocr_confidence", passed: true, message: "mean OCR confidence 78.4 (min 65.0)" },
    { code: "field_confidence_tax", passed: false, message: "tax confidence 0.62 (min 0.70)" },
  ],
  flagged_fields: ["tax"],
  needs_review: true,
};

export const DEMO_FILENAME = "invoice_0000.pdf";
export const DEMO_FILE_URL = "/demo/invoice_0000.png";

/** Sample documents used by the public demo chat (identical to askdocs-rag's synthetic policy PDFs). */
export type DemoPage = { title: string; page: number; content: string };

export const DEMO_PAGES: DemoPage[] = [
  {
    title: "Employee Handbook 2026", page: 1,
    content:
      "Welcome to Northwind Labs. This Employee Handbook 2026 explains the working practices, benefits and responsibilities that apply to every full-time and part-time employee at Northwind Labs. Working hours. The standard work week is 40 hours, Monday to Friday. Core collaboration hours are 11:00 to 16:00 India Standard Time, and the office is open from 9:30 to 18:30. The company follows a hybrid model: every employee must work from the office at least three days per week, and the remaining days may be remote with manager approval. Onboarding and probation. New employees complete a 90-day probation period. During probation the notice period is 15 days; after confirmation the notice period is 30 days for all employees and 60 days for people managers.",
  },
  {
    title: "Employee Handbook 2026", page: 2,
    content:
      "Annual leave and holidays. Full-time employees receive 24 days of paid annual leave each year, in addition to 10 public holidays. Up to 5 unused annual leave days may be carried forward into the next calendar year, and they must be used before 31 March. Leave requests should be submitted at least 14 days in advance through the HR portal. Sick leave and other leave. Employees receive 12 days of paid sick leave per year; a medical certificate is required for any absence longer than three consecutive days. New parents are entitled to 26 weeks of paid parental leave, and all employees receive 5 days of paid bereavement leave.",
  },
  {
    title: "Employee Handbook 2026", page: 3,
    content:
      "Learning and development. Every employee has an annual learning budget of 40,000 rupees. Requests above 40,000 rupees need approval from the department head, and certifications that cost more than 60,000 rupees require a 12-month service commitment. Referral bonus. Employees who refer a candidate who is hired and completes six months of service receive a referral bonus of 50,000 rupees. Grievances and exit. Concerns about harassment or discrimination can be raised confidentially with the HR business partner at hr@northwind.example or through the anonymous Speak Up hotline. Resigning employees serve the contractual notice period; full and final settlement is completed within 30 days of the last working day.",
  },
  {
    title: "IT Security Policy 2026", page: 1,
    content:
      "Passwords and authentication. Passwords must be at least 14 characters long and are stored only in the approved password manager, Bitwarden. Multi-factor authentication (MFA) is mandatory for all single sign-on accounts, email, VPN and production systems. Passwords do not need to be rotated on a fixed schedule, but must be changed immediately if a compromise is suspected. Devices and screen locking. All laptops must have full-disk encryption enabled using FileVault on macOS or BitLocker on Windows. Screens must lock automatically after 5 minutes of inactivity.",
  },
  {
    title: "IT Security Policy 2026", page: 2,
    content:
      "Device management. Every company laptop must be enrolled in the mobile device management (MDM) platform within 24 hours of being issued. Only company-managed devices may access production systems. Local administrator rights are removed by default and can be granted temporarily for up to 4 hours through the self-service elevation tool. Software and patching. Only software on the approved application catalogue may be installed. Critical security patches must be deployed within 7 days of release, and high-severity patches within 30 days.",
  },
  {
    title: "IT Security Policy 2026", page: 3,
    content:
      "Incident reporting. Any suspected security incident, including phishing, malware or a lost laptop, must be reported to the security team within 1 hour. Report suspicious emails using the Report Phishing button in the mail client, or email security@northwind.example. Data classification and retention. Financial records must be retained for 7 years, and customer personal data is deleted 2 years after the customer relationship ends. Remote access and testing. The security team runs an internal phishing simulation once a quarter and a tabletop incident exercise twice a year. Employees who fail three consecutive phishing simulations must complete refresher training.",
  },
  {
    title: "Expense and Travel Policy 2026", page: 1,
    content:
      "Overview. This Expense and Travel Policy 2026 explains how employees claim business expenses and book travel. Claims are submitted through Expensify within 45 days of the expense date. Receipts and approval limits. Receipts are required for every expense above 500 rupees; tips and gratuities are reimbursed up to 10 percent. Claims up to 25,000 rupees need manager approval, claims between 25,000 and 100,000 rupees need department head approval, and claims above 100,000 rupees require CFO approval. Finance processes approved reimbursements every Friday.",
  },
  {
    title: "Expense and Travel Policy 2026", page: 2,
    content:
      "Hotels and meals. The hotel limit is 6,000 rupees per night for domestic travel and 180 US dollars per night for international travel, excluding taxes. The meal per diem is 2,000 rupees per day for domestic travel and 60 US dollars per day for international travel. Alcohol is not reimbursable. Local transport. Personal car use for business travel is reimbursed at 12 rupees per kilometre. Traffic fines and parking tickets are never reimbursed. Flights and trains. Economy class is required for flights under 6 hours; premium economy may be booked for flights of 6 hours or longer.",
  },
  {
    title: "Expense and Travel Policy 2026", page: 3,
    content:
      "Client entertainment and gifts. Client meals are reimbursed up to 5,000 rupees per person and require pre-approval from a department head. Gifts to clients may cost up to 2,000 rupees per recipient per year. Exceptions. Any exception to this policy must be requested in writing before the expense is incurred. The CFO may approve exceptions up to 50,000 rupees; larger exceptions are reviewed by the Audit Committee.",
  },
  {
    title: "Product Return and Warranty Policy 2026", page: 1,
    content:
      "Return window. Customers may return most products within 30 days of delivery for a full refund. To be eligible, the item must be unused, in its original packaging and accompanied by proof of purchase. Refunds are issued to the original payment method within 5 to 7 business days after the returned item passes inspection.",
  },
  {
    title: "Product Return and Warranty Policy 2026", page: 2,
    content:
      "Warranty coverage. Lumina products include a 24-month warranty on main hardware and a 12-month warranty on batteries and accessories, starting from the delivery date. Extended warranty and repairs. Customers may buy an extended warranty that adds 12 months of coverage for 8 percent of the product price, within 30 days of purchase. Out-of-warranty repairs are quoted before work begins and carry a 90-day repair guarantee. Replacements (RMA). A replacement unit ships within 3 business days after the defective item is received at the warehouse.",
  },
  {
    title: "Product Return and Warranty Policy 2026", page: 3,
    content:
      "Return shipping costs. Return shipping is free for defective or incorrectly shipped items. For change-of-mind returns, a pickup fee of 250 rupees is deducted from the refund. Items damaged in transit must be reported within 48 hours of delivery with photographs of the packaging. Customer support. The support team is available Monday to Saturday from 09:00 to 19:00 India Standard Time by email at support@lumina.example or by phone at 1800-123-4567.",
  },
];

export const DEMO_QUESTIONS: string[] = [
  "What is the hotel limit per night for international travel?",
  "How many days of paid annual leave do full-time employees receive?",
  "Within how many hours must a suspected security incident be reported?",
  "What is the stock option vesting schedule?",
];

export function demoInvoiceRecord(id: string, reviewed?: { extraction: InvoiceExtraction; note: string | null; reviewed_at: string } | null): InvoiceRecord {
  const created = new Date().toISOString();
  return {
    id,
    filename: DEMO_FILENAME,
    content_type: "application/pdf",
    size_bytes: 2077,
    status: "needs_review",
    progress: 100,
    attempts: 1,
    error_code: null,
    error_message: null,
    ocr_confidence: 78.4,
    extraction: DEMO_EXTRACTION,
    validation: DEMO_VALIDATION,
    flagged_fields: ["tax"],
    llm_model: "openai/gpt-oss-20b",
    processing_ms: 2380,
    reviewed_extraction: reviewed?.extraction ?? null,
    review_note: reviewed?.note ?? null,
    reviewed_at: reviewed?.reviewed_at ?? null,
    created_at: created,
    started_at: created,
    completed_at: created,
  };
}
