import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';

export interface InstagramPost {
  id: string;
  mediaType: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  mediaProductType: 'FEED' | 'REELS' | string;
  imageUrl: string;
  permalink: string;
  caption: string;
  publishedAt: string;
}

export interface InstagramFeedResult {
  posts: InstagramPost[];
  source: 'supabase' | 'fallback';
  syncedAt?: string;
}

interface RawPostRow {
  id: string;
  media_type: 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM';
  media_product_type?: string;
  image_url: string;
  permalink: string;
  caption?: string;
  published_at: string;
}

interface StoredFeedCache {
  savedAt: number;
  syncedAt?: string;
  posts: InstagramPost[];
}

const CLIENT_CACHE_KEY = 'quarto_studio_ig_feed_v1';
const CLIENT_CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutos en cliente

function mapRowToPost(row: RawPostRow): InstagramPost {
  return {
    id: row.id,
    mediaType: row.media_type,
    mediaProductType:
      row.media_product_type || (row.media_type === 'VIDEO' ? 'REELS' : 'FEED'),
    imageUrl: row.image_url,
    permalink: row.permalink,
    caption: row.caption ?? '',
    publishedAt: row.published_at,
  };
}

async function readClientCache(): Promise<StoredFeedCache | null> {
  try {
    const raw = await AsyncStorage.getItem(CLIENT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredFeedCache;
    if (
      !parsed ||
      !Array.isArray(parsed.posts) ||
      typeof parsed.savedAt !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function writeClientCache(
  posts: InstagramPost[],
  syncedAt?: string
): Promise<void> {
  try {
    const payload: StoredFeedCache = {
      savedAt: Date.now(),
      syncedAt,
      posts,
    };
    await AsyncStorage.setItem(CLIENT_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignorar errores de cuota de almacenamiento local
  }
}

export async function fetchInstagramFeed(
  limit = 12
): Promise<InstagramFeedResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { posts: [], source: 'fallback' };
  }

  // 1. Devolver cache local reciente si existe (evita parpadeos al navegar)
  const localCache = await readClientCache();
  if (
    localCache &&
    localCache.posts.length > 0 &&
    Date.now() - localCache.savedAt < CLIENT_CACHE_TTL_MS
  ) {
    return {
      posts: localCache.posts.slice(0, limit),
      source: 'supabase',
      syncedAt: localCache.syncedAt,
    };
  }

  // 2. Consultar la Supabase Edge Function (sincroniza con Meta y refresca cache SQL)
  try {
    const { data, error } = await supabase.functions.invoke('instagram-feed', {
      body: { limit },
    });

    if (!error && data && Array.isArray(data.posts) && data.posts.length > 0) {
      const posts = (data.posts as RawPostRow[])
        .filter((row) => Boolean(row.id && row.image_url && row.permalink))
        .map(mapRowToPost);

      if (posts.length > 0) {
        await writeClientCache(posts, data.syncedAt);
        return {
          posts: posts.slice(0, limit),
          source: 'supabase',
          syncedAt: data.syncedAt,
        };
      }
    }
  } catch {
    // Continuar al respaldo de tabla directa
  }

  // 3. Respaldo directo contra la tabla publica cacheada public.instagram_posts
  try {
    const { data, error } = await supabase
      .from('instagram_posts')
      .select(
        'id, media_type, media_product_type, image_url, permalink, caption, published_at'
      )
      .order('published_at', { ascending: false })
      .limit(limit);

    if (!error && Array.isArray(data) && data.length > 0) {
      const posts = (data as RawPostRow[])
        .filter((row) => Boolean(row.id && row.image_url && row.permalink))
        .map(mapRowToPost);

      if (posts.length > 0) {
        await writeClientCache(posts);
        return { posts, source: 'supabase' };
      }
    }
  } catch {
    // Degradar silenciosamente al respaldo local de fotos del estudio
  }

  if (localCache && localCache.posts.length > 0) {
    return {
      posts: localCache.posts.slice(0, limit),
      source: 'supabase',
      syncedAt: localCache.syncedAt,
    };
  }

  return { posts: [], source: 'fallback' };
}
