const encoder = new TextEncoder();
const topicAliases: Array<{ topic: string; aliases: string[] }> = [
  { topic: 'robotics', aliases: ['robotics', 'robot', 'automation', 'mechatronics'] },
  { topic: 'technology', aliases: ['technology', 'tech', 'coding', 'programming', 'software', 'computer science', 'app development', 'artificial intelligence', 'machine learning', 'ai'] },
  { topic: 'art and design', aliases: ['art', 'drawing', 'painting', 'design', 'illustration', 'crafts'] },
  { topic: 'gaming', aliases: ['gaming', 'video games', 'video gaming', 'esports', 'e-sports', 'game development'] },
  { topic: 'anime and manga', aliases: ['anime', 'manga', 'cosplay'] },
  { topic: 'outdoors', aliases: ['outdoors', 'hiking', 'camping', 'climbing', 'backpacking'] },
  { topic: 'sports', aliases: ['sports', 'athletics', 'athletic', 'intramural', 'basketball', 'soccer', 'volleyball'] },
  { topic: 'fitness', aliases: ['fitness', 'workout', 'exercise', 'running', 'wellness'] },
  { topic: 'music', aliases: ['music', 'singing', 'choir', 'band', 'instrument', 'songwriting'] },
  { topic: 'dance', aliases: ['dance', 'dancing', 'choreography'] },
  { topic: 'film', aliases: ['film', 'movie', 'cinema', 'filmmaking'] },
  { topic: 'photography', aliases: ['photography', 'photographer', 'photo'] },
  { topic: 'environment and sustainability', aliases: ['environment', 'environmental', 'sustainability', 'climate', 'conservation', 'ecology'] },
  { topic: 'volunteering and service', aliases: ['volunteer', 'volunteering', 'community service', 'service', 'mutual aid'] },
  { topic: 'business and entrepreneurship', aliases: ['business', 'entrepreneurship', 'startup', 'start-up', 'marketing', 'investing'] },
  { topic: 'science', aliases: ['science', 'scientific', 'research', 'biology', 'chemistry', 'physics', 'astronomy'] },
  { topic: 'engineering', aliases: ['engineering', 'engineer', 'mechanical', 'electrical', 'aerospace', 'civil engineering'] },
  { topic: 'writing and literature', aliases: ['writing', 'creative writing', 'literature', 'poetry', 'book club', 'reading'] },
  { topic: 'culture and language', aliases: ['culture', 'cultural', 'language', 'international', 'heritage', 'multicultural'] },
  { topic: 'politics and debate', aliases: ['politics', 'political', 'policy', 'debate', 'government', 'advocacy'] },
  { topic: 'health', aliases: ['health', 'healthcare', 'medical', 'medicine', 'public health'] }
];

function normalizeText(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

function canonicalTopic(value: string): string {
  const normalized = normalizeText(value).replace(/\b(club|society|organization|organisation|group|community)\b/g, ' ').trim().replace(/\s+/g, ' ');
  for (const entry of topicAliases) {
    if (entry.aliases.some(alias => ` ${normalized} `.includes(` ${normalizeText(alias)} `))) {
      return entry.topic;
    }
  }
  return normalized;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character] || character);
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(token));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function requiredEnv(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing server configuration: ${name}`);
  return value;
}

const supabaseUrl = requiredEnv('SUPABASE_URL').replace(/\/$/, '');
const serviceRoleKey = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');
const resendApiKey = requiredEnv('RESEND_API_KEY');
const senderEmail = requiredEnv('RESEND_FROM_EMAIL');
const siteUrl = requiredEnv('CLUB_INTEREST_SITE_URL');

async function database(path: string, init: RequestInit = {}): Promise<any> {
  const headers = new Headers(init.headers);
  headers.set('apikey', serviceRoleKey);
  headers.set('Authorization', `Bearer ${serviceRoleKey}`);
  headers.set('Content-Type', 'application/json');
  const response = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers
  });
  const content = await response.text();
  if (!response.ok) {
    console.error('Club-interest database request failed:', response.status, content);
    throw new Error('The interest service could not complete the request.');
  }
  return content ? JSON.parse(content) : null;
}

async function sendEmail(to: string, subject: string, text: string, html: string): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ from: senderEmail, to: [to], subject, text, html })
  });
  if (!response.ok) {
    console.error('Resend rejected a club-interest email:', response.status, await response.text());
    throw new Error('The email provider could not send the message.');
  }
}

function actionUrl(parameter: string, token: string): string {
  const url = new URL(siteUrl);
  url.searchParams.set(parameter, token);
  return url.href;
}

async function handleSubmit(body: Record<string, unknown>): Promise<Response> {
  if (body.consent !== true) return jsonResponse({ error: 'Consent is required before submitting.' }, 400);
  if (typeof body.website === 'string' && body.website.trim()) {
    return jsonResponse({ message: 'If that address can receive email, a confirmation message is on its way. Check your inbox.' });
  }
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return jsonResponse({ error: 'Enter a valid email address.' }, 400);
  }
  if (!Array.isArray(body.interests) || body.interests.length < 1 || body.interests.length > 8 ||
      body.interests.some(value => typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 80)) {
    return jsonResponse({ error: 'Enter between 1 and 8 interests, each no longer than 80 characters.' }, 400);
  }

  const interestByTopic = new Map<string, string>();
  for (const value of body.interests as string[]) {
    const phrase = value.trim().replace(/\s+/g, ' ');
    const topic = canonicalTopic(phrase);
    if (topic) interestByTopic.set(topic, interestByTopic.get(topic) || phrase);
  }
  if (!interestByTopic.size) return jsonResponse({ error: 'Enter at least one valid interest.' }, 400);

  const now = new Date();
  await database(`club_interest_pending?expires_at=lt.${encodeURIComponent(now.toISOString())}`, { method: 'DELETE' });
  const recentCutoff = encodeURIComponent(new Date(now.getTime() - 5 * 60 * 1000).toISOString());
  const [recentPending, recentConfirmed] = await Promise.all([
    database(`club_interest_pending?email=eq.${encodeURIComponent(email)}&created_at=gt.${recentCutoff}&select=id&limit=1`),
    database(`club_interest_submissions?email=eq.${encodeURIComponent(email)}&created_at=gt.${recentCutoff}&select=email&limit=1`)
  ]);
  if (recentPending.length || recentConfirmed.length) {
    return jsonResponse({ message: 'If that address can receive email, a confirmation message is on its way. Check your inbox.' });
  }

  await database(`club_interest_pending?email=eq.${encodeURIComponent(email)}`, { method: 'DELETE' });
  const token = randomToken();
  const tokenHash = await hashToken(token);
  const removalToken = randomToken();
  const removalTokenHash = await hashToken(removalToken);
  const interests = [...interestByTopic.values()];
  const topics = [...interestByTopic.keys()];
  await database('club_interest_pending', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      email,
      topics,
      interests,
      verification_token_hash: tokenHash,
      removal_token_hash: removalTokenHash,
      expires_at: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
    })
  });

  const link = actionUrl('club-interest-verify', token);
  const removalLink = actionUrl('club-interest-remove', removalToken);
  try {
    await sendEmail(
      email,
      'Confirm your Sun Devil club interest',
      `Confirm your email and club interests by visiting: ${link}\n\nThis link expires in 24 hours. To remove this request or your confirmed interests, visit: ${removalLink}\n\nIf you did not submit this request, you can ignore this message.`,
      `<p>Confirm your email and club interests using the link below. Your interests count after confirmation.</p><p><a href="${escapeHtml(link)}">Confirm my email</a></p><p>This link expires in 24 hours. To remove this request or your confirmed interests, <a href="${escapeHtml(removalLink)}">remove all my interests</a>.</p><p>If you did not submit this request, you can ignore this message.</p>`
    );
  } catch (error) {
    await database(`club_interest_pending?verification_token_hash=eq.${tokenHash}`, { method: 'DELETE' });
    throw error;
  }
  return jsonResponse({ message: 'Check your email for a confirmation link. Your interests count after you confirm.' });
}

async function notifyTopic(topic: string): Promise<boolean> {
  const participants = await database(
    `club_interest_submissions?topic=eq.${encodeURIComponent(topic)}&select=email`
  );
  if (participants.length < 3) return true;

  const unsubscribeTokens = new Map<string, string>();
  for (const participant of participants) unsubscribeTokens.set(participant.email, randomToken());
  const hashes: Record<string, string> = {};
  for (const [email, token] of unsubscribeTokens) hashes[email] = await hashToken(token);

  const claimed = await database('rpc/claim_club_interest_notifications', {
    method: 'POST',
    body: JSON.stringify({ p_topic: topic, p_unsubscribe_token_hashes: hashes })
  });

  let successful = true;
  for (const delivery of claimed) {
    const token = unsubscribeTokens.get(delivery.recipient_email);
    if (!token) continue;
    const unsubscribeLink = actionUrl('club-interest-unsubscribe', token);
    const readableTopic = topic.replace(/\b\w/g, character => character.toUpperCase());
    try {
      await sendEmail(
        delivery.recipient_email,
        `Students are interested in a ${readableTopic} club`,
        `At least three verified students have expressed interest in a ${topic} club. You may want to explore starting one together. See ASU's student organization resources at https://eoss.asu.edu/involvement.\n\nTo remove your interest from this topic, visit: ${unsubscribeLink}`,
        `<p>At least three verified students have expressed interest in a <strong>${escapeHtml(topic)}</strong> club. You may want to explore starting one together.</p><p><a href="https://eoss.asu.edu/involvement">Explore ASU student organization resources</a>.</p><p><a href="${escapeHtml(unsubscribeLink)}">Remove my interest in this topic</a></p>`
      );
      await database('rpc/finish_club_interest_delivery', {
        method: 'POST',
        body: JSON.stringify({ p_topic: topic, p_email: delivery.recipient_email, p_status: 'sent' })
      });
    } catch {
      successful = false;
      console.error('A club-interest notification could not be delivered.');
      await database('rpc/finish_club_interest_delivery', {
        method: 'POST',
        body: JSON.stringify({ p_topic: topic, p_email: delivery.recipient_email, p_status: 'failed' })
      });
    }
  }
  return successful;
}

async function handleVerify(body: Record<string, unknown>): Promise<Response> {
  if (typeof body.token !== 'string' || body.token.length !== 64) {
    return jsonResponse({ error: 'This confirmation link is invalid or expired.' }, 400);
  }
  const confirmed = await database('rpc/confirm_club_interest', {
    method: 'POST',
    body: JSON.stringify({ p_token_hash: await hashToken(body.token) })
  });
  let deliveryProblem = false;
  for (const { topic } of confirmed) {
    if (!await notifyTopic(topic)) deliveryProblem = true;
  }
  return jsonResponse({
    message: deliveryProblem
      ? 'Your email is confirmed and your interests were recorded. A notification email is temporarily delayed.'
      : 'Your email is confirmed and your interests were recorded. You’ll be notified if at least three verified students share a topic.'
  });
}

async function handleUnsubscribe(body: Record<string, unknown>): Promise<Response> {
  if (typeof body.token !== 'string' || body.token.length !== 64) {
    return jsonResponse({ error: 'This unsubscribe link is invalid.' }, 400);
  }
  const tokenHash = await hashToken(body.token);
  const rows = await database(
    `club_interest_deliveries?unsubscribe_token_hash=eq.${tokenHash}&select=topic,email&limit=1`
  );
  if (!rows.length) return jsonResponse({ error: 'This unsubscribe link is invalid or has already been used.' }, 400);
  const { topic, email } = rows[0];
  await database(
    `club_interest_submissions?topic=eq.${encodeURIComponent(topic)}&email=eq.${encodeURIComponent(email)}`,
    { method: 'DELETE' }
  );
  await database(
    `club_interest_deliveries?topic=eq.${encodeURIComponent(topic)}&email=eq.${encodeURIComponent(email)}`,
    { method: 'DELETE' }
  );
  return jsonResponse({ message: 'Your interest in this topic has been removed.' });
}

async function handleRemove(body: Record<string, unknown>): Promise<Response> {
  if (typeof body.token !== 'string' || body.token.length !== 64) {
    return jsonResponse({ error: 'This removal link is invalid.' }, 400);
  }
  const tokenHash = await hashToken(body.token);
  const pending = await database(
    `club_interest_pending?removal_token_hash=eq.${tokenHash}&select=email`
  );
  const submissions = await database(
    `club_interest_submissions?removal_token_hash=eq.${tokenHash}&select=email`
  );
  const emails = new Set([
    ...pending.map((row: { email: string }) => row.email),
    ...submissions.map((row: { email: string }) => row.email)
  ]);
  if (!emails.size) return jsonResponse({ error: 'This removal link is invalid or has already been used.' }, 400);

  await database(`club_interest_pending?removal_token_hash=eq.${tokenHash}`, { method: 'DELETE' });
  for (const email of emails) {
    await database(
      `club_interest_pending?email=eq.${encodeURIComponent(email)}`,
      { method: 'DELETE' }
    );
    await database(
      `club_interest_submissions?email=eq.${encodeURIComponent(email)}`,
      { method: 'DELETE' }
    );
    await database(
      `club_interest_deliveries?email=eq.${encodeURIComponent(email)}`,
      { method: 'DELETE' }
    );
  }
  return jsonResponse({ message: 'Your submitted interests and email address have been removed.' });
}

function jsonResponse(body: Record<string, string>, status = 200, responseHeaders: HeadersInit = {}): Response {
  const headers = new Headers(responseHeaders);
  headers.set('Content-Type', 'application/json');
  return new Response(JSON.stringify(body), {
    status,
    headers
  });
}

Deno.serve(async request => {
  const allowedOrigin = Deno.env.get('CLUB_INTEREST_ALLOWED_ORIGIN');
  const origin = request.headers.get('Origin');
  if (!allowedOrigin || origin !== allowedOrigin) {
    return jsonResponse({ error: 'This site is not authorized to use the interest service.' }, 403);
  }
  const corsHeaders = {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin'
  };
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed.' }, 405, corsHeaders);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return jsonResponse({ error: 'Invalid request.' }, 400, corsHeaders);
    }
  } catch {
    return jsonResponse({ error: 'Invalid request.' }, 400, corsHeaders);
  }

  try {
    let response: Response;
    switch (body.action) {
      case 'submit':
        response = await handleSubmit(body);
        break;
      case 'verify':
        response = await handleVerify(body);
        break;
      case 'unsubscribe':
        response = await handleUnsubscribe(body);
        break;
      case 'remove':
        response = await handleRemove(body);
        break;
      default:
        response = jsonResponse({ error: 'Unknown request.' }, 400);
    }
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(corsHeaders)) headers.set(key, value);
    return new Response(response.body, { status: response.status, headers });
  } catch (error) {
    console.error('Club-interest request failed:', error);
    return jsonResponse({ error: 'The interest service could not complete the request. Please try again later.' }, 500, corsHeaders);
  }
});
