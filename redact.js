// Masks tokens, passwords and keys before anything is stored.
const SECRET_QUERY_PARAM =
  /([?&](?:access_token|api_key|apikey|authorization|code|id_token|key|password|refresh_token|secret|token|x-px-access-token)=)[^&\s"']+/gi;
const SECRET_FIELD = /("?(?:accessToken|authorization|idToken|password|refreshToken|secret|token)"?\s*[:=]\s*)("?)(?:(?:Basic|Bearer)\s+)?[^",\s}&]+\2/gi;
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/g;
const JWT = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g;

export const MAX_MESSAGE_CHARS = 4000;

export const redactSecrets = (text) =>
  String(text)
    .replace(BEARER, 'Bearer [redacted]')
    .replace(JWT, '[redacted-jwt]')
    .replace(SECRET_QUERY_PARAM, '$1[redacted]')
    .replace(SECRET_FIELD, '$1$2[redacted]$2');

export const withoutQuery = (url) => String(url).split('?')[0];
