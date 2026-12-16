import {
  bigint,
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// userId columns get a foreign key to Better Auth's user table in phase 2.
// Money is stored as integer sen (RM 186.40 = 18640), never as floats.

export const transactionType = pgEnum("transaction_type", ["income", "expense"]);

export const categories = pgTable(
  "categories",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text().notNull(),
    name: text().notNull(),
    colour: text().notNull(),
    budgetSen: bigint({ mode: "number" }),
    rollover: boolean().notNull().default(false),
    alertAt90: boolean("alert_at_90").notNull().default(false),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex().on(t.userId, t.name)],
);

export const imports = pgTable("imports", {
  id: uuid().primaryKey().defaultRandom(),
  userId: text().notNull(),
  fileName: text().notNull(),
  importedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  rowCount: integer().notNull(),
  newCount: integer().notNull(),
  duplicateCount: integer().notNull(),
  autoCategorisedCount: integer().notNull(),
});

export const transactions = pgTable(
  "transactions",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text().notNull(),
    date: date({ mode: "string" }).notNull(),
    description: text().notNull(),
    amountSen: bigint({ mode: "number" }).notNull(), // positive = income, negative = expense
    type: transactionType().notNull(),
    categoryId: uuid().references(() => categories.id, { onDelete: "set null" }),
    account: text(),
    note: text(),
    excluded: boolean().notNull().default(false), // "Leave out of reports"
    importId: uuid().references(() => imports.id, { onDelete: "set null" }),
    sourceRow: integer(),
    hash: text().notNull(), // date + amount + description, for duplicate detection
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index().on(t.userId, t.date),
    index().on(t.userId, t.categoryId),
    uniqueIndex().on(t.userId, t.hash),
  ],
);

export const settings = pgTable("settings", {
  userId: text().primaryKey(),
  currency: text().notNull().default("MYR"),
  weekStartsOn: smallint().notNull().default(1), // 0 = Sunday, 1 = Monday
  dateFormat: text().notNull().default("d MMM yyyy"),
  theme: text().notNull().default("system"),
  duplicateRule: text().notNull().default("skip"),
  autoCategorise: boolean().notNull().default(true),
  ignoreTransfers: boolean().notNull().default(true),
});
