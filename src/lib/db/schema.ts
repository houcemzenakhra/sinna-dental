import {
  pgTable, uuid, text, integer, timestamp, boolean, date, jsonb, index, uniqueIndex, pgEnum,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("role", ["owner", "dentist", "assistant", "accountant"]);
export const apptStatusEnum = pgEnum("appt_status", ["booked", "confirmed", "arrived", "in_chair", "done", "no_show", "cancelled"]);
export const treatmentStatusEnum = pgEnum("treatment_status", ["planned", "in_progress", "done", "cancelled"]);
export const labStatusEnum = pgEnum("lab_status", ["to_send", "sent", "received", "fitted"]);
export const payMethodEnum = pgEnum("pay_method", ["cash", "card", "ccp", "baridimob", "cheque", "transfer"]);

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

export type Role = (typeof roleEnum.enumValues)[number];
