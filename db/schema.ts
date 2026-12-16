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

// ---------------------------------------------------------------------------
// Auth tables, managed by Better Auth (fields from @better-auth/core getAuthTables).
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const session = pgTable(
  "session",
  {
    id: text().primaryKey(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    token: text().notNull().unique(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .$onUpdate(() => new Date()),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index().on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (t) => [index().on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [index().on(t.identifier)],
);

// Login rate limits live in the database: serverless instances don't share memory.
export const rateLimit = pgTable("rate_limit", {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: "number" }).notNull(),
});

// ---------------------------------------------------------------------------
// App tables. Every row belongs to one user; deleting the user deletes it all.
// Money is stored as integer sen (RM 186.40 = 18640), never as floats.
// ---------------------------------------------------------------------------

const userId = () =>
  text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

export const transactionType = pgEnum("transaction_type", ["income", "expense"]);

export const categories = pgTable(
  "categories",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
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
  userId: userId(),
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
    userId: userId(),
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
  userId: userId().primaryKey(),
  currency: text().notNull().default("MYR"),
  weekStartsOn: smallint().notNull().default(1), // 0 = Sunday, 1 = Monday
  dateFormat: text().notNull().default("d MMM yyyy"),
  theme: text().notNull().default("system"),
  duplicateRule: text().notNull().default("skip"),
  autoCategorise: boolean().notNull().default(true),
  ignoreTransfers: boolean().notNull().default(true),
});
