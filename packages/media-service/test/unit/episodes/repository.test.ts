import { describe, expect, it, vi } from "vitest";
import { episodes, videoSources } from "@repo/db";
import { createEpisodeRepositoryInternal } from "../../../src/internal/episodes/repository";

function buildMockDb() {
  const capturedSets: Array<Record<string, unknown>> = [];
  const episodeRow = {
    id: "ep-1",
    seasonId: "season-1",
    title: "Episode 1",
    order: 1,
    description: null,
    duration: null,
    thumbnailUrl: null,
    rating: null,
    airDate: null,
    tmdbSeasonNumber: null,
    tmdbEpisodeNumber: null,
    isUnassigned: false,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
  };

  const db = {
    update: vi.fn((table: unknown) => {
      if (table !== episodes) throw new Error("Unexpected table");
      return {
        set: vi.fn((data: Record<string, unknown>) => {
          capturedSets.push(data);
          return {
            where: vi.fn(() => ({
              returning: vi.fn(async () => [{ ...episodeRow, ...data }]),
            })),
          };
        }),
      };
    }),
    select: vi.fn(() => ({
      from: vi.fn((table: unknown) => {
        if (table === videoSources) {
          return {
            where: vi.fn(() => ({
              orderBy: vi.fn(async () => []),
            })),
          };
        }
        return {
          where: vi.fn(async () => []),
        };
      }),
    })),
  };

  return { db, capturedSets };
}

describe("episode repository updateEpisode airDate", () => {
  it("persists airDate when provided as Date or null, and omits when undefined", async () => {
    const { db, capturedSets } = buildMockDb();
    const repo = createEpisodeRepositoryInternal(db as any);

    const airDate = new Date("2026-05-10T00:00:00.000Z");
    const res1 = await repo.updateEpisode("ep-1", { airDate });
    expect(capturedSets[0]?.airDate).toEqual(airDate);
    expect(res1.airDate).toEqual(airDate);

    const res2 = await repo.updateEpisode("ep-1", { airDate: null });
    expect("airDate" in capturedSets[1]!).toBe(true);
    expect(capturedSets[1]?.airDate).toBeNull();
    expect(res2.airDate).toBeNull();

    await repo.updateEpisode("ep-1", { title: "New Title" });
    expect("airDate" in capturedSets[2]!).toBe(false);
  });
});
