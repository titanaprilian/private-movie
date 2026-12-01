import { describe, expect, it } from "vitest";
import { parseScrapedDate } from "../../src";

describe("parseScrapedDate", () => {
  it("parses all 12 Indonesian month names in day-month-year formats", () => {
    const cases: Array<[string, string]> = [
      ["1 Januari 2026", "2026-01-01T00:00:00.000Z"],
      ["14 Februari 2026", "2026-02-14T00:00:00.000Z"],
      ["21 Maret, 2026", "2026-03-21T00:00:00.000Z"],
      ["5 April 2026", "2026-04-05T00:00:00.000Z"],
      ["4 Mei,2026", "2026-05-04T00:00:00.000Z"],
      ["10 Juni 2026", "2026-06-10T00:00:00.000Z"],
      ["7 Juli,2026", "2026-07-07T00:00:00.000Z"],
      ["18 Agustus,2026", "2026-08-18T00:00:00.000Z"],
      ["18 Agustus 2026", "2026-08-18T00:00:00.000Z"],
      ["2 September 2026", "2026-09-02T00:00:00.000Z"],
      ["31 Oktober 2026", "2026-10-31T00:00:00.000Z"],
      ["11 November, 2026", "2026-11-11T00:00:00.000Z"],
      ["25 Desember 2026", "2026-12-25T00:00:00.000Z"],
    ];

    for (const [input, expectedIso] of cases) {
      const parsed = parseScrapedDate(input);
      expect(parsed, `Expected "${input}" to parse`).toBeInstanceOf(Date);
      expect(parsed?.toISOString()).toBe(expectedIso);
      expect(parsed?.toISOString().endsWith("T00:00:00.000Z")).toBe(true);
    }
  });

  it("parses English short and full month names in DMY and MDY formats", () => {
    const cases: Array<[string, string]> = [
      ["1 Jan 2026", "2026-01-01T00:00:00.000Z"],
      ["1 January, 2026", "2026-01-01T00:00:00.000Z"],
      ["28 Feb 2026", "2026-02-28T00:00:00.000Z"],
      ["15 March 2026", "2026-03-15T00:00:00.000Z"],
      ["3 Apr, 2026", "2026-04-03T00:00:00.000Z"],
      ["9 May 2026", "2026-05-09T00:00:00.000Z"],
      ["12 Jun 2026", "2026-06-12T00:00:00.000Z"],
      ["19 July 2026", "2026-07-19T00:00:00.000Z"],
      ["22 Aug 2026", "2026-08-22T00:00:00.000Z"],
      ["30 Sep 2026", "2026-09-30T00:00:00.000Z"],
      ["30 Sept, 2026", "2026-09-30T00:00:00.000Z"],
      ["6 Oct 2026", "2026-10-06T00:00:00.000Z"],
      ["17 Nov 2026", "2026-11-17T00:00:00.000Z"],
      ["24 Dec 2026", "2026-12-24T00:00:00.000Z"],
      ["Jan 1, 2026", "2026-01-01T00:00:00.000Z"],
      ["February 2, 2026", "2026-02-02T00:00:00.000Z"],
      ["Mar 3, 2026", "2026-03-03T00:00:00.000Z"],
      ["April 4, 2026", "2026-04-04T00:00:00.000Z"],
      ["May 5, 2026", "2026-05-05T00:00:00.000Z"],
      ["June 6, 2026", "2026-06-06T00:00:00.000Z"],
      ["Jul 7, 2026", "2026-07-07T00:00:00.000Z"],
      ["August 18, 2026", "2026-08-18T00:00:00.000Z"],
      ["Sept 9, 2026", "2026-09-09T00:00:00.000Z"],
      ["October 10, 2026", "2026-10-10T00:00:00.000Z"],
      ["Nov 11, 2026", "2026-11-11T00:00:00.000Z"],
      ["December 12, 2026", "2026-12-12T00:00:00.000Z"],
    ];

    for (const [input, expectedIso] of cases) {
      const parsed = parseScrapedDate(input);
      expect(parsed, `Expected "${input}" to parse`).toBeInstanceOf(Date);
      expect(parsed?.toISOString()).toBe(expectedIso);
      expect(parsed?.toISOString().endsWith("T00:00:00.000Z")).toBe(true);
    }
  });

  it("parses ISO dates and normalizes full ISO timestamps to UTC midnight", () => {
    const dateOnly = parseScrapedDate("2026-01-01");
    expect(dateOnly?.toISOString()).toBe("2026-01-01T00:00:00.000Z");

    const fullIso = parseScrapedDate("2026-01-01T12:34:56.000Z");
    expect(fullIso?.toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(fullIso?.toISOString().endsWith("T00:00:00.000Z")).toBe(true);

    const leapDay = parseScrapedDate("2024-02-29");
    expect(leapDay?.toISOString()).toBe("2024-02-29T00:00:00.000Z");
  });

  it("handles surrounding whitespace and case-insensitive month names", () => {
    expect(parseScrapedDate("  18 agustus,2026  ")?.toISOString()).toBe(
      "2026-08-18T00:00:00.000Z",
    );
    expect(parseScrapedDate("  JAN 1, 2026 ")?.toISOString()).toBe(
      "2026-01-01T00:00:00.000Z",
    );
  });

  it("returns null for null, undefined, empty, malformed, and invalid calendar dates", () => {
    const invalidInputs: Array<string | null | undefined> = [
      null,
      undefined,
      "",
      "   ",
      "31 Februari 2026",
      "29 Februari 2026",
      "2026-02-30",
      "2026-02-29",
      "2026-13-01",
      "2026-00-10",
      "31 April 2026",
      "0 Januari 2026",
      "not a date",
      "2026-01-01Tnot-a-time",
      "18 Bulan 2026",
    ];

    for (const input of invalidInputs) {
      expect(
        parseScrapedDate(input),
        `Expected ${JSON.stringify(input)} to return null`,
      ).toBeNull();
    }
  });
});
