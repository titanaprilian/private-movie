import { describe, expect, it } from "vitest";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { createMediaServiceInternal } from "../../../src/internal/media/service";

const NONCE_ACTION = "aa1208d27f29ca340c92c66d1926f13f";
const MIRROR_ACTION = "2a3505c93b0035d3f455df82bf976b84";

const mirrorPayload = Buffer.from(
  JSON.stringify({ id: 101, i: 0, q: "720p" }),
).toString("base64");

const sampleEpisodeHtml = `
<div id="venkonten">
  <h1 class="posttl">Example Anime Episode 1 Subtitle Indonesia</h1>
  <div class="responsive-embed-stream">
    <iframe src="https://embed.example.com/initial"></iframe>
  </div>
  <div class="mirrorstream">
    <ul class="m720p">
      <li><a data-content="${mirrorPayload}">odstream</a></li>
    </ul>
  </div>
</div>
<script>
  $.ajax({ action: "${NONCE_ACTION}" });
  $.ajax({ nonce: res.data, action: "${MIRROR_ACTION}" });
</script>
`;

describe("createMediaServiceInternal previewScrape", () => {
  it("POSTs mirror resolution requests to the episode URL origin ajax endpoint", async () => {
    const sourceUrl = "https://otakudesu.show/episode/example-anime-episode-1/";
    const postedUrls: string[] = [];

    const mockFetch = {
      async get(url: string) {
        if (url === sourceUrl) return sampleEpisodeHtml;
        throw new Error(`Unexpected GET ${url}`);
      },
      async post(url: string, body: string) {
        postedUrls.push(url);
        const params = new URLSearchParams(body);
        if (params.get("action") === NONCE_ACTION) {
          return JSON.stringify({ data: "nonce-abc" });
        }
        if (params.get("action") === MIRROR_ACTION) {
          const html =
            '<div id="pembed"><iframe src="https://player.example.com/embed/1"></iframe></div>';
          return JSON.stringify({ data: Buffer.from(html).toString("base64") });
        }
        throw new Error(`Unexpected POST action: ${params.get("action")}`);
      },
    };

    const service = createMediaServiceInternal(
      {} as PgDatabase<PgQueryResultHKT>,
      { fetchHtml: mockFetch },
    );

    const result = await service.previewScrape({
      sourceUrl,
      source: "otakudesu",
      html: sampleEpisodeHtml,
    });

    expect(postedUrls).toEqual([
      "https://otakudesu.show/wp-admin/admin-ajax.php",
      "https://otakudesu.show/wp-admin/admin-ajax.php",
    ]);
    expect(result.episode.videoSources).toEqual([
      {
        type: "embed",
        url: "https://player.example.com/embed/1",
        label: "odstream",
        quality: "720p",
      },
    ]);
  });
});
