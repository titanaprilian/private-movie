const MONTH_MAP: Record<string, number> = {
  // Indonesian + shared English month names
  januari: 0,
  februari: 1,
  maret: 2,
  april: 3,
  mei: 4,
  juni: 5,
  juli: 6,
  agustus: 7,
  september: 8,
  oktober: 9,
  november: 10,
  desember: 11,

  // English full names & abbreviations
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  oct: 9,
  october: 9,
  nov: 10,
  dec: 11,
  december: 11,
};

const ISO_DATE_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/i;
const DMY_RE = /^(\d{1,2})\s+([a-zA-Z]+)\.?(?:\s*,\s*|\s+)(\d{4})$/;
const MDY_RE = /^([a-zA-Z]+)\.?\s+(\d{1,2})(?:\s*,\s*|\s+)(\d{4})$/;

function buildValidatedUtcDate(
  year: number,
  monthIndex: number,
  day: number,
): Date | null {
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(monthIndex) ||
    !Number.isInteger(day) ||
    monthIndex < 0 ||
    monthIndex > 11 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const date = new Date(Date.UTC(year, monthIndex, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== monthIndex ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

/**
 * Parse a scraped date string (ISO, Indonesian, or English) into a UTC midnight Date.
 * Returns null for empty, unparseable, or invalid calendar dates.
 */
export function parseScrapedDate(raw: string | null | undefined): Date | null {
  if (raw == null) {
    return null;
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const isoMatch = ISO_DATE_RE.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthIndex = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    return buildValidatedUtcDate(year, monthIndex, day);
  }

  const dmyMatch = DMY_RE.exec(trimmed);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const monthIndex = MONTH_MAP[dmyMatch[2].toLowerCase()];
    const year = Number(dmyMatch[3]);
    if (monthIndex === undefined) {
      return null;
    }
    return buildValidatedUtcDate(year, monthIndex, day);
  }

  const mdyMatch = MDY_RE.exec(trimmed);
  if (mdyMatch) {
    const monthIndex = MONTH_MAP[mdyMatch[1].toLowerCase()];
    const day = Number(mdyMatch[2]);
    const year = Number(mdyMatch[3]);
    if (monthIndex === undefined) {
      return null;
    }
    return buildValidatedUtcDate(year, monthIndex, day);
  }

  return null;
}
