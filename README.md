# AME-434-AI-Generated-SundevilCentalApp.github.io

## Club interest matching setup

The `asu-club-match` site includes an opt-in Club Interest form backed by Supabase and Resend. It stores only submitted email addresses and club-interest phrases (not recommendation profiles). Email addresses are verified before counting toward the three-person threshold. Each notification is sent as an individual email. Users can unsubscribe from a topic using its notification link or remove all their stored interests using the link in their confirmation email.

To enable submissions:

1. Create a Supabase project, enable the `pg_cron` extension, and apply `asu-club-match/supabase/migrations/20261123180000_club_interest.sql`. The migration removes unconfirmed submissions after their 24-hour expiry.
2. Set the Supabase Edge Function secrets `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CLUB_INTEREST_SITE_URL` (the full public URL to `index.html`), and `CLUB_INTEREST_ALLOWED_ORIGIN` (the site origin without a path, such as `https://example.github.io`).
3. Deploy `asu-club-match/supabase/functions/club-interest` with JWT verification disabled as specified in `supabase/config.toml`.
4. Set `supabaseUrl` and the public Supabase anon key in `asu-club-match/club-interest-config.js`. The anon key is intended for browser use; the database tables have no public read/write policies. Never put the service-role key or Resend key in this file.

The app does not send or store interest submissions until Supabase and Resend are configured. Related phrases are matched using the alias list in the Edge Function; unmatched phrases match only their normalized wording. A confirmation link expires after 24 hours.