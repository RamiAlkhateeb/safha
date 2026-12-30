# Accounts

Optional. They use the Supabase project of Zubda (repo `Courses`), so one email and password works in both apps.
Without the two build variables below there is no account button, no request, and nothing leaves the browser.

## What the account keeps

One table, `public.safha_state` (`supabase/migrations/0001_safha_state.sql`): a row per reader and kind. A reader can
reach only their own rows.

| Kept | Stays on the device |
| --- | --- |
| Place in each book of the app, highlights and notes, bookmarks, libraries, reading time and goal, free books taken off the shelf | Added books, with the place and marks in them; text settings |

- Both sides are compared with the copy they last had in common, so what was deleted on one device is deleted on the other.
- Each row has a number that goes up with every change, and the app saves only over the number it has read. Two devices
  can't overwrite each other: the later one reads again, merges and saves.
- Before the first sign-in, what is on the device joins the account. If the device last belonged to a **different**
  account, that person's data is replaced and not mixed in.
- Signing out is for this app on this device only, and leaves what was read on the device.
- **Deleting the account deletes it in Zubda too**, with Zubda's progress. It uses Zubda's `delete_my_account()`.

## Set-up, once

1. **Table**: Supabase, SQL Editor, New query, paste `supabase/migrations/0001_safha_state.sql`, Run.
2. **Addresses**: Authentication, URL Configuration, Redirect URLs. Add, and leave Zubda's and the Site URL as they are:
   - `https://ramialkhateeb.github.io/safha/account`
   - `https://ramialkhateeb.github.io/safha/new-password`
   - `http://localhost:5173/account` and `http://localhost:5173/new-password` (already there for Zubda)
3. **Keys**: in this repository on GitHub, Settings, Secrets and variables, Actions: `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY`, the same values as in Zubda's repository. Never a secret or `service_role` key.
4. The next deploy has accounts. For local work, copy `.env.example` to `.env.local`.

Settings shared with Zubda, not to be changed for one app alone: email sign-in on, "Confirm email" off, password of at
least 8. The emails' text is shared too.

## Tests

`tests/sync.test.ts` has the merge rules. `e2e/account.spec.ts` runs against a project that does not exist and is answered
in the test (`e2e/fakeSupabase.ts`), so no test reaches a real database.
