import type * as S from "./schema";

/** Row types safe to import from client components (types only, no DB code). */
export type schema = {
  patients: typeof S.patients.$inferSelect;
  toothRecords: typeof S.toothRecords.$inferSelect;
  treatments: typeof S.treatments.$inferSelect;
  plans: typeof S.plans.$inferSelect;
  payments: typeof S.payments.$inferSelect;
  prescriptions: typeof S.prescriptions.$inferSelect;
  appointments: typeof S.appointments.$inferSelect;
  acts: typeof S.acts.$inferSelect;
  labOrders: typeof S.labOrders.$inferSelect;
  inventory: typeof S.inventory.$inferSelect;
  expenses: typeof S.expenses.$inferSelect;
};
