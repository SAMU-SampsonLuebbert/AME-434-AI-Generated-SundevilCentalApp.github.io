# AME-434-AI-Generated-SundevilCentalApp.github.io

## Open the website in a browser

[https://samu-sampsonluebbert.github.io/AME-434-AI-Generated-SundevilCentalApp.github.io/asu-club-match/
](https://samu-sampsonluebbert.github.io/AME-434-AI-Generated-SundevilCentalApp.github.io/asu-club-match/)

## What works without a backend

- Club browsing, recommendations, events, and the Club Interest demo run in the browser.
- The club catalog is bundled in `asu-club-match/clubs-data.js`; no server or database is needed to load it.
- The recommendation profile, feedback, attendance history, and locally added club events are saved in that browser's local storage. They are not shared across browsers or devices.
- **Club Interest is a demo.** It validates the form locally, then clears the fields. It does not send, save, or share the email address or interests, and it does not match people or send email.
- Ask Club Match needs the optional Supabase setup below. Without it, the rest of the site still works.

The Club Interest Edge Function in this repository is disabled and returns HTTP `410 Gone`. If an older version is already deployed, update it in the Supabase Dashboard under **Edge Functions** by replacing its source with `asu-club-match/supabase/functions/club-interest/index.ts` and deploying the update. This prevents future requests to that function from being processed. It does not delete any data that may already be in a Supabase database.

## Optional: enable Ask Club Match without installing tools

The assistant sends the current question, up to three previous chat turns, and a few relevant public club and event listings to the Supabase Edge Function, which uses OpenAI to generate a reply. It does not send the saved recommendation profile, email, attendance history, or locally added events. The chat is not saved by the site. Avoid entering sensitive information.

No Supabase SDK, CLI, or other local package is required. The website already calls the Edge Function using browser `fetch`. You do need a Supabase project and an OpenAI API key; those cannot be created automatically by the repository.

1. Create a project in the [Supabase Dashboard](https://supabase.com/dashboard). Under **Database → Extensions**, enable `pg_cron`.
2. In **SQL Editor**, open `asu-club-match/supabase/migrations/20261123190000_club_assistant_rate_limit.sql` from this repository, copy its contents, and run them in the editor. This creates the assistant's rate-limit table and function. You do not need to run the legacy Club Interest migration for the assistant.
3. In the project's **Edge Functions** page, choose **Deploy a new function → Via Editor**. Name it `club-assistant`, copy the contents of `asu-club-match/supabase/functions/club-assistant/index.ts` into the editor, and deploy. Set **Verify JWT** to off, matching `supabase/config.toml`. Dashboard edits are not synced back to this repository, so keep the two copies aligned if you change the function later.
4. In Supabase **Project Settings → Edge Functions → Secrets**, set:
   - `OPENAI_API_KEY` — your OpenAI API key
   - `CLUB_ASSISTANT_RATE_LIMIT_SECRET` — a long random secret, at least 32 characters
   - `CLUB_INTEREST_ALLOWED_ORIGIN` — the page's origin only, without a path or trailing slash (for example `https://<owner>.github.io`)
5. In Supabase **Project Settings → API Keys**, copy the Project URL and public anon/publishable key. Set them in `asu-club-match/club-interest-config.js`:

   ```js
   window.CLUB_INTEREST_CONFIG = {
     supabaseUrl: 'https://<your-project-ref>.supabase.co',
     supabaseAnonKey: '<your-public-anon-or-publishable-key>'
   };
   ```

   Despite its legacy filename, this config is used by the assistant only; the Club Interest demo does not use it. Never put an OpenAI API key, Supabase service-role key, or other secret in it.
6. Publish the site with GitHub Pages and use its HTTPS URL. The assistant cannot run from a `file://` URL. Set `CLUB_INTEREST_ALLOWED_ORIGIN` to the URL's origin (for example `https://<owner>.github.io`, not the full page path). The function accepts one origin at a time; update the secret if the origin changes.

The assistant allows up to 60 requests per network address per hour. `OPENAI_MODEL` is optional and defaults to `gpt-4o-mini`. Do not paste API keys into chat or commit secrets to the repository.
