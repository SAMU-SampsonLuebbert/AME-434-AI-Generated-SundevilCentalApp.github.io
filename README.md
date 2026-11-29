# AME-434-AI-Generated-SundevilCentalApp.github.io

## Club interest email setup

The Club Interest form is not live until you connect a Supabase project and a Resend sender. **Do not open `index.html` with `file://` to submit emails**: local-file pages have an opaque browser origin and the Edge Function rejects them. Club browsing works locally, but email submissions must come from the hosted HTTPS site.

1. **Host the site over HTTPS.** Enable GitHub Pages (or another HTTPS static host) for this repository and open the deployed `asu-club-match/index.html` URL. Use that exact URL in the next step.
2. **Create a Supabase project.** In Supabase, enable the `pg_cron` extension under Database → Extensions. Install the Supabase CLI and run these commands from `asu-club-match`:

   ```powershell
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```

   `db push` applies both SQL migrations in `supabase/migrations`.
3. **Set up Resend.** Create a Resend account, verify a sender domain you control, and create an API key. For `RESEND_FROM_EMAIL`, use a sender on that verified domain (for example `Sun Devil Club Match <clubs@yourdomain.edu>`). A sender that Resend has not verified will not deliver to users.
4. **Set Supabase Edge Function secrets** in Project Settings → Edge Functions → Secrets. Add:
   - `RESEND_API_KEY` — your Resend key
   - `RESEND_FROM_EMAIL` — the verified sender address
   - `CLUB_INTEREST_SITE_URL` — the deployed page URL, including `/asu-club-match/index.html`
   - `CLUB_INTEREST_ALLOWED_ORIGIN` — only the site origin, without a path (for example `https://your-site.example`)

   Then deploy the function from the `asu-club-match` folder:

   ```powershell
   supabase functions deploy club-interest
   ```
5. **Configure the browser client** in `asu-club-match/club-interest-config.js`:

   ```js
   window.CLUB_INTEREST_CONFIG = {
     supabaseUrl: 'https://<your-project-ref>.supabase.co',
     supabaseAnonKey: '<your-public-anon-or-publishable-key>'
   };
   ```

   Get these values from Supabase Project Settings → API. The public key belongs in this file; **never put the service-role key or Resend key in the site**. Publish the updated files and reload the HTTPS page.
6. **Test it.** Submit an email address you control, enter a topic, and check for the confirmation email (including spam). Interest counts only after confirmation. Once three distinct, verified email addresses match a topic, each receives a separate notification. Users can remove all their interests from the confirmation email or unsubscribe from a topic from its notification.

Do not paste API keys into chat or commit them. If you do not have a verified sending domain or access to the Supabase project, the form cannot send yet; an administrator with those accounts must complete these steps.

## Opening the club app

Open `asu-club-match/index.html` directly in a browser to browse the bundled club catalog and event listings; the catalog no longer depends on a JSON `fetch`, which browsers commonly block on `file://` pages. `clubs.json` remains the data source/export, and `asu-club-match/clubs-data.js` is its browser-loadable bundle. After updating the JSON, regenerate the bundle with `asu-club-match/build-clubs-data.ps1`. The LLM assistant and shared email matching still require the configured Supabase backend and an internet connection.

## Club Match assistant setup

The **Ask Club Match** tab sends the current question, up to three previous chat turns, and a small set of relevant public club/event records to OpenAI. It does not send the browser-stored recommendation profile, email address, attendance history, or locally created events; the site does not persist the chat. OpenAI processes the prompt to generate each reply. A keyed hash of the network address is temporarily used for rate limiting and deleted after 48 hours.

To enable the assistant in the same Supabase project:

1. Apply `asu-club-match/supabase/migrations/20261123190000_club_assistant_rate_limit.sql` after the club-interest migration and after enabling `pg_cron`.
2. Set the Edge Function secrets `OPENAI_API_KEY` and `CLUB_ASSISTANT_RATE_LIMIT_SECRET` (use a long random secret). Set `CLUB_INTEREST_ALLOWED_ORIGIN` to the site origin if it is not already configured.
3. Deploy `asu-club-match/supabase/functions/club-assistant`. The client uses the existing public Supabase URL and anon key in `asu-club-match/club-interest-config.js`; never put the OpenAI key or service-role key in the browser.

The function allows up to 60 requests per network address per hour. `OPENAI_MODEL` is optional and defaults to `gpt-4o-mini`.
