# AME-434-AI-Generated-SundevilCentalApp.github.io

## Club interest matching setup

The `asu-club-match` site includes an opt-in Club Interest form backed by Supabase and Resend. It stores only submitted email addresses and club-interest phrases (not recommendation profiles). Email addresses are verified before counting toward the three-person threshold. Each notification is sent as an individual email. Users can unsubscribe from a topic using its notification link or remove all their stored interests using the link in their confirmation email.

To enable submissions:

1. Create a Supabase project, enable the `pg_cron` extension, and apply `asu-club-match/supabase/migrations/20261123180000_club_interest.sql`. The migration removes unconfirmed submissions after their 24-hour expiry.
2. Set the Supabase Edge Function secrets `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CLUB_INTEREST_SITE_URL` (the full public URL to `index.html`), and `CLUB_INTEREST_ALLOWED_ORIGIN` (the site origin without a path, such as `https://example.github.io`).
3. Deploy `asu-club-match/supabase/functions/club-interest` with JWT verification disabled as specified in `supabase/config.toml`.
4. Set `supabaseUrl` and the public Supabase anon key in `asu-club-match/club-interest-config.js`. The anon key is intended for browser use; the database tables have no public read/write policies. Never put the service-role key or Resend key in this file.

The app does not send or store interest submissions until Supabase and Resend are configured. Related phrases are matched using the alias list in the Edge Function; unmatched phrases match only their normalized wording. A confirmation link expires after 24 hours.

## Opening the club app

Open `asu-club-match/index.html` directly in a browser to browse the bundled club catalog and event listings; the catalog no longer depends on a JSON `fetch`, which browsers commonly block on `file://` pages. `clubs.json` remains the data source/export, and `asu-club-match/clubs-data.js` is its browser-loadable bundle. After updating the JSON, regenerate the bundle with `asu-club-match/build-clubs-data.ps1`. The LLM assistant and shared email matching still require the configured Supabase backend and an internet connection.

## Club Match assistant setup

The **Ask Club Match** tab sends the current question, up to three previous chat turns, and a small set of relevant public club/event records to OpenAI. It does not send the browser-stored recommendation profile, email address, attendance history, or locally created events; the site does not persist the chat. OpenAI processes the prompt to generate each reply. A keyed hash of the network address is temporarily used for rate limiting and deleted after 48 hours.

To enable the assistant in the same Supabase project:

1. Apply `asu-club-match/supabase/migrations/20261123190000_club_assistant_rate_limit.sql` after the club-interest migration and after enabling `pg_cron`.
2. Set the Edge Function secrets `OPENAI_API_KEY` and `CLUB_ASSISTANT_RATE_LIMIT_SECRET` (use a long random secret). Set `CLUB_INTEREST_ALLOWED_ORIGIN` to the site origin if it is not already configured.
3. Deploy `asu-club-match/supabase/functions/club-assistant`. The client uses the existing public Supabase URL and anon key in `asu-club-match/club-interest-config.js`; never put the OpenAI key or service-role key in the browser.

The function allows up to 60 requests per network address per hour. `OPENAI_MODEL` is optional and defaults to `gpt-4o-mini`.
