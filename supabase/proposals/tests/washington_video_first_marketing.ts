import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";

test("video-first distribution pack has 18 placements and six platforms", () => {
  const proposal = readFileSync(
    "supabase/proposals/20261128230000_video_first_marketing_distribution.md",
    "utf8",
  );
  assert.match(proposal, /18 organic placements/i);
  assert.match(proposal, /HeyGen/i);
  assert.doesNotMatch(proposal, /should enable production GA|approve paid ad launch/i);

  assert.equal(existsSync("supabase/proposals/acquisition/video/platform_copy.md"), true);
  assert.equal(existsSync("supabase/proposals/acquisition/video/placement_schedule_7day.md"), true);
  assert.equal(existsSync("supabase/proposals/acquisition/video/prepublish_verification.md"), true);
  assert.equal(existsSync("supabase/proposals/acquisition/video/publication_log.csv"), true);

  const schedule = readFileSync(
    "supabase/proposals/acquisition/video/placement_schedule_7day.md",
    "utf8",
  );
  assert.match(schedule, /\|\s*\*\*Total\*\*\s*\|\s*\*\*18\*\*/);
  for (const p of ["Facebook", "Instagram", "TikTok", "YouTube", "LinkedIn", "Pinterest"]) {
    assert.match(schedule, new RegExp(p, "i"));
  }

  const log = readFileSync(
    "supabase/proposals/acquisition/video/publication_log.csv",
    "utf8",
  )
    .trim()
    .split("\n");
  assert.equal(log.length, 19); // header + 18

  const copy = readFileSync("supabase/proposals/acquisition/video/platform_copy.md", "utf8");
  assert.match(copy, /independent informational directory/i);
  assert.match(copy, /nationalcarehomefinder\.com\/washington/);
  assert.match(copy, /owner\?mode=login/);
});
