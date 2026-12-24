# Setting up accounts and the leaderboard

Typimal works fully offline without any of this. These steps switch on **sign-in with GitHub**, **progress sync across devices** and the **public leaderboard**, using a free [Supabase](https://supabase.com) project.

It takes about 10 minutes, and you need only your Supabase and GitHub accounts: no Google Cloud console.

> Values below are for the main site, `https://midhun-das-l.github.io/typimal/`, on the Supabase project `inazqkgxpzixytivgthr`. If you run a fork, use your own site address and project reference.

## 1. Create the database

1. Open the Supabase dashboard for your project.
2. Go to **SQL Editor → New query**.
3. Paste the whole of [`supabase/schema.sql`](../supabase/schema.sql) and click **Run**.

This creates the `profiles`, `progress` and `sprint_scores` tables with Row Level Security, and the functions the site calls. It's safe to run again after updates.

## 2. Create a GitHub OAuth app

1. Go to [github.com/settings/developers](https://github.com/settings/developers) → **OAuth Apps** → **New OAuth App**.
2. Fill in:
   - **Application name**: `Typimal`
   - **Homepage URL**: `https://midhun-das-l.github.io/typimal/`
   - **Authorization callback URL**: `https://inazqkgxpzixytivgthr.supabase.co/auth/v1/callback`
   - Leave **Enable Device Flow** unticked.
3. Click **Register application**.
4. Copy the **Client ID**, then click **Generate a new client secret** and copy the secret. GitHub shows the secret only once.

## 3. Turn on GitHub in Supabase

1. **Authentication → Sign In / Providers → GitHub**: switch it on, paste the Client ID and Client secret, and save.
2. **Authentication → URL Configuration**:
   - **Site URL**: `https://midhun-das-l.github.io/typimal/`
   - **Redirect URLs**: add `https://midhun-das-l.github.io/typimal/`, and `http://localhost:4173/` for local development.

The redirect URL must match exactly, including the trailing slash. If it isn't on the list, Supabase sends people to the Site URL instead.

## 4. Point the site at the project

[`js/config.js`](../js/config.js) holds the **Project URL**, the **publishable key** (Project Settings → API) and the list of sign-in providers (`authProviders: ['github']`). The publishable key is meant to be public; Row Level Security decides what it can reach.

**Never** put the secret key (`sb_secret_…` or `service_role`) or the GitHub client secret in the site or the repository. The client secret goes only into Supabase.

## 5. Check it works

1. Open the site and click **Sign in with GitHub** (top right), then **Authorize** on GitHub's page.
2. You come back signed in, with a green dot on your avatar once progress has synced.
3. Take the one-minute test. The result shows your rank, and the **Leaderboard** page lists you.
4. Sign in on a second device or browser: your history, XP and creatures appear there too.

## How it works

| Piece | Where |
| --- | --- |
| Sign-in | Supabase Auth with GitHub (or Google), using the OAuth PKCE flow (`js/cloud.js`). No library is loaded; the site calls Supabase's API directly. New users get their GitHub username on the leaderboard and can change it. |
| Sync | One `progress` row per user holding the same JSON as a progress export. Each device merges its data with the cloud copy and uploads the result. Merging keeps the best and the union of everything, and running it twice changes nothing, so nothing is double-counted. |
| Leaderboard | `get_leaderboard()` returns each public user's best one-minute score for today, this week or all time. |
| Scores | Only `submit_sprint()` can add a score. It rejects impossible speeds, a CPM that doesn't match the WPM, too few keystrokes, accuracy under 50%, and more than one score per minute. A determined cheater can still fake a browser request, so treat the leaderboard as a friendly competition. |
| Privacy | Signed-out visitors store nothing outside their browser. Signed-in users store their progress, plus a username and their GitHub profile picture. Hiding yourself from the leaderboard keeps your scores private. **Delete account** removes the account, synced progress and all scores. |

The security rules are tested against a real Postgres database in CI: [`tests/sql/rls.test.sql`](../tests/sql/rls.test.sql). The tests check that users can't read or write each other's progress, can't insert scores directly, can't flood or fake implausible scores, can't rename other users, that private users stay off the leaderboard, and that deleting an account removes everything.

## Free plan notes

Supabase's free plan includes 50,000 monthly active users and a 500 MB database, which is plenty for Typimal. Free projects are **paused after a week without activity**. A paused project means sign-in and the leaderboard stop working, while typing keeps working locally. Resume it with one click in the dashboard, or upgrade to stop pausing.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| GitHub says "The redirect_uri is not associated with this application" | The callback URL in the GitHub app must be exactly `https://inazqkgxpzixytivgthr.supabase.co/auth/v1/callback`. |
| You land on the site but aren't signed in | Add the exact site address (with trailing slash) to Supabase's **Redirect URLs**. |
| "Unsupported provider" | GitHub isn't switched on under Authentication → Sign In / Providers. |
| The leaderboard says it couldn't load | Check that `supabase/schema.sql` was run, and that the project isn't paused. |
| "permission denied for function" | Run `schema.sql` again; it re-applies the function permissions. |

## Adding Google later (optional)

Google sign-in needs a client from the Google Cloud console (Google Auth Platform → Clients → Web application, with the same Supabase callback URL as above). Turn it on under Authentication → Sign In / Providers → Google, then set `authProviders: ['github', 'google']` in `js/config.js`. The sign-in button then offers both.
