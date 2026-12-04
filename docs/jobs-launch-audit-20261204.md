# 华人工作 launch audit — December 4, 2026

## Verified and deployed

- PR #778 merged as `dc6e91b065b1cb21357eefcbf416fb1f819077ac`.
- Production Netlify deploy `6b13331d9e7f8935c8265e44` is ready.
- Production API smoke passed: 法拉盛/Flushing, Woodside/伍德赛德, ZIP 11377, 厨师/cook. The last pair returned the same seven nearby job IDs at verification. This is reviewed occupation synonym matching, not full automatic translation.
- Nearby web pagination retained its radius, returned 30 rows on each page with no overlap in this check, and displayed approximate geographic centers on the map. Native pagination now also retains its radius.
- Only user-owned jobs advertise platform messaging. No employer user ID is exposed in the public API. Native job details open the existing website contact/inbox for those employers.
- Explicit source work locations outrank city words in job titles. Foreign/unverifiable locations are held. Both source languages use prohibited-content checks; newly detected risky existing rows are removed from public results without overriding existing manual holds.

## Messaging verification

The database migration corrects the formerly unqualified employer reference in conversation/contact-event policies. An invoker RPC computes latest previews and unread flags per conversation without a global history cutoff. Participants can close/block open conversations; only jobs administrators can reopen them.

`tests/sql/jobs-message-integrity.sql` uses random fake users/listing/conversation inside a rolled-back transaction. It passed bilingual send/reply, recipient-read updates, outsider isolation, rejection of forged employer/sender identity, immutable bodies, and rejection of closed-thread sending/reopening. No real users received test messages and no fixtures remain.

Runtime tests cover stale thread results, duplicate submits, retained drafts after errors, logout cleanup, polling after status changes, and retry after a committed message loses its response. The latter reuses a message ID and checks an existing duplicate before reporting success. Chat bodies, names and previews remain outside automatic UI translation.

34 Node tests and existing jobs/i18n contracts passed locally. Post-migration critical security checks returned no issues. An unauthenticated browser showed only the sign-in form, not inbox contents.

## Collection

The `jobs` automation switch was found disabled and restored at the user's instruction; the global switch was already enabled. First manual run `47427880083` skipped collection, so its success is not evidence of collection. Replacement run `47428232345`, job `145374479999`, actually collected and published.

At the 21:43 UTC database check: 85 new rows in this session, 157 created on December 4 in America/New_York, and 12,255 currently public jobs. Collection was still expanding, so these are a checkpoint, not the final run total. Existing twice-daily collection scheduling remains in place.

## Native release checkpoint

Native source `8a868ba302183c96cd2e9a3fe1ffd555dbc26dc3` is being validated by run `47430041906`. The TestFlight workflow requires that exact run to succeed and requires an unchanged native folder before uploading. Do not describe its new binary as uploaded until signing/upload evidence is checked. Previous build 3 was processed and attached to version 1.0.0; it does not contain these new native changes.

App Review is not submitted. Real-device acceptance, screenshots, privacy/age-rating declarations, and website account-deletion acceptance remain release gates.
