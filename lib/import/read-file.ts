// Reads a CSV or Excel file in the browser into rows of text cells.
// Parsing here keeps big files off the server (Vercel caps request bodies at 4.5 MB).

export const maxFileBytes = 10 * 1024 * 1024;

export type FileTable = { headers: string[]; data: string[][] };

export async function readFile(file: File): Promise<FileTable> {
  if (file.size > maxFileBytes) throw new Error("This file is over 10 MB. Export a shorter date range.");
  const name = file.name.toLowerCase();
  let rows: string[][];

  if (name.endsWith(".csv")) {
    const Papa = (await import("papaparse")).default;
    rows = await new Promise((resolve, reject) =>
      Papa.parse<string[]>(file, {
        skipEmptyLines: "greedy",
        complete: (result) => resolve(result.data),
        error: reject,
      }),
    );
  } else if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const XLSX = await import("xlsx");
    const book = XLSX.read(await file.arrayBuffer(), { cellDates: true });
    const sheet = book.Sheets[book.SheetNames[0]];
    // raw: false gives the text shown in Excel; dates come out as yyyy-mm-dd.
    rows = XLSX.utils.sheet_to_json<string[]>(sheet, {
      header: 1,
      raw: false,
      dateNF: "yyyy-mm-dd",
      blankrows: false,
      defval: "",
    });
  } else {
    throw new Error("Choose a .csv or .xlsx file.");
  }

  const [headerRow, ...data] = rows.map((row) => row.map((cell) => String(cell ?? "")));
  if (!headerRow || data.length === 0) throw new Error("This file has no transactions in it.");
  return { headers: headerRow.map((h, i) => h.replace(/^﻿/, "").trim() || `Column ${i + 1}`), data };
}
