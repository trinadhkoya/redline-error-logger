// Run this on your own computer, once, to get a Chrome Web Store refresh token.
//   CLIENT_ID=... CLIENT_SECRET=... node scripts/get-refresh-token.mjs
// It prints the token in your terminal only. Paste it into GitHub Secrets as CWS_REFRESH_TOKEN. Never commit it.
import http from 'node:http';

const { CLIENT_ID, CLIENT_SECRET } = process.env;
if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error('Set CLIENT_ID and CLIENT_SECRET first. See docs/AUTOPUBLISH.md.');
  process.exit(1);
}

const PORT = 8818;
const REDIRECT = `http://127.0.0.1:${PORT}`;
const SCOPE = 'https://www.googleapis.com/auth/chromewebstore';

const authUrl = `https://accounts.google.com/o/oauth2/auth?${new URLSearchParams({
  response_type: 'code', client_id: CLIENT_ID, redirect_uri: REDIRECT, scope: SCOPE, access_type: 'offline', prompt: 'consent',
})}`;

const server = http.createServer(async (req, res) => {
  const code = new URL(req.url, REDIRECT).searchParams.get('code');
  if (!code) { res.end('Waiting for Google…'); return; }
  const reply = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ code, client_id: CLIENT_ID, client_secret: CLIENT_SECRET, redirect_uri: REDIRECT, grant_type: 'authorization_code' }),
  });
  const data = await reply.json();
  res.end(data.refresh_token ? 'Done. You can close this tab and go back to the terminal.' : 'Something went wrong. See the terminal.');
  if (data.refresh_token) {
    console.log('\nYour refresh token (save it as the GitHub secret CWS_REFRESH_TOKEN):\n');
    console.log(data.refresh_token, '\n');
  } else {
    console.error('Google did not return a refresh token:', data);
  }
  server.close();
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('Open this address in your browser and approve access:\n');
  console.log(authUrl, '\n');
});
