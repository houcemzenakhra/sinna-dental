import type { AnyPgColumn } from "drizzle-orm/pg-core";
import {
  pgTable, uuid, text, integer, timestamp, boolean, date, jsonb, index, uniqueIndex, pgEnum, customType,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });

export const roleEnum = pgEnum("role", ["owner", "dentist", "assistant", "accountant"]);
export const apptStatusEnum = pgEnum("appt_status", ["booked", "confirmed", "arrived", "in_chair", "done", "no_show", "cancelled"]);
export const treatmentStatusEnum = pgEnum("treatment_status", ["planned", "in_progress", "done", "cancelled"]);
export const labStatusEnum = pgEnum("lab_status", ["to_send", "sent", "received", "fitted"]);
export const payMethodEnum = pgEnum("pay_method", ["cash", "card", "ccp", "baridimob", "cheque", "transfer", "convention"]);

const id = () => uuid("id").primaryKey().defaultRandom();
const clinicRef = () => uuid("clinic_id").notNull().references(() => clinics.id, { onDelete: "cascade" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const clinics = pgTable("clinics", {
  id: id(),
  name: text("name").notNull(),
  address: text("address"),
  city: text("city"),
  phone: text("phone"),
  email: text("email"),
  nif: text("nif"),
  workStart: text("work_start").notNull().default("08:00"),
  workEnd: text("work_end").notNull().default("18:00"),
  onboarded: boolean("onboarded").notNull().default(true),
  plan: text("plan").notNull().default("trial"),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
  paidUntil: timestamp("paid_until", { withTimezone: true }),
  remindersEnabled: boolean("reminders_enabled").notNull().default(true),
  reminderTemplateFr: text("reminder_template_fr"),
  reminderTemplateAr: text("reminder_template_ar"),
  bookingSlug: text("booking_slug").unique(),
  bookingEnabled: boolean("booking_enabled").notNull().default(false),
  bookingSlotMin: integer("booking_slot_min").notNull().default(30),
  bookingMessage: text("booking_message"),
  aiEnabled: boolean("ai_enabled").notNull().default(false),
  waPhoneNumberId: text("wa_phone_number_id").unique(),
  assistantEnabled: boolean("assistant_enabled").notNull().default(false),
  assistantInstructions: text("assistant_instructions"),
  chargilyKeyEnc: text("chargily_key_enc"),
  chargilyMode: text("chargily_mode").notNull().default("test"),
  createdAt: createdAt(),
});

export const users = pgTable("users", {
  id: id(),
  clinicId: clinicRef(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull(),
  color: text("color").notNull().default("#0fa394"),
  active: boolean("active").notNull().default(true),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  isDemo: boolean("is_demo").notNull().default(false),
  totpSecret: text("totp_secret"),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  commissionPct: integer("commission_pct").notNull().default(0),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("users_email_uq").on(t.email), index("users_clinic_idx").on(t.clinicId)]);

export const sessions = pgTable("sessions", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  ip: text("ip"),
  userAgent: text("user_agent"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("sessions_token_uq").on(t.tokenHash), index("sessions_user_idx").on(t.userId)]);

export const loginAttempts = pgTable("login_attempts", {
  id: id(),
  email: text("email").notNull(),
  ip: text("ip").notNull(),
  success: boolean("success").notNull(),
  createdAt: createdAt(),
}, (t) => [index("login_attempts_ip_idx").on(t.ip, t.createdAt)]);

export const patients = pgTable("patients", {
  id: id(),
  clinicId: clinicRef(),
  fileNo: integer("file_no").notNull(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  sex: text("sex").notNull().default("F"),
  birthDate: date("birth_date"),
  phone: text("phone"),
  email: text("email"),
  address: text("address"),
  city: text("city"),
  bloodGroup: text("blood_group"),
  allergies: text("allergies"),
  conditions: text("conditions"),
  medications: text("medications"),
  notes: text("notes"),
  consentAt: timestamp("consent_at", { withTimezone: true }),
  preferredLang: text("preferred_lang").notNull().default("fr"),
  conventionId: uuid("convention_id").references((): AnyPgColumn => conventions.id, { onDelete: "set null" }),
  memberNo: text("member_no"),
  archived: boolean("archived").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("patients_clinic_idx").on(t.clinicId), uniqueIndex("patients_file_uq").on(t.clinicId, t.fileNo)]);

export const toothRecords = pgTable("tooth_records", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  tooth: integer("tooth").notNull(),
  surfaces: text("surfaces"),
  condition: text("condition").notNull(),
  note: text("note"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [index("tooth_patient_idx").on(t.patientId)]);

export const acts = pgTable("acts", {
  id: id(),
  clinicId: clinicRef(),
  code: text("code").notNull(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  price: integer("price").notNull(),
  active: boolean("active").notNull().default(true),
}, (t) => [index("acts_clinic_idx").on(t.clinicId)]);

export const plans = pgTable("plans", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  status: text("status").notNull().default("proposed"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: createdAt(),
});

export const treatments = pgTable("treatments", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  planId: uuid("plan_id").references(() => plans.id, { onDelete: "set null" }),
  dentistId: uuid("dentist_id").references(() => users.id),
  actId: uuid("act_id").references(() => acts.id),
  label: text("label").notNull(),
  tooth: integer("tooth"),
  price: integer("price").notNull(),
  status: treatmentStatusEnum("status").notNull().default("planned"),
  doneAt: timestamp("done_at", { withTimezone: true }),
  notes: text("notes"),
  conventionStatementId: uuid("convention_statement_id").references((): AnyPgColumn => conventionStatements.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [index("treat_patient_idx").on(t.patientId), index("treat_clinic_done_idx").on(t.clinicId, t.doneAt)]);

export const appointments = pgTable("appointments", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  dentistId: uuid("dentist_id").references(() => users.id),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
  type: text("type").notNull(),
  chair: integer("chair").notNull().default(1),
  status: apptStatusEnum("status").notNull().default("booked"),
  arrivedAt: timestamp("arrived_at", { withTimezone: true }),
  confirmRequestedAt: timestamp("confirm_requested_at", { withTimezone: true }),
  notes: text("notes"),
  createdAt: createdAt(),
}, (t) => [index("appt_clinic_start_idx").on(t.clinicId, t.startsAt)]);

export const payments = pgTable("payments", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  receiptNo: integer("receipt_no").notNull(),
  amount: integer("amount").notNull(),
  method: payMethodEnum("method").notNull().default("cash"),
  note: text("note"),
  receivedBy: uuid("received_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [index("pay_clinic_idx").on(t.clinicId, t.createdAt), index("pay_patient_idx").on(t.patientId)]);

export const expenses = pgTable("expenses", {
  id: id(),
  clinicId: clinicRef(),
  label: text("label").notNull(),
  category: text("category").notNull(),
  amount: integer("amount").notNull(),
  spentOn: date("spent_on").notNull(),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: createdAt(),
});

export const prescriptions = pgTable("prescriptions", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  dentistId: uuid("dentist_id").references(() => users.id),
  items: jsonb("items").$type<{ drug: string; dosage: string; duration: string }[]>().notNull(),
  notes: text("notes"),
  createdAt: createdAt(),
});

export const labOrders = pgTable("lab_orders", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  lab: text("lab").notNull(),
  item: text("item").notNull(),
  tooth: text("tooth"),
  shade: text("shade"),
  dueDate: date("due_date"),
  cost: integer("cost").notNull().default(0),
  status: labStatusEnum("status").notNull().default("to_send"),
  createdAt: createdAt(),
});

export const inventory = pgTable("inventory", {
  id: id(),
  clinicId: clinicRef(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  unit: text("unit").notNull().default("unité"),
  quantity: integer("quantity").notNull().default(0),
  minQuantity: integer("min_quantity").notNull().default(5),
  unitPrice: integer("unit_price").notNull().default(0),
  supplier: text("supplier"),
});

export const auditLogs = pgTable("audit_logs", {
  id: id(),
  clinicId: uuid("clinic_id"),
  userId: uuid("user_id"),
  action: text("action").notNull(),
  entity: text("entity"),
  entityId: text("entity_id"),
  details: text("details"),
  ip: text("ip"),
  createdAt: createdAt(),
}, (t) => [index("audit_clinic_idx").on(t.clinicId, t.createdAt)]);

export const passwordResets = pgTable("password_resets", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("password_resets_token_uq").on(t.tokenHash)]);

export const attachments = pgTable("attachments", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  kind: text("kind").notNull().default("photo"),
  tooth: integer("tooth"),
  filename: text("filename").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  data: bytea("data").notNull(),
  note: text("note"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [index("attachments_patient_idx").on(t.patientId)]);

export const reminders = pgTable("reminders", {
  id: id(),
  clinicId: clinicRef(),
  appointmentId: uuid("appointment_id").references(() => appointments.id, { onDelete: "cascade" }),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  kind: text("kind").notNull().default("appointment"),
  channel: text("channel").notNull(),
  phone: text("phone"),
  message: text("message").notNull(),
  status: text("status").notNull().default("pending"),
  error: text("error"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index("reminders_clinic_idx").on(t.clinicId, t.createdAt), uniqueIndex("reminders_appt_uq").on(t.appointmentId, t.kind)]);

export const invoices = pgTable("invoices", {
  id: id(),
  clinicId: clinicRef(),
  plan: text("plan").notNull(),
  period: text("period").notNull(),
  amount: integer("amount").notNull(),
  provider: text("provider").notNull().default("chargily"),
  checkoutId: text("checkout_id"),
  status: text("status").notNull().default("pending"),
  paidAt: timestamp("paid_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [index("invoices_clinic_idx").on(t.clinicId)]);

export const apiTokens = pgTable("api_tokens", {
  id: id(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  tokenHash: text("token_hash").notNull(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("api_tokens_hash_uq").on(t.tokenHash)]);

/** Requests from the public booking page and the ASAP waitlist (online or added by staff). */
export const bookingRequests = pgTable("booking_requests", {
  id: id(),
  clinicId: clinicRef(),
  kind: text("kind").notNull().default("booking"), // booking | waitlist
  source: text("source").notNull().default("online"), // online | staff
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  phone: text("phone").notNull(),
  reason: text("reason"),
  startsAt: timestamp("starts_at", { withTimezone: true }),
  flexibility: text("flexibility"),
  status: text("status").notNull().default("new"), // new | booked | declined | contacted
  patientId: uuid("patient_id").references(() => patients.id, { onDelete: "set null" }),
  appointmentId: uuid("appointment_id").references(() => appointments.id, { onDelete: "set null" }),
  ipHash: text("ip_hash"),
  handledBy: uuid("handled_by").references(() => users.id),
  handledAt: timestamp("handled_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [index("booking_clinic_idx").on(t.clinicId, t.status, t.createdAt)]);

/** Medical-history questionnaire filled on the patient's phone through a one-time link. */
export const intakeForms = pgTable("intake_forms", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  lang: text("lang").notNull().default("fr"),
  status: text("status").notNull().default("pending"), // pending | submitted | expired
  answers: jsonb("answers").$type<Record<string, string | boolean>>(),
  signature: text("signature"),
  signedName: text("signed_name"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("intake_token_uq").on(t.tokenHash), index("intake_patient_idx").on(t.clinicId, t.patientId)]);

export type PerioSite = { pd: number | null; bop: boolean; rec: number | null };
export type PerioTooth = { b: PerioSite[]; l: PerioSite[]; mob: number; missing: boolean };

export const perioCharts = pgTable("perio_charts", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  dentistId: uuid("dentist_id").references(() => users.id),
  teeth: jsonb("teeth").$type<Record<string, PerioTooth>>().notNull(),
  notes: text("notes"),
  createdAt: createdAt(),
}, (t) => [index("perio_patient_idx").on(t.clinicId, t.patientId, t.createdAt)]);

export const clinicalNotes = pgTable("clinical_notes", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  dentistId: uuid("dentist_id").references(() => users.id),
  transcript: text("transcript"),
  subjective: text("subjective"),
  objective: text("objective"),
  assessment: text("assessment"),
  plan: text("plan"),
  aiDrafted: boolean("ai_drafted").notNull().default(false),
  createdAt: createdAt(),
}, (t) => [index("notes_patient_idx").on(t.clinicId, t.patientId, t.createdAt)]);

/** Échéancier: a balance split into dated installments. */
export const paymentPlans = pgTable("payment_plans", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  treatmentPlanId: uuid("treatment_plan_id").references(() => plans.id, { onDelete: "set null" }),
  label: text("label").notNull(),
  total: integer("total").notNull(),
  status: text("status").notNull().default("active"), // active | completed | cancelled
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [index("pplans_patient_idx").on(t.clinicId, t.patientId)]);

export const installments = pgTable("installments", {
  id: id(),
  clinicId: clinicRef(),
  paymentPlanId: uuid("payment_plan_id").notNull().references(() => paymentPlans.id, { onDelete: "cascade" }),
  seq: integer("seq").notNull(),
  dueDate: date("due_date").notNull(),
  amount: integer("amount").notNull(),
  paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "set null" }),
  paidAt: timestamp("paid_at", { withTimezone: true }),
}, (t) => [index("inst_clinic_due_idx").on(t.clinicId, t.dueDate), index("inst_plan_idx").on(t.paymentPlanId)]);

/** Sterilisation traceability: one autoclave cycle and the instrument pouches it produced. */
export const steriCycles = pgTable("steri_cycles", {
  id: id(),
  clinicId: clinicRef(),
  cycleNo: integer("cycle_no").notNull(),
  sterilizer: text("sterilizer").notNull(),
  program: text("program").notNull(),
  status: text("status").notNull().default("pending"), // pending | passed | failed
  indicator: text("indicator"),
  notes: text("notes"),
  operatorId: uuid("operator_id").references(() => users.id),
  releasedBy: uuid("released_by").references(() => users.id),
  releasedAt: timestamp("released_at", { withTimezone: true }),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("steri_cycle_no_uq").on(t.clinicId, t.cycleNo)]);

export const steriPacks = pgTable("steri_packs", {
  id: id(),
  clinicId: clinicRef(),
  cycleId: uuid("cycle_id").notNull().references(() => steriCycles.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  contents: text("contents").notNull(),
  expiresOn: date("expires_on").notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  usedPatientId: uuid("used_patient_id").references(() => patients.id, { onDelete: "set null" }),
  usedBy: uuid("used_by").references(() => users.id),
}, (t) => [uniqueIndex("steri_pack_code_uq").on(t.clinicId, t.code), index("steri_pack_patient_idx").on(t.clinicId, t.usedPatientId)]);

/** WhatsApp conversations handled by the assistant, then by staff when it hands over. */
export const waConversations = pgTable("wa_conversations", {
  id: id(),
  clinicId: clinicRef(),
  phone: text("phone").notNull(), // international digits, e.g. 213550123456
  name: text("name"),
  status: text("status").notNull().default("bot"), // bot | human | closed
  patientId: uuid("patient_id").references(() => patients.id, { onDelete: "set null" }),
  simulated: boolean("simulated").notNull().default(false),
  unread: integer("unread").notNull().default(0),
  lastMessageAt: timestamp("last_message_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("wa_conv_phone_uq").on(t.clinicId, t.phone, t.simulated), index("wa_conv_last_idx").on(t.clinicId, t.lastMessageAt)]);

export const waMessages = pgTable("wa_messages", {
  id: id(),
  clinicId: clinicRef(),
  conversationId: uuid("conversation_id").notNull().references(() => waConversations.id, { onDelete: "cascade" }),
  direction: text("direction").notNull(), // in | out
  author: text("author").notNull(), // patient | bot | staff
  body: text("body").notNull(),
  waMessageId: text("wa_message_id").unique(),
  action: text("action"),
  sendError: text("send_error"),
  createdAt: createdAt(),
}, (t) => [index("wa_msg_conv_idx").on(t.conversationId, t.createdAt)]);

/** Patient portal: one revocable link per patient, opened after checking date of birth (or file number). */
export const portalLinks = pgTable("portal_links", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull(),
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("portal_token_uq").on(t.tokenHash), index("portal_patient_idx").on(t.clinicId, t.patientId)]);

/** Online payments made by patients from the portal, paid into the clinic's own Chargily account. */
export const portalPayments = pgTable("portal_payments", {
  id: id(),
  clinicId: clinicRef(),
  patientId: uuid("patient_id").notNull().references(() => patients.id, { onDelete: "cascade" }),
  installmentId: uuid("installment_id").references(() => installments.id, { onDelete: "set null" }),
  amount: integer("amount").notNull(),
  checkoutId: text("checkout_id").notNull(),
  status: text("status").notNull().default("pending"), // pending | paid | failed
  paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("portal_pay_checkout_uq").on(t.checkoutId)]);

/** Company / mutual / social-security agreement: discounted tariff and the share billed to the organism. */
export const conventions = pgTable("conventions", {
  id: id(),
  clinicId: clinicRef(),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("company"), // company | mutual | cnas | casnos | other
  contact: text("contact"),
  discountPct: integer("discount_pct").notNull().default(0),
  coveragePct: integer("coverage_pct").notNull().default(0),
  annualCeiling: integer("annual_ceiling"),
  active: boolean("active").notNull().default(true),
  notes: text("notes"),
  createdAt: createdAt(),
}, (t) => [index("conv_clinic_idx").on(t.clinicId)]);

/** A monthly statement sent to an organism; its lines are frozen when issued. */
export const conventionStatements = pgTable("convention_statements", {
  id: id(),
  clinicId: clinicRef(),
  conventionId: uuid("convention_id").notNull().references(() => conventions.id, { onDelete: "cascade" }),
  number: integer("number").notNull(),
  period: text("period").notNull(), // YYYY-MM
  total: integer("total").notNull(),
  organismTotal: integer("organism_total").notNull(),
  lines: jsonb("lines").$type<{ treatmentId: string; date: string; patientId: string; patient: string; memberNo: string | null; code: string | null; label: string; tooth: number | null; price: number; organism: number; patientShare: number }[]>().notNull(),
  status: text("status").notNull().default("issued"), // issued | paid | cancelled
  paidAt: timestamp("paid_at", { withTimezone: true }),
  paidRef: text("paid_ref"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("conv_stmt_no_uq").on(t.clinicId, t.number), index("conv_stmt_conv_idx").on(t.conventionId)]);

export type Role = (typeof roleEnum.enumValues)[number];
