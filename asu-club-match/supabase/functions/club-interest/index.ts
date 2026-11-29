Deno.serve(() => new Response(JSON.stringify({
  error: 'The club-interest endpoint is disabled. This page is a local demo and does not send emails or store submissions.'
}), {
  status: 410,
  headers: {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json'
  }
}));
