# Video distribution — unavoidable human steps

**Do not** reopen HeyGen sessions from this agent (prior access failed; commercials already verified completed elsewhere).

## Blocker: MP4s not in this workspace

As of the latest agent check, these files are **absent** from `video/mp4/` and elsewhere on the VM:

| Required path |
|---------------|
| `supabase/proposals/acquisition/video/mp4/nchf-family-acquisition.mp4` |
| `supabase/proposals/acquisition/video/mp4/nchf-owner-acquisition.mp4` |
| `supabase/proposals/acquisition/video/mp4/nchf-brand-awareness.mp4` |

**Action:** Attach or copy the three supplied MP4s into that folder (or upload them in chat so they land under `/opt/cursor/artifacts/` and tell the agent). Prefer vertical **1080×1920** H.264 if that is the approved master.

Once present, the agent will:

1. Run `validate_mp4s.sh` (codec/resolution/audio/subs + live URL checks)  
2. Complete branding/disclaimer verification against `prepublish_verification.md`  
3. Publish the prepared **18** organic placements (`placement_schedule_7day.md`) on existing accounts  
4. Record permalinks / engagement in `publication_log.csv`

## Also required for publish

Authentication on the six **existing** business accounts (Facebook, Instagram, TikTok, YouTube, LinkedIn, Pinterest) in the agent browser — only if the agent is to press Publish. Otherwise publish manually with `platform_copy.md` and paste permalinks into `publication_log.csv`.

## Forbidden

Paid ads/boosts, new accounts, new subscriptions, production code changes, HeyGen re-download loops.
