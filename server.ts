import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;
const UPLOADS_DIR = path.resolve(__dirname, 'uploads', 'reels');
const FEED_UPLOADS_DIR = path.resolve(__dirname, 'uploads', 'feed');
const MAX_VIDEO_UPLOAD_BYTES = 50 * 1024 * 1024;
const MEDIA_FILENAME_RE = /^[a-f0-9]{24}\.(mp4|webm|mov)$/;
const FEED_MEDIA_FILENAME_RE = /^[a-f0-9]{24}\.(jpg|png|webp|gif|mp4|webm|mov)$/;

let firebaseProjectId = '';
try {
  const cfgRaw = fs.readFileSync(
    path.resolve(__dirname, 'firebase-applet-config.json'),
    'utf8'
  );
  const cfgParsed = JSON.parse(cfgRaw) as { projectId?: string };
  firebaseProjectId = String(cfgParsed.projectId || '');
} catch {
  firebaseProjectId = '';
}

let cachedFirebaseCerts: Record<string, string> = {};
let certsExpireAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpireAt && Object.keys(cachedFirebaseCerts).length > 0) {
    return cachedFirebaseCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Unable to load Firebase public certificates.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedFirebaseCerts = certs;
  certsExpireAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
  return certs;
}

async function verifyFirebaseIdToken(
  token: string
): Promise<{ uid: string } | null> {
  if (!firebaseProjectId) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(
      Buffer.from(parts[0], 'base64url').toString('utf8')
    ) as { alg?: string; kid?: string };
    const payload = JSON.parse(
      Buffer.from(parts[1], 'base64url').toString('utf8')
    ) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    const certs = await getFirebasePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const sigBuf = Buffer.from(parts[2], 'base64url');
    if (!verifier.verify(certPem, sigBuf)) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.aud !== firebaseProjectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) {
      return null;
    }
    if (typeof payload.sub !== 'string' || !payload.sub) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
      return null;
    }
    if (payload.email_verified !== true) return null;

    return { uid: payload.sub };
  } catch {
    return null;
  }
}

function detectVideoExtension(
  buf: Buffer,
  contentType: string
): 'mp4' | 'webm' | 'mov' | null {
  if (buf.length < 12 || buf.length > MAX_VIDEO_UPLOAD_BYTES) return null;

  // WebM EBML header: 1A 45 DF A3
  if (
    buf[0] === 0x1a &&
    buf[1] === 0x45 &&
    buf[2] === 0xdf &&
    buf[3] === 0xa3
  ) {
    return 'webm';
  }

  // MP4 / QuickTime MOV ISO BMFF box: ....ftyp
  if (buf.toString('ascii', 4, 8) === 'ftyp') {
    const brand = buf.toString('ascii', 8, 12);
    if (brand === 'qt  ' || contentType.toLowerCase().includes('quicktime')) {
      return 'mov';
    }
    return 'mp4';
  }

  return null;
}

function resolveConfinedMediaPath(filename: string): string | null {
  if (!MEDIA_FILENAME_RE.test(filename)) return null;
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return null;
  return resolved;
}

function detectFeedMediaExtension(
  buf: Buffer,
  contentType: string
): { ext: 'jpg' | 'png' | 'webp' | 'gif' | 'mp4' | 'webm' | 'mov'; mediaType: 'image' | 'video' } | null {
  if (buf.length < 12 || buf.length > MAX_VIDEO_UPLOAD_BYTES) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mediaType: 'image' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { ext: 'png', mediaType: 'image' };
  }

  // WebP: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: 'webp', mediaType: 'image' };
  }

  // GIF: GIF87a or GIF89a
  const gifHeader = buf.toString('ascii', 0, 6);
  if (gifHeader === 'GIF87a' || gifHeader === 'GIF89a') {
    return { ext: 'gif', mediaType: 'image' };
  }

  const videoExt = detectVideoExtension(buf, contentType);
  if (videoExt) {
    return { ext: videoExt, mediaType: 'video' };
  }

  return null;
}

function resolveConfinedFeedMediaPath(filename: string): string | null {
  if (!FEED_MEDIA_FILENAME_RE.test(filename)) return null;
  const resolved = path.resolve(FEED_UPLOADS_DIR, filename);
  if (!resolved.startsWith(FEED_UPLOADS_DIR + path.sep)) return null;
  return resolved;
}

interface InstagramSession {
  accessToken: string;
  userId: string;
  username: string;
  accountType: string;
  expiresAt: number;
}

interface PendingState {
  expiresAt: number;
}

interface PendingExchange {
  sessionToken: string;
  expiresAt: number;
}

const pendingStates = new Map<string, PendingState>();
const pendingExchanges = new Map<string, PendingExchange>();
const sessions = new Map<string, InstagramSession>();

function pruneExpiredMaps(): void {
  const now = Date.now();
  for (const [key, value] of pendingStates.entries()) {
    if (value.expiresAt <= now) pendingStates.delete(key);
  }
  for (const [key, value] of pendingExchanges.entries()) {
    if (value.expiresAt <= now) pendingExchanges.delete(key);
  }
  for (const [key, value] of sessions.entries()) {
    if (value.expiresAt <= now) sessions.delete(key);
  }
}

function getAppBaseUrl(): string {
  const raw = process.env.APP_URL?.trim();
  if (!raw || raw === 'MY_APP_URL') {
    return `http://localhost:${PORT}`;
  }
  return raw.replace(/\/+$/, '');
}

function getInstagramRedirectUri(): string {
  return `${getAppBaseUrl()}/auth/instagram/callback`;
}

function getInstagramCredentials(): {
  clientId: string;
  clientSecret: string;
} | null {
  const clientId = process.env.INSTAGRAM_CLIENT_ID?.trim() || '';
  const clientSecret = process.env.INSTAGRAM_CLIENT_SECRET?.trim() || '';
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret };
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token || null;
}

function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

interface ResolvedReelMeta {
  videoUrl: string | null;
  thumbnailUrl: string | null;
  caption: string;
  username: string;
  fetchedAt: number;
}

const reelMetaCache = new Map<string, ResolvedReelMeta>();
const REEL_CACHE_TTL_MS = 15 * 60 * 1000;
const REEL_SHORTCODE_RE = /^[a-zA-Z0-9_-]{4,64}$/;

function isValidShortcode(value: unknown): value is string {
  return typeof value === 'string' && REEL_SHORTCODE_RE.test(value);
}

function isAllowedInstagramCdnUrl(rawUrl: string | null): rawUrl is string {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'cdninstagram.com' ||
      host.endsWith('.cdninstagram.com') ||
      host === 'fbcdn.net' ||
      host.endsWith('.fbcdn.net')
    );
  } catch {
    return false;
  }
}

function decodeHtmlAndJsonEscapes(input: string): string {
  return input
    .replace(/\\\\u0026/g, '&')
    .replace(/\\u0026/g, '&')
    .replace(/\\\\u003c/g, '<')
    .replace(/\\u003c/g, '<')
    .replace(/\\\\u003e/g, '>')
    .replace(/\\u003e/g, '>')
    .replace(/\\\\u0025/g, '%')
    .replace(/\\u0025/g, '%')
    .replace(/\\\\\\\//g, '/')
    .replace(/\\\\\//g, '/')
    .replace(/\\\//g, '/')
    .replace(/&amp;/g, '&');
}

function unescapeJsonString(raw: string): string {
  try {
    return JSON.parse(`"${raw.replace(/"/g, '\\"')}"`) as string;
  } catch {
    return decodeHtmlAndJsonEscapes(raw);
  }
}

function findDeepStringKey(node: unknown, targetKey: string): string | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findDeepStringKey(item, targetKey);
      if (found) return found;
    }
    return null;
  }
  const obj = node as Record<string, unknown>;
  if (typeof obj[targetKey] === 'string' && obj[targetKey]) {
    return obj[targetKey] as string;
  }
  for (const val of Object.values(obj)) {
    const found = findDeepStringKey(val, targetKey);
    if (found) return found;
  }
  return null;
}

function findDeepVideoFromVersions(node: unknown): string | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findDeepVideoFromVersions(item);
      if (found) return found;
    }
    return null;
  }
  const obj = node as Record<string, unknown>;
  if (Array.isArray(obj.video_versions)) {
    for (const ver of obj.video_versions) {
      if (ver && typeof ver === 'object' && typeof (ver as Record<string, unknown>).url === 'string') {
        return (ver as Record<string, unknown>).url as string;
      }
    }
  }
  for (const val of Object.values(obj)) {
    const found = findDeepVideoFromVersions(val);
    if (found) return found;
  }
  return null;
}

function normalizeExtractedUrl(raw: string): string {
  return decodeHtmlAndJsonEscapes(raw)
    .replace(/\\\\\//g, '/')
    .replace(/\\"/g, '')
    .replace(/\\+$/g, '')
    .trim();
}

const IPHONE_SAFARI_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

async function resolvePublicReelMeta(
  shortcode: string,
  forceRefresh = false
): Promise<ResolvedReelMeta> {
  const cached = reelMetaCache.get(shortcode);
  if (!forceRefresh && cached) {
    const ttl = cached.videoUrl ? REEL_CACHE_TTL_MS : 10 * 1000;
    if (Date.now() - cached.fetchedAt < ttl) {
      return cached;
    }
  }

  let videoUrl: string | null = null;
  let thumbnailUrl: string | null = null;
  let caption = '';
  let username = '';

  const targets: { url: string; ua: string }[] = [
    {
      url: `https://www.instagram.com/reel/${shortcode}/embed/?cr=1&v=14&wp=540`,
      ua: IPHONE_SAFARI_UA,
    },
    {
      url: `https://www.instagram.com/reel/${shortcode}/embed/`,
      ua: IPHONE_SAFARI_UA,
    },
    {
      url: `https://www.instagram.com/reel/${shortcode}/embed/captioned/`,
      ua: IPHONE_SAFARI_UA,
    },
    {
      url: `https://www.instagram.com/p/${shortcode}/embed/`,
      ua: IPHONE_SAFARI_UA,
    },
    {
      url: `https://www.instagram.com/reel/${shortcode}/`,
      ua: 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    },
  ];

  for (const target of targets) {
    if (videoUrl && caption) break;
    try {
      const resp = await fetch(target.url, {
        headers: {
          'User-Agent': target.ua,
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
      if (!resp.ok) continue;
      const html = await resp.text();

      // 1. Parse <script type="application/json" data-sjs> blocks cleanly
      const jsonScripts = html.matchAll(
        /<script[^>]*type="application\/json"[^>]*>([\s\S]*?)<\/script>/gi
      );
      for (const scriptMatch of jsonScripts) {
        const rawJson = scriptMatch[1]?.trim();
        if (!rawJson) continue;
        if (
          !rawJson.includes('video_url') &&
          !rawJson.includes('video_versions') &&
          !rawJson.includes('xdt_shortcode_media') &&
          !rawJson.includes('shortcode_media')
        ) {
          continue;
        }
        try {
          const parsedObj = JSON.parse(rawJson) as unknown;
          if (!videoUrl) {
            const candidate =
              findDeepStringKey(parsedObj, 'video_url') ||
              findDeepVideoFromVersions(parsedObj) ||
              findDeepStringKey(parsedObj, 'playback_url');
            if (candidate && isAllowedInstagramCdnUrl(normalizeExtractedUrl(candidate))) {
              videoUrl = normalizeExtractedUrl(candidate);
            }
          }
          if (!thumbnailUrl) {
            const thumbCandidate =
              findDeepStringKey(parsedObj, 'display_url') ||
              findDeepStringKey(parsedObj, 'thumbnail_src');
            if (
              thumbCandidate &&
              isAllowedInstagramCdnUrl(normalizeExtractedUrl(thumbCandidate))
            ) {
              thumbnailUrl = normalizeExtractedUrl(thumbCandidate);
            }
          }
          if (!username) {
            const foundUser = findDeepStringKey(parsedObj, 'username');
            if (foundUser) username = foundUser.trim().replace(/^@/, '');
          }
          if (!caption) {
            const foundText = findDeepStringKey(parsedObj, 'text');
            if (foundText && foundText.length > 2) caption = foundText.trim();
          }
        } catch {
          // Continue to regex extraction
        }
      }

      // 2. Regex fallback (including double-escaped JSON strings & raw CDN .mp4 URLs)
      if (!videoUrl) {
        const videoMatch =
          html.match(/\\"video_url\\"\s*:\s*\\"([^"]+)\\"/) ||
          html.match(/"video_url"\s*:\s*"([^"]+)"/) ||
          html.match(/\\"video_versions\\"\s*:\s*\[\s*\{[^}]*\\"url\\"\s*:\s*\\"([^"]+)\\"/) ||
          html.match(/"video_versions"\s*:\s*\[\s*\{[^}]*"url"\s*:\s*"([^"]+)"/) ||
          html.match(/\\"playback_url\\"\s*:\s*\\"([^"]+)\\"/) ||
          html.match(/"playback_url"\s*:\s*"([^"]+)"/) ||
          html.match(/<video[^>]+src="([^"]+)"/i) ||
          html.match(/<meta\s+property="og:video(?::secure_url)?"\s+content="([^"]+)"/i) ||
          html.match(
            /(https:(?:\\+\/|\/)+[^"'\s<>\\]+\.(?:cdninstagram\.com|fbcdn\.net)(?:\\+\/|\/)+[^"'\s<>]+\.mp4(?:[^"'\s<>]*))/i
          );
        if (videoMatch?.[1]) {
          const candidate = normalizeExtractedUrl(videoMatch[1]);
          if (isAllowedInstagramCdnUrl(candidate)) {
            videoUrl = candidate;
          }
        }
      }

      if (!thumbnailUrl) {
        const thumbMatch =
          html.match(/\\"display_url\\"\s*:\s*\\"([^"]+)\\"/) ||
          html.match(/"display_url"\s*:\s*"([^"]+)"/) ||
          html.match(/"thumbnail_src"\s*:\s*"([^"]+)"/) ||
          html.match(/class="[^"]*EmbeddedMediaImage[^"]*"[^>]*src="([^"]+)"/i) ||
          html.match(/<meta\s+property="og:image"\s+content="([^"]+)"/i);
        if (thumbMatch?.[1]) {
          const candidate = normalizeExtractedUrl(thumbMatch[1]);
          if (isAllowedInstagramCdnUrl(candidate)) {
            thumbnailUrl = candidate;
          }
        }
      }

      if (!username) {
        const userMatch =
          html.match(/\\"owner\\"\s*:\s*\{[^}]*\\"username\\"\s*:\s*\\"([^"\\]+)\\"/) ||
          html.match(/"owner"\s*:\s*\{[^}]*"username"\s*:\s*"([^"]+)"/) ||
          html.match(/user\?username=([a-zA-Z0-9._]+)/) ||
          html.match(/class="[^"]*UsernameText[^"]*"[^>]*>([^<]+)</i);
        if (userMatch?.[1]) {
          username = userMatch[1].trim().replace(/^@/, '');
        }
      }

      if (!caption) {
        const capMatch =
          html.match(
            /"edge_media_to_caption"\s*:\s*\{\s*"edges"\s*:\s*\[\s*\{\s*"node"\s*:\s*\{\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/
          ) ||
          html.match(
            /\\"edge_media_to_caption\\"\s*:\s*\{\s*\\"edges\\"\s*:\s*\[\s*\{\s*\\"node\\"\s*:\s*\{\s*\\"text\\"\s*:\s*\\"((?:[^"\\]|\\\\.)*)\\"/
          ) ||
          html.match(/"caption"\s*:\s*\{[^}]*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/);
        if (capMatch?.[1]) {
          caption = unescapeJsonString(capMatch[1]).trim();
        }
      }
    } catch {
      // Try next source or fallback
    }
  }

  if (reelMetaCache.size >= 200) {
    const oldestKey = reelMetaCache.keys().next().value;
    if (oldestKey) reelMetaCache.delete(oldestKey);
  }

  const result: ResolvedReelMeta = {
    videoUrl,
    thumbnailUrl,
    caption,
    username,
    fetchedAt: Date.now(),
  };
  reelMetaCache.set(shortcode, result);
  return result;
}

function safeScriptJson(payload: Record<string, unknown>): string {
  return JSON.stringify(payload).replace(/</g, '\\u003c');
}

function renderPopupCloseHtml(payload: Record<string, unknown>, message: string): string {
  const safeJson = safeScriptJson(payload);
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Instagram Connection</title>
  </head>
  <body style="background:#0C0D10;color:#F2EFE9;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;">
    <div>
      <p style="font-size:15px;margin:0 0 8px;">${message}</p>
      <p style="font-size:12px;color:#9A9891;margin:0;">This window will close automatically.</p>
    </div>
    <script>
      (function () {
        var data = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(data, '*');
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}

async function createApp(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/instagram/status', (req: Request, res: Response) => {
    pruneExpiredMaps();
    const configured = Boolean(getInstagramCredentials());
    const token = extractBearerToken(req);
    const session = token ? sessions.get(token) : undefined;

    if (session && session.expiresAt > Date.now()) {
      res.json({
        configured,
        connected: true,
        username: session.username,
        accountType: session.accountType,
        redirectUri: getInstagramRedirectUri(),
      });
      return;
    }

    res.json({
      configured,
      connected: false,
      redirectUri: getInstagramRedirectUri(),
    });
  });

  app.get('/api/instagram/auth-url', (_req: Request, res: Response) => {
    pruneExpiredMaps();
    const creds = getInstagramCredentials();
    if (!creds) {
      res.status(400).json({
        error:
          'Instagram OAuth credentials are not configured yet. Add INSTAGRAM_CLIENT_ID and INSTAGRAM_CLIENT_SECRET in AI Studio Secrets.',
        redirectUri: getInstagramRedirectUri(),
      });
      return;
    }

    const state = crypto.randomBytes(24).toString('hex');
    pendingStates.set(state, { expiresAt: Date.now() + 10 * 60 * 1000 });

    const params = new URLSearchParams({
      client_id: creds.clientId,
      redirect_uri: getInstagramRedirectUri(),
      response_type: 'code',
      scope: 'instagram_business_basic',
      state,
    });

    res.json({
      url: `https://www.instagram.com/oauth/authorize?${params.toString()}`,
    });
  });

  const handleInstagramCallback = async (req: Request, res: Response) => {
    pruneExpiredMaps();
    const errorParam = req.query.error;
    if (typeof errorParam === 'string' && errorParam) {
      res.send(
        renderPopupCloseHtml(
          {
            type: 'INSTAGRAM_OAUTH_ERROR',
            error: 'Instagram authorization was canceled or denied.',
          },
          'Instagram authorization was canceled.'
        )
      );
      return;
    }

    const code = typeof req.query.code === 'string' ? req.query.code.trim() : '';
    const state =
      typeof req.query.state === 'string' ? req.query.state.trim() : '';

    if (!code || !state) {
      res.status(400).send(
        renderPopupCloseHtml(
          {
            type: 'INSTAGRAM_OAUTH_ERROR',
            error: 'Missing authorization code or state parameter.',
          },
          'Invalid authorization response.'
        )
      );
      return;
    }

    const storedState = pendingStates.get(state);
    pendingStates.delete(state);
    if (!storedState || storedState.expiresAt <= Date.now()) {
      res.status(400).send(
        renderPopupCloseHtml(
          {
            type: 'INSTAGRAM_OAUTH_ERROR',
            error: 'Authorization session expired. Please try connecting again.',
          },
          'Authorization state expired.'
        )
      );
      return;
    }

    const creds = getInstagramCredentials();
    if (!creds) {
      res.status(500).send(
        renderPopupCloseHtml(
          {
            type: 'INSTAGRAM_OAUTH_ERROR',
            error: 'Instagram OAuth credentials are missing on the server.',
          },
          'Server configuration incomplete.'
        )
      );
      return;
    }

    try {
      const tokenBody = new URLSearchParams({
        client_id: creds.clientId,
        client_secret: creds.clientSecret,
        grant_type: 'authorization_code',
        redirect_uri: getInstagramRedirectUri(),
        code,
      });

      const tokenResp = await fetch('https://api.instagram.com/oauth/access_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: tokenBody,
      });

      if (!tokenResp.ok) {
        res.status(502).send(
          renderPopupCloseHtml(
            {
              type: 'INSTAGRAM_OAUTH_ERROR',
              error: 'Unable to exchange authorization code with Instagram.',
            },
            'Could not complete Instagram sign-in.'
          )
        );
        return;
      }

      const tokenJson = (await tokenResp.json()) as {
        access_token?: string;
        user_id?: string | number;
      };

      if (!tokenJson.access_token) {
        res.status(502).send(
          renderPopupCloseHtml(
            {
              type: 'INSTAGRAM_OAUTH_ERROR',
              error: 'Instagram did not return an access token.',
            },
            'Could not retrieve Instagram access token.'
          )
        );
        return;
      }

      let finalAccessToken = tokenJson.access_token;
      let ttlSeconds = 3600;

      // Upgrade short-lived token to 60-day long-lived token when supported
      try {
        const longParams = new URLSearchParams({
          grant_type: 'ig_exchange_token',
          client_secret: creds.clientSecret,
          access_token: finalAccessToken,
        });
        const longResp = await fetch(
          `https://graph.instagram.com/access_token?${longParams.toString()}`
        );
        if (longResp.ok) {
          const longJson = (await longResp.json()) as {
            access_token?: string;
            expires_in?: number;
          };
          if (longJson.access_token) {
            finalAccessToken = longJson.access_token;
            if (typeof longJson.expires_in === 'number' && longJson.expires_in > 0) {
              ttlSeconds = longJson.expires_in;
            }
          }
        }
      } catch {
        // Keep short-lived token if long-lived exchange is unavailable
      }

      let username = 'instagram_member';
      let accountType = 'PROFESSIONAL';
      let userId = String(tokenJson.user_id || '');

      try {
        const profileParams = new URLSearchParams({
          fields: 'user_id,username,account_type',
          access_token: finalAccessToken,
        });
        const profileResp = await fetch(
          `https://graph.instagram.com/v22.0/me?${profileParams.toString()}`
        );
        if (profileResp.ok) {
          const profileJson = (await profileResp.json()) as {
            user_id?: string;
            id?: string;
            username?: string;
            account_type?: string;
          };
          if (profileJson.username) username = profileJson.username;
          if (profileJson.account_type) accountType = profileJson.account_type;
          if (profileJson.user_id || profileJson.id) {
            userId = String(profileJson.user_id || profileJson.id);
          }
        }
      } catch {
        // Fallback to minimal token metadata
      }

      const sessionToken = crypto.randomBytes(32).toString('hex');
      sessions.set(sessionToken, {
        accessToken: finalAccessToken,
        userId,
        username,
        accountType,
        expiresAt: Date.now() + ttlSeconds * 1000,
      });

      const exchangeCode = crypto.randomBytes(24).toString('hex');
      pendingExchanges.set(exchangeCode, {
        sessionToken,
        expiresAt: Date.now() + 60 * 1000,
      });

      res.send(
        renderPopupCloseHtml(
          { type: 'INSTAGRAM_OAUTH_SUCCESS', exchangeCode },
          'Instagram connected to Kahaf.'
        )
      );
    } catch {
      res.status(500).send(
        renderPopupCloseHtml(
          {
            type: 'INSTAGRAM_OAUTH_ERROR',
            error: 'Unexpected network error during Instagram login.',
          },
          'Connection error.'
        )
      );
    }
  };

  app.get(['/auth/instagram/callback', '/auth/instagram/callback/'], handleInstagramCallback);

  app.post('/api/instagram/exchange', (req: Request, res: Response) => {
    pruneExpiredMaps();
    const exchangeCode =
      typeof req.body?.exchangeCode === 'string'
        ? req.body.exchangeCode.trim()
        : '';

    if (!exchangeCode) {
      res.status(400).json({ error: 'Missing exchange code.' });
      return;
    }

    const pending = pendingExchanges.get(exchangeCode);
    pendingExchanges.delete(exchangeCode);
    if (!pending || pending.expiresAt <= Date.now()) {
      res.status(401).json({ error: 'Exchange code expired or invalid.' });
      return;
    }

    const session = sessions.get(pending.sessionToken);
    if (!session || session.expiresAt <= Date.now()) {
      res.status(401).json({ error: 'Session expired.' });
      return;
    }

    res.json({
      sessionToken: pending.sessionToken,
      username: session.username,
      accountType: session.accountType,
    });
  });

  app.get('/api/instagram/reels', async (req: Request, res: Response) => {
    pruneExpiredMaps();
    const token = extractBearerToken(req);
    const session = token ? sessions.get(token) : undefined;
    if (!session || session.expiresAt <= Date.now()) {
      res.status(401).json({ error: 'Connect your Instagram account first.' });
      return;
    }

    try {
      const mediaParams = new URLSearchParams({
        fields:
          'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp,username',
        limit: '25',
        access_token: session.accessToken,
      });

      const mediaResp = await fetch(
        `https://graph.instagram.com/v22.0/me/media?${mediaParams.toString()}`
      );

      if (!mediaResp.ok) {
        if (mediaResp.status === 401 || mediaResp.status === 400) {
          sessions.delete(token!);
        }
        res.status(502).json({
          error: 'Failed to load Reels from Instagram Graph API.',
        });
        return;
      }

      const mediaJson = (await mediaResp.json()) as {
        data?: Array<{
          id?: string;
          caption?: string;
          media_type?: string;
          media_product_type?: string;
          media_url?: string;
          thumbnail_url?: string;
          permalink?: string;
          timestamp?: string;
          username?: string;
        }>;
      };

      const rawItems = Array.isArray(mediaJson.data) ? mediaJson.data : [];
      const reels = rawItems
        .filter((item) => {
          const isReelOrVideo =
            item.media_product_type === 'REELS' || item.media_type === 'VIDEO';
          return isReelOrVideo && isSafeHttpsUrl(item.media_url);
        })
        .map((item) => ({
          id: String(item.id || ''),
          caption: typeof item.caption === 'string' ? item.caption : '',
          mediaUrl: String(item.media_url),
          thumbnailUrl: isSafeHttpsUrl(item.thumbnail_url)
            ? item.thumbnail_url
            : undefined,
          permalink: isSafeHttpsUrl(item.permalink)
            ? item.permalink
            : 'https://www.instagram.com/',
          timestamp: typeof item.timestamp === 'string' ? item.timestamp : '',
          username:
            typeof item.username === 'string' && item.username
              ? item.username
              : session.username,
        }));

      res.json({
        username: session.username,
        reels,
      });
    } catch {
      res.status(502).json({
        error: 'Network error while fetching Instagram Reels.',
      });
    }
  });

  app.post('/api/instagram/disconnect', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    if (token) {
      sessions.delete(token);
    }
    res.json({ ok: true });
  });

  app.get('/api/instagram/reel-meta', async (req: Request, res: Response) => {
    const shortcode = req.query.shortcode;
    if (!isValidShortcode(shortcode)) {
      res.status(400).json({ error: 'Invalid shortcode.' });
      return;
    }

    const forceRefresh = req.query.refresh === '1';
    const meta = await resolvePublicReelMeta(shortcode, forceRefresh);
    res.json({
      hasVideo: Boolean(meta.videoUrl),
      hasThumbnail: Boolean(meta.thumbnailUrl),
      caption: meta.caption,
      username: meta.username,
    });
  });

  app.get('/api/instagram/reel-stream', async (req: Request, res: Response) => {
    const shortcode = req.query.shortcode;
    if (!isValidShortcode(shortcode)) {
      res.status(400).send('Invalid shortcode.');
      return;
    }

    let meta = await resolvePublicReelMeta(shortcode);
    if (!isAllowedInstagramCdnUrl(meta.videoUrl)) {
      meta = await resolvePublicReelMeta(shortcode, true);
    }
    if (!isAllowedInstagramCdnUrl(meta.videoUrl)) {
      res.status(404).send('Direct video stream unavailable for this reel.');
      return;
    }

    try {
      const upstreamHeaders: Record<string, string> = {
        'User-Agent': IPHONE_SAFARI_UA,
        Referer: 'https://www.instagram.com/',
      };
      if (typeof req.headers.range === 'string') {
        upstreamHeaders.Range = req.headers.range;
      }

      let upstream = await fetch(meta.videoUrl, { headers: upstreamHeaders });
      if (!upstream.ok && upstream.status !== 206) {
        meta = await resolvePublicReelMeta(shortcode, true);
        if (isAllowedInstagramCdnUrl(meta.videoUrl)) {
          upstream = await fetch(meta.videoUrl, { headers: upstreamHeaders });
        }
      }
      if (!upstream.ok && upstream.status !== 206) {
        reelMetaCache.delete(shortcode);
        res.status(502).send('Unable to load reel video.');
        return;
      }

      res.status(upstream.status);
      res.setHeader(
        'Content-Type',
        upstream.headers.get('content-type') || 'video/mp4'
      );
      const acceptRanges = upstream.headers.get('accept-ranges');
      if (acceptRanges) res.setHeader('Accept-Ranges', acceptRanges);
      const contentRange = upstream.headers.get('content-range');
      if (contentRange) res.setHeader('Content-Range', contentRange);
      const contentLength = upstream.headers.get('content-length');
      if (contentLength) res.setHeader('Content-Length', contentLength);
      res.setHeader('Cache-Control', 'public, max-age=600');

      if (!upstream.body) {
        res.end();
        return;
      }

      const nodeStream = Readable.fromWeb(
        upstream.body as unknown as WebReadableStream
      );
      nodeStream.on('error', () => {
        if (!res.headersSent) res.status(502).end();
        else res.end();
      });
      nodeStream.pipe(res);
    } catch {
      res.status(502).send('Failed to stream reel video.');
    }
  });

  app.get('/api/instagram/reel-thumb', async (req: Request, res: Response) => {
    const shortcode = req.query.shortcode;
    if (!isValidShortcode(shortcode)) {
      res.status(400).send('Invalid shortcode.');
      return;
    }

    const meta = await resolvePublicReelMeta(shortcode);
    if (!isAllowedInstagramCdnUrl(meta.thumbnailUrl)) {
      res.status(404).send('Thumbnail unavailable.');
      return;
    }

    try {
      const upstream = await fetch(meta.thumbnailUrl, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        },
      });
      if (!upstream.ok || !upstream.body) {
        res.status(502).send('Unable to load thumbnail.');
        return;
      }
      res.setHeader(
        'Content-Type',
        upstream.headers.get('content-type') || 'image/jpeg'
      );
      res.setHeader('Cache-Control', 'public, max-age=600');
      Readable.fromWeb(upstream.body as unknown as WebReadableStream).pipe(res);
    } catch {
      res.status(502).send('Failed to load thumbnail.');
    }
  });

  const requireFirebaseUser = async (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const verified = await verifyFirebaseIdToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Invalid or expired sign-in token.' });
      return;
    }
    res.locals.uid = verified.uid;
    next();
  };

  app.post(
    '/api/reels/upload',
    requireFirebaseUser,
    express.raw({ type: () => true, limit: '50mb' }),
    (req: Request, res: Response) => {
      const uid = String(res.locals.uid || '');
      const body = req.body;
      if (!Buffer.isBuffer(body) || body.length === 0) {
        res.status(400).json({ error: 'Select a video file to upload.' });
        return;
      }

      const contentType = String(req.headers['content-type'] || '');
      const ext = detectVideoExtension(body, contentType);
      if (!ext) {
        res.status(400).json({
          error:
            'Unsupported video format or file exceeds 50MB. Use MP4, WebM, or MOV.',
        });
        return;
      }

      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      const mediaId = crypto.randomBytes(12).toString('hex');
      const filename = `${mediaId}.${ext}`;
      const mediaPath = resolveConfinedMediaPath(filename);
      const ownerPath = resolveConfinedMediaPath(filename)
        ? `${resolveConfinedMediaPath(filename)}.owner`
        : null;

      if (!mediaPath || !ownerPath || !ownerPath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(500).json({ error: 'Unable to store uploaded video.' });
        return;
      }

      fs.writeFileSync(mediaPath, body);
      fs.writeFileSync(ownerPath, uid, 'utf8');

      res.status(201).json({
        mediaId,
        filename,
        videoPath: `/api/reels/media/${filename}`,
      });
    }
  );

  app.get('/api/reels/media/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    const mediaPath = resolveConfinedMediaPath(filename);
    if (!mediaPath || !fs.existsSync(mediaPath)) {
      res.status(404).send('Reel video not found.');
      return;
    }

    const stat = fs.statSync(mediaPath);
    const total = stat.size;
    const contentType = filename.endsWith('.webm')
      ? 'video/webm'
      : filename.endsWith('.mov')
        ? 'video/quicktime'
        : 'video/mp4';

    res.setHeader('Content-Type', contentType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    const range = req.headers.range;
    if (typeof range === 'string' && range.startsWith('bytes=')) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = Math.max(0, Number.parseInt(parts[0] || '0', 10));
      const end = parts[1]
        ? Math.min(total - 1, Number.parseInt(parts[1], 10))
        : total - 1;

      if (Number.isNaN(start) || Number.isNaN(end) || start > end || end >= total) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }

      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(end - start + 1));
      fs.createReadStream(mediaPath, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Length', String(total));
    fs.createReadStream(mediaPath).pipe(res);
  });

  app.delete(
    '/api/reels/media/:filename',
    requireFirebaseUser,
    (req: Request, res: Response) => {
      const uid = String(res.locals.uid || '');
      const filename = String(req.params.filename || '');
      const mediaPath = resolveConfinedMediaPath(filename);
      if (!mediaPath) {
        res.status(400).json({ error: 'Invalid media filename.' });
        return;
      }
      const ownerPath = `${mediaPath}.owner`;
      if (fs.existsSync(ownerPath)) {
        const ownerUid = fs.readFileSync(ownerPath, 'utf8').trim();
        if (ownerUid && ownerUid !== uid) {
          res.status(403).json({ error: 'Not allowed to delete this video.' });
          return;
        }
      }
      if (fs.existsSync(mediaPath)) fs.unlinkSync(mediaPath);
      if (fs.existsSync(ownerPath)) fs.unlinkSync(ownerPath);
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/feed/upload',
    requireFirebaseUser,
    express.raw({ type: () => true, limit: '50mb' }),
    (req: Request, res: Response) => {
      const uid = String(res.locals.uid || '');
      const body = req.body;
      if (!Buffer.isBuffer(body) || body.length === 0) {
        res.status(400).json({ error: 'Select a photo or video file to upload.' });
        return;
      }

      const contentType = String(req.headers['content-type'] || '');
      const detected = detectFeedMediaExtension(body, contentType);
      if (!detected) {
        res.status(400).json({
          error:
            'Unsupported file format or file exceeds 50MB. Use JPG, PNG, WebP, GIF, MP4, WebM, or MOV.',
        });
        return;
      }

      fs.mkdirSync(FEED_UPLOADS_DIR, { recursive: true });
      const mediaId = crypto.randomBytes(12).toString('hex');
      const filename = `${mediaId}.${detected.ext}`;
      const mediaPath = resolveConfinedFeedMediaPath(filename);
      const ownerPath = mediaPath ? `${mediaPath}.owner` : null;

      if (
        !mediaPath ||
        !ownerPath ||
        !ownerPath.startsWith(FEED_UPLOADS_DIR + path.sep)
      ) {
        res.status(500).json({ error: 'Unable to store uploaded media.' });
        return;
      }

      fs.writeFileSync(mediaPath, body);
      fs.writeFileSync(ownerPath, uid, 'utf8');

      res.status(201).json({
        mediaId,
        filename,
        mediaPath: `/api/feed/media/${filename}`,
        mediaType: detected.mediaType,
      });
    }
  );

  app.get('/api/feed/media/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    const mediaPath = resolveConfinedFeedMediaPath(filename);
    if (!mediaPath || !fs.existsSync(mediaPath)) {
      res.status(404).send('Feed media not found.');
      return;
    }

    const stat = fs.statSync(mediaPath);
    const total = stat.size;
    const contentType = filename.endsWith('.jpg')
      ? 'image/jpeg'
      : filename.endsWith('.png')
        ? 'image/png'
        : filename.endsWith('.webp')
          ? 'image/webp'
          : filename.endsWith('.gif')
            ? 'image/gif'
            : filename.endsWith('.webm')
              ? 'video/webm'
              : filename.endsWith('.mov')
                ? 'video/quicktime'
                : 'video/mp4';

    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');

    const isVideo =
      filename.endsWith('.mp4') ||
      filename.endsWith('.webm') ||
      filename.endsWith('.mov');
    if (isVideo) {
      res.setHeader('Accept-Ranges', 'bytes');
      const range = req.headers.range;
      if (typeof range === 'string' && range.startsWith('bytes=')) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = Math.max(0, Number.parseInt(parts[0] || '0', 10));
        const end = parts[1]
          ? Math.min(total - 1, Number.parseInt(parts[1], 10))
          : total - 1;

        if (
          Number.isNaN(start) ||
          Number.isNaN(end) ||
          start > end ||
          end >= total
        ) {
          res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
          return;
        }

        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
        res.setHeader('Content-Length', String(end - start + 1));
        fs.createReadStream(mediaPath, { start, end }).pipe(res);
        return;
      }
    }

    res.setHeader('Content-Length', String(total));
    fs.createReadStream(mediaPath).pipe(res);
  });

  app.delete(
    '/api/feed/media/:filename',
    requireFirebaseUser,
    (req: Request, res: Response) => {
      const uid = String(res.locals.uid || '');
      const filename = String(req.params.filename || '');
      const mediaPath = resolveConfinedFeedMediaPath(filename);
      if (!mediaPath) {
        res.status(400).json({ error: 'Invalid media filename.' });
        return;
      }
      const ownerPath = `${mediaPath}.owner`;
      if (fs.existsSync(ownerPath)) {
        const ownerUid = fs.readFileSync(ownerPath, 'utf8').trim();
        if (ownerUid && ownerUid !== uid) {
          res.status(403).json({ error: 'Not allowed to delete this media.' });
          return;
        }
      }
      if (fs.existsSync(mediaPath)) fs.unlinkSync(mediaPath);
      if (fs.existsSync(ownerPath)) fs.unlinkSync(ownerPath);
      res.json({ ok: true });
    }
  );

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kahaf server listening on http://0.0.0.0:${PORT}`);
  });
}

void createApp();
