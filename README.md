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

The Club Interest Edge Function in this repository is disabled and returns HTTP `410 Gone`. If an older version of that function is already deployed, redeploy the disabled version from the repository folder:

```powershell
cd .\asu-club-match
supabase functions deploy club-interest
```

This prevents future requests to that deployed function from being processed. It does not delete any data that may already be in a Supabase database.

## Optional: enable Ask Club Match

The assistant sends the current question, up to three previous chat turns, and a few relevant public club and event listings to the Supabase Edge Function, which uses OpenAI to generate a reply. It does not send the saved recommendation profile, email, attendance history, or locally added events. The chat is not saved by the site. Avoid entering sensitive information.

The assistant needs a configured backend and cannot work when the page is opened directly with `file://`. For local testing, serve the site at `http://localhost:8000` and set `CLUB_INTEREST_ALLOWED_ORIGIN` to exactly `http://localhost:8000`. For a public deployment, use your HTTPS site's origin instead. Only one origin is allowed at a time, so update this secret when switching between local testing and production.

To enable it:

1. Create a Supabase project and install the Supabase CLI. On Windows, one option is to install [Scoop](https://scoop.sh/) and then run:

   ```powershell
   scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
   scoop install supabase
   supabase --version
   ```

   See the [Supabase CLI guide](https://supabase.com/docs/guides/local-development/cli/getting-started) for other installation options. Enable the `pg_cron` extension in Supabase under **Database → Extensions**.
2. From the repository folder, link the project and apply the database migrations:

   ```powershell
   cd .\asu-club-match
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```

   This applies the SQL migrations in `supabase/migrations`. The club-interest tables are legacy schema; the club-interest function remains disabled.
3. In Supabase **Project Settings → Edge Functions → Secrets**, set:
   - `OPENAI_API_KEY` — your OpenAI API key
   - `CLUB_ASSISTANT_RATE_LIMIT_SECRET` — a long random secret, at least 32 characters
   - `CLUB_INTEREST_ALLOWED_ORIGIN` — your site's origin only, without a path (for example `https://<owner>.github.io`)
4. Deploy the assistant function:

   ```powershell
   supabase functions deploy club-assistant
   ```
5. In `asu-club-match/club-interest-config.js`, set the public Supabase URL and public anon/publishable key:

   ```js
   window.CLUB_INTEREST_CONFIG = {
     supabaseUrl: 'https://<your-project-ref>.supabase.co',
     supabaseAnonKey: '<your-public-anon-or-publishable-key>'
   };
   ```

   Despite its legacy filename, this config is used by the assistant only; the Club Interest demo does not use it. Never put an OpenAI API key, Supabase service-role key, or other secret in it. Push the updated files and reload the HTTPS site.

The assistant allows up to 60 requests per network address per hour. `OPENAI_MODEL` is optional and defaults to `gpt-4o-mini`. Do not paste API keys into chat or commit secrets to the repository.
