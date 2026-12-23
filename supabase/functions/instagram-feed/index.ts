// Supabase Edge Function: instagram-feed
// Sincroniza y cachea el feed real de @elquartostudio desde la API oficial de Meta
// para mostrarlo en la mini pestaña de Instagram en Web, iOS y Android sin bloqueos
// de X-Frame-Options ni caducidad de URLs de imagen.
//
// Configuracion y despliegue (una sola vez):
//   1. Ejecuta supabase/schema.sql en Supabase Dashboard -> SQL Editor.
//   2. Guarda tus secretos en Supabase:
//        supabase secrets set INSTAGRAM_ACCESS_TOKEN=IGQWRPxxxxxxxxx
//        # Solo si usas Graph API via Facebook Login (opcional):
//        # supabase secrets set INSTAGRAM_USER_ID=17841400000000000
//        # Opcional (por defecto: elquartostudio):
//        # supabase secrets set INSTAGRAM_USERNAME=elquartostudio
//   3. Despliega la funcion:
//        supabase functions deploy instagram-feed --no-verify-jwt
//
// Nota: SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY los inyecta Supabase automaticamente.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

const CACHE_TTL_MS = 90 * 60 * 1000; // 90 min (las URLs CDN de Meta duran varias horas)
const TOKEN_REFRESH_AGE_MS = 45 * 24 * 60 * 60 * 1000; // Renovar automaticamente tras 45 dias
const MAX_STORED_POSTS = 18;

interface MetaMediaItem {
  id: string;
  caption?: string;
  media_type?: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM' | string;
  media_product_type?: string;
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
}

interface CachedPostRow {
  id: string;
  media_type: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  media_product_type: string;
  image_url: string;
  permalink: string;
  caption: string;
  published_at: string;
  fetched_at?: string;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=300',
    },
  });
}

async function resolveAccessToken(
  admin: ReturnType<typeof createClient> | null,
  envToken: string,
  usesInstagramLogin: boolean
): Promise<string> {
  if (!admin) return envToken;

  try {
    const { data } = await admin
      .from('instagram_token_state')
      .select('access_token, refreshed_at, expires_at')
      .eq('id', 'default')
      .maybeSingle();

    const activeToken = data?.access_token || envToken;
    if (!activeToken) return '';

    // Renovacion automatica para tokens de Instagram Login (validos 60 dias)
    if (usesInstagramLogin) {
      const refreshedAtMs = data?.refreshed_at
        ? new Date(data.refreshed_at).getTime()
        : 0;
      const shouldRefresh =
        Boolean(data?.access_token) &&
        Date.now() - refreshedAtMs > TOKEN_REFRESH_AGE_MS;

      if (!data?.access_token && envToken) {
        await admin.from('instagram_token_state').upsert({
          id: 'default',
          access_token: envToken,
          refreshed_at: new Date().toISOString(),
        });
      } else if (shouldRefresh) {
        const refreshUrl = new URL(
          'https://graph.instagram.com/refresh_access_token'
        );
        refreshUrl.searchParams.set('grant_type', 'ig_refresh_token');
        refreshUrl.searchParams.set('access_token', activeToken);

        const refreshRes = await fetch(refreshUrl.toString());
        if (refreshRes.ok) {
          const refreshed = (await refreshRes.json()) as {
            access_token?: string;
            expires_in?: number;
          };
          if (refreshed.access_token) {
            const expiresAt = refreshed.expires_in
              ? new Date(Date.now() + refreshed.expires_in * 1000).toISOString()
              : null;
            await admin.from('instagram_token_state').upsert({
              id: 'default',
              access_token: refreshed.access_token,
              refreshed_at: new Date().toISOString(),
              expires_at: expiresAt,
            });
            return refreshed.access_token;
          }
        }
      }
    }

    return activeToken;
  } catch {
    return envToken;
  }
}

async function fetchFromMetaApi(
  accessToken: string,
  instagramUserId: string
): Promise<CachedPostRow[]> {
  const fields =
    'id,caption,media_type,media_product_type,media_url,thumbnail_url,permalink,timestamp';

  const endpoint = instagramUserId
    ? `https://graph.facebook.com/v21.0/${encodeURIComponent(
        instagramUserId
      )}/media`
    : 'https://graph.instagram.com/v21.0/me/media';

  const url = new URL(endpoint);
  url.searchParams.set('fields', fields);
  url.searchParams.set('limit', String(MAX_STORED_POSTS));
  url.searchParams.set('access_token', accessToken);

  const res = await fetch(url.toString());
  const payload = (await res.json()) as {
    data?: MetaMediaItem[];
    error?: { message?: string };
  };

  if (!res.ok || !Array.isArray(payload.data)) {
    throw new Error(
      payload.error?.message ||
        `Meta API devolvio estado HTTP ${res.status}`
    );
  }

  const nowIso = new Date().toISOString();
  const normalized: CachedPostRow[] = [];

  for (const item of payload.data) {
    const mediaType: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM' =
      item.media_type === 'VIDEO'
        ? 'VIDEO'
        : item.media_type === 'CAROUSEL_ALBUM'
        ? 'CAROUSEL_ALBUM'
        : 'IMAGE';

    // Para Videos/Reels, Meta devuelve la miniatura en thumbnail_url
    const imageUrl =
      mediaType === 'VIDEO'
        ? item.thumbnail_url || item.media_url || ''
        : item.media_url || item.thumbnail_url || '';

    if (!item.id || !imageUrl || !item.permalink) {
      continue;
    }

    normalized.push({
      id: item.id,
      media_type: mediaType,
      media_product_type:
        item.media_product_type || (mediaType === 'VIDEO' ? 'REELS' : 'FEED'),
      image_url: imageUrl,
      permalink: item.permalink,
      caption: (item.caption || '').slice(0, 500),
      published_at: item.timestamp || nowIso,
      fetched_at: nowIso,
    });
  }

  return normalized;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const reqUrl = new URL(req.url);
    let limit = Number(reqUrl.searchParams.get('limit') || '12');

    if (req.method === 'POST') {
      try {
        const body = (await req.json()) as {
          limit?: number;
        };
        if (typeof body.limit === 'number' && Number.isFinite(body.limit)) {
          limit = body.limit;
        }
      } catch {
        // Cuerpo vacio permitido
      }
    }

    limit = Math.max(1, Math.min(MAX_STORED_POSTS, Math.floor(limit) || 12));

    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const envToken = (Deno.env.get('INSTAGRAM_ACCESS_TOKEN') || '').trim();
    const instagramUserId = (Deno.env.get('INSTAGRAM_USER_ID') || '').trim();
    const username =
      (Deno.env.get('INSTAGRAM_USERNAME') || 'elquartostudio').trim();

    const admin =
      supabaseUrl && serviceRoleKey
        ? createClient(supabaseUrl, serviceRoleKey, {
            auth: { persistSession: false, autoRefreshToken: false },
          })
        : null;

    // 1. Consultar cache en PostgreSQL
    let cachedPosts: CachedPostRow[] = [];
    let lastSyncedAt: string | null = null;

    if (admin) {
      const [metaRes, postsRes] = await Promise.all([
        admin
          .from('instagram_sync_meta')
          .select('last_synced_at, username')
          .eq('id', 'default')
          .maybeSingle(),
        admin
          .from('instagram_posts')
          .select(
            'id, media_type, media_product_type, image_url, permalink, caption, published_at, fetched_at'
          )
          .order('published_at', { ascending: false })
          .limit(MAX_STORED_POSTS),
      ]);

      if (metaRes.data?.last_synced_at) {
        lastSyncedAt = metaRes.data.last_synced_at;
      }
      if (Array.isArray(postsRes.data)) {
        cachedPosts = postsRes.data as CachedPostRow[];
      }
    }

    const cacheAgeMs = lastSyncedAt
      ? Date.now() - new Date(lastSyncedAt).getTime()
      : Number.POSITIVE_INFINITY;

    if (cachedPosts.length > 0 && cacheAgeMs < CACHE_TTL_MS) {
      return jsonResponse({
        ok: true,
        source: 'cache',
        username,
        syncedAt: lastSyncedAt,
        posts: cachedPosts.slice(0, limit),
      });
    }

    // 2. Resolver token activo y sincronizar con Meta API
    const accessToken = await resolveAccessToken(
      admin,
      envToken,
      !instagramUserId
    );

    if (!accessToken) {
      // Si aun no hay token configurado pero existen filas cacheadas, devolverlas
      if (cachedPosts.length > 0) {
        return jsonResponse({
          ok: true,
          source: 'cache',
          stale: true,
          username,
          syncedAt: lastSyncedAt,
          posts: cachedPosts.slice(0, limit),
        });
      }

      return jsonResponse(
        {
          ok: false,
          configured: false,
          error:
            'Falta configurar el secreto INSTAGRAM_ACCESS_TOKEN en Supabase.',
          posts: [],
        },
        200
      );
    }

    try {
      const freshPosts = await fetchFromMetaApi(accessToken, instagramUserId);
      const syncedAt = new Date().toISOString();

      if (admin && freshPosts.length > 0) {
        await admin
          .from('instagram_posts')
          .upsert(freshPosts, { onConflict: 'id' });

        // Limpiar posts viejos fuera de los ultimos MAX_STORED_POSTS
        const keepIds = new Set(freshPosts.map((p) => p.id));
        const staleIds = cachedPosts
          .map((p) => p.id)
          .filter((id) => !keepIds.has(id));
        if (staleIds.length > 0) {
          await admin.from('instagram_posts').delete().in('id', staleIds);
        }

        await admin.from('instagram_sync_meta').upsert({
          id: 'default',
          username,
          last_synced_at: syncedAt,
        });
      }

      return jsonResponse({
        ok: true,
        source: 'live',
        username,
        syncedAt,
        posts: freshPosts.slice(0, limit),
      });
    } catch (metaErr) {
      // Si Meta falla temporalmente, devolvemos el cache existente en lugar de romper la UI
      if (cachedPosts.length > 0) {
        return jsonResponse({
          ok: true,
          source: 'cache',
          stale: true,
          warning:
            metaErr instanceof Error ? metaErr.message : 'Error consultando Meta',
          username,
          syncedAt: lastSyncedAt,
          posts: cachedPosts.slice(0, limit),
        });
      }

      return jsonResponse(
        {
          ok: false,
          error:
            metaErr instanceof Error
              ? metaErr.message
              : 'No se pudo consultar Instagram Graph API',
          posts: [],
        },
        502
      );
    }
  } catch (err) {
    return jsonResponse(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Error inesperado',
        posts: [],
      },
      500
    );
  }
});
