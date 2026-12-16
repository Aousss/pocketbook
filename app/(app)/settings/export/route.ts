import Papa from "papaparse";
import { getSession } from "@/lib/session";
import { exportRows } from "@/db/queries/settings";

/** Downloads every transaction as CSV, in the same columns the import page understands. */
export async function GET() {
  const session = await getSession();
  if (!session) return new Response("Sign in to export your data.", { status: 401 });

  const rows = await exportRows(session.user.id);
  const csv = Papa.unparse(
    {
      fields: ["Date", "Description", "Amount", "Type", "Category", "Account", "Note", "Excluded"],
      data: rows.map((r) => [
        r.date,
        r.description,
        r.amountSen / 100, // a number, so a negative amount isn't escaped as a formula
        r.type,
        r.category ?? "",
        r.account ?? "",
        r.note ?? "",
        r.excluded ? "yes" : "no",
      ]),
    },
    { escapeFormulae: true }, // stop spreadsheet apps running a description like "=HYPERLINK(...)"
  );
  const today = new Date().toISOString().slice(0, 10);
  return new Response(`﻿${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pocketbook-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
