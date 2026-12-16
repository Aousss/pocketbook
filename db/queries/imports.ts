import "server-only";
import { and, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { categories, imports, settings, transactions } from "@/db/schema";
import { rowKey, type ImportRow } from "@/lib/import/rows";

// Every function takes the signed-in user's id. Never pass an id from the browser.

export function listImports(userId: string) {
  return db
    .select()
    .from(imports)
    .where(eq(imports.userId, userId))
    .orderBy(desc(imports.importedAt))
    .limit(10);
}

export async function getImport(userId: string, importId: string) {
  const [item] = await db
    .select()
    .from(imports)
    .where(and(eq(imports.userId, userId), eq(imports.id, importId)));
  if (!item) return null;
  const [range] = await db
    .select({
      firstDate: sql<string | null>`min(${transactions.date})`,
      lastDate: sql<string | null>`max(${transactions.date})`,
    })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.importId, importId)));
  return { ...item, ...range };
}

/** How many of these keys are already saved (duplicates of earlier imports). */
export async function countExistingKeys(userId: string, keys: string[]) {
  let count = 0;
  for (let i = 0; i < keys.length; i += 5000) {
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), inArray(transactions.hash, keys.slice(i, i + 5000))));
    count += row.n;
  }
  return count;
}

// Colours for categories created from a file, taken from the design's theme.
const newCategoryColours = ["#514de2", "#007a6d", "#3b82f6", "#f59e0b", "#e11d48", "#16a34a", "#626a74"];

/**
 * Saves one batch of rows. The first batch creates the import record.
 * All in one database transaction: a failed batch saves nothing, and because
 * duplicates are skipped, importing the same file again safely finishes the job.
 */
export async function saveImportBatch(
  userId: string,
  input: { importId: string | null; fileName: string; totalRows: number; rows: ImportRow[] },
) {
  return db.transaction(async (tx) => {
    let importId = input.importId;
    if (importId) {
      const [own] = await tx
        .select({ id: imports.id })
        .from(imports)
        .where(and(eq(imports.id, importId), eq(imports.userId, userId)));
      if (!own) throw new Error("Import not found");
    } else {
      const [created] = await tx
        .insert(imports)
        .values({
          userId,
          fileName: input.fileName,
          rowCount: input.totalRows,
          newCount: 0,
          duplicateCount: 0,
          autoCategorisedCount: 0,
        })
        .returning({ id: imports.id });
      importId = created.id;
    }

    const [prefs] = await tx.select().from(settings).where(eq(settings.userId, userId));
    const autoCategorise = prefs?.autoCategorise ?? true;
    const ignoreTransfers = prefs?.ignoreTransfers ?? true;

    // Category names from the file: reuse existing ones (any case), create the rest.
    const categoryIds = new Map<string, string>();
    const loadCategories = async () => {
      const all = await tx
        .select({ id: categories.id, name: categories.name })
        .from(categories)
        .where(eq(categories.userId, userId));
      for (const c of all) categoryIds.set(c.name.toLowerCase(), c.id);
      return all.length;
    };
    const existingCount = await loadCategories();
    const newNames = [
      ...new Map(
        input.rows
          .filter((r) => r.category && !categoryIds.has(r.category.toLowerCase()))
          .map((r) => [r.category!.toLowerCase(), r.category!]),
      ).values(),
    ];
    if (newNames.length) {
      await tx
        .insert(categories)
        .values(
          newNames.map((name, i) => ({
            userId,
            name,
            colour: newCategoryColours[(existingCount + i) % newCategoryColours.length],
          })),
        )
        .onConflictDoNothing();
      await loadCategories();
    }

    // Rows without a category: reuse the category last used for the same description.
    const learned = new Map<string, string>();
    if (autoCategorise) {
      const descriptions = [
        ...new Set(input.rows.filter((r) => !r.category).map((r) => r.description.toLowerCase())),
      ];
      if (descriptions.length) {
        const past = await tx
          .selectDistinctOn([sql`lower(${transactions.description})`], {
            description: sql<string>`lower(${transactions.description})`,
            categoryId: transactions.categoryId,
          })
          .from(transactions)
          .where(
            and(
              eq(transactions.userId, userId),
              isNotNull(transactions.categoryId),
              inArray(sql`lower(${transactions.description})`, descriptions),
            ),
          )
          .orderBy(sql`lower(${transactions.description})`, desc(transactions.date));
        for (const p of past) if (p.categoryId) learned.set(p.description, p.categoryId);
      }
    }

    const autoKeys = new Set<string>();
    const values = input.rows.map((r) => {
      const hash = rowKey(r);
      let categoryId = r.category ? (categoryIds.get(r.category.toLowerCase()) ?? null) : null;
      if (!categoryId && learned.has(r.description.toLowerCase())) {
        categoryId = learned.get(r.description.toLowerCase())!;
        autoKeys.add(hash);
      }
      return {
        userId,
        importId,
        date: r.date,
        description: r.description,
        amountSen: r.amountSen,
        type: r.type,
        categoryId,
        account: r.account,
        excluded: ignoreTransfers && r.isTransfer,
        sourceRow: r.sourceRow,
        hash,
      };
    });

    const insertedKeys = new Set<string>();
    for (let i = 0; i < values.length; i += 1000) {
      const inserted = await tx
        .insert(transactions)
        .values(values.slice(i, i + 1000))
        .onConflictDoNothing({ target: [transactions.userId, transactions.hash] })
        .returning({ hash: transactions.hash });
      for (const row of inserted) insertedKeys.add(row.hash);
    }

    const result = {
      importId,
      inserted: insertedKeys.size,
      duplicates: values.length - insertedKeys.size,
      autoCategorised: [...autoKeys].filter((k) => insertedKeys.has(k)).length,
    };
    await tx
      .update(imports)
      .set({
        newCount: sql`${imports.newCount} + ${result.inserted}`,
        duplicateCount: sql`${imports.duplicateCount} + ${result.duplicates}`,
        autoCategorisedCount: sql`${imports.autoCategorisedCount} + ${result.autoCategorised}`,
      })
      .where(eq(imports.id, importId));
    return result;
  });
}
