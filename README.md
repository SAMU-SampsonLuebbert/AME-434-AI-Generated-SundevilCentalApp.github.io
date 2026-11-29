# AME-434-AI-Generated-SundevilCentalApp.github.io

## Open the website in a browser

This is a static website; there is no build or package-install step. Keep the files in `asu-club-match` together.

### Run it on your computer

From the repository folder, open PowerShell and run:

```powershell
cd .\asu-club-match
py -m http.server 8000
```

In your browser's address bar, open <http://localhost:8000/>. To stop the local server, press `Ctrl+C` in PowerShell. If Python is not installed, you can instead open `asu-club-match/index.html` with the VS Code **Live Server** extension.

`localhost` works only on your computer. To let other people open the site, publish it as described below.

### Publish it with GitHub Pages

1. Commit and push the repository to GitHub.
2. In the repository, open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, select the default branch and the `/(root)` folder, then save.
3. Wait for GitHub Pages to finish publishing. Use the site URL shown on that Pages settings screen and add `/asu-club-match/` to the end. For example:
   - Project repository: `https://<owner>.github.io/<repository>/asu-club-match/`
   - User or organization site repository named `<owner>.github.io`: `https://<owner>.github.io/asu-club-match/`
4. Paste that full HTTPS address into the browser's address bar. After you push changes, Pages will publish the updated files.

If by “search engine” you mean Google or Bing search results, that is separate from opening the site: use the Pages URL directly first. Search engines may take time to discover a public site, and listing in results is not guaranteed.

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

The assistant requires an HTTPS-hosted site and a configured backend; it will not work when opening the file directly with `file://`.

To enable it:

1. Create a Supabase project and install the Supabase CLI. Enable the `pg_cron` extension in Supabase under **Database → Extensions**.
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
