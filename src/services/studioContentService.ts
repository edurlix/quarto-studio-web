import type { ImageSourcePropType } from 'react-native';
import {
  PODCAST_PLANS,
  RENTAL_PLANS,
  STUDIO_ADDONS,
  STUDIO_PHOTOS,
  type ServiceCategory,
  type SpacePhotoTag,
  type StudioAddon,
  type StudioPhoto,
  type StudioPlan,
} from '@/src/data/studioData';
import { isSupabaseConfigured, supabase } from '@/src/lib/supabase';
import { Theme } from '@/src/theme/theme';

export interface PlanOverrideRow {
  plan_id: string;
  price_rd: number;
  original_price_rd: number | null;
  badge: string | null;
  hidden?: boolean;
  updated_at?: string;
}

export interface AddonOverrideRow {
  addon_id: string;
  price_rd: number;
  original_price_rd: number | null;
  hidden?: boolean;
  updated_at?: string;
}

export interface CustomPlanRow {
  id: string;
  category: ServiceCategory;
  name: string;
  tagline: string;
  price_rd: number;
  original_price_rd: number | null;
  billing_unit: 'hour' | 'month';
  min_hours: number;
  max_hours: number;
  includes: string[] | null;
  badge: string | null;
  accent_color: string;
  created_at?: string;
}

export interface CustomAddonRow {
  id: string;
  name: string;
  price_rd: number;
  original_price_rd: number | null;
  charge_type: 'hourly' | 'flat';
  note: string;
  created_at?: string;
}

export interface SiteImageRow {
  slot_key: string;
  image_url: string;
  title: string;
  subtitle: string;
  cta_label: string;
  active: boolean;
  updated_at?: string;
}

export interface CustomSpacePhotoRow {
  id: string;
  title: string;
  area: string;
  tag: SpacePhotoTag;
  description: string;
  image_url: string;
  created_at?: string;
}

export interface PromoBannerConfig {
  active: boolean;
  title: string;
  subtitle: string;
  ctaLabel: string;
  imageUrl: string;
}

export interface SiteImageSlotMeta {
  slotKey: string;
  label: string;
  section: string;
  defaultSource: ImageSourcePropType;
}

export const SERVICE_DEFAULT_IMAGES = {
  rental: require('../../assets/images/studio/renta-studio.jpg') as ImageSourcePropType,
  podcast: require('../../assets/images/studio/podcast1.jpg') as ImageSourcePropType,
  audiovisual: require('../../assets/images/studio/produccion.jpg') as ImageSourcePropType,
};

export const SITE_IMAGE_SLOTS: SiteImageSlotMeta[] = [
  // INICIO
  {
    slotKey: 'hero',
    label: 'Foto principal (Hero de Inicio)',
    section: 'Inicio',
    defaultSource: STUDIO_PHOTOS[0].source,
  },
  {
    slotKey: 'home_spread_rental',
    label: 'Bloque 01 — Renta de Estudio',
    section: 'Inicio',
    defaultSource: STUDIO_PHOTOS[1].source,
  },
  {
    slotKey: 'home_spread_podcast',
    label: 'Bloque 02 — Producción de Podcast',
    section: 'Inicio',
    defaultSource: STUDIO_PHOTOS[2].source,
  },
  {
    slotKey: 'home_duo_lounge',
    label: 'Bloque 03 — Área Lounge y Recepción',
    section: 'Inicio',
    defaultSource: STUDIO_PHOTOS[3].source,
  },
  {
    slotKey: 'home_duo_entrada',
    label: 'Bloque 03 — Entrada del Estudio',
    section: 'Inicio',
    defaultSource: STUDIO_PHOTOS[4].source,
  },
  // TARJETAS DE SERVICIOS EN INICIO
  {
    slotKey: 'service_rental',
    label: 'Tarjeta 01 — Renta de Estudio',
    section: 'Servicios y Planes (Inicio)',
    defaultSource: SERVICE_DEFAULT_IMAGES.rental,
  },
  {
    slotKey: 'service_podcast',
    label: 'Tarjeta 02 — Producción de Podcast',
    section: 'Servicios y Planes (Inicio)',
    defaultSource: SERVICE_DEFAULT_IMAGES.podcast,
  },
  {
    slotKey: 'service_audiovisual',
    label: 'Tarjeta 03 — Producción Audiovisual',
    section: 'Servicios y Planes (Inicio)',
    defaultSource: SERVICE_DEFAULT_IMAGES.audiovisual,
  },
  // EL ESPACIO (GALERIA)
  ...STUDIO_PHOTOS.map((p) => ({
    slotKey: `gallery_${p.id}`,
    label: `Galería: ${p.title}`,
    section: 'El Espacio',
    defaultSource: p.source,
  })),
  // INFO / CONTACTO
  {
    slotKey: 'contact_facade',
    label: 'Foto de fachada / entrada',
    section: 'Info y Ubicación',
    defaultSource: STUDIO_PHOTOS[4].source,
  },
];

export interface DynamicStudioContent {
  rentalPlans: StudioPlan[];
  podcastPlans: StudioPlan[];
  addons: StudioAddon[];
  photos: StudioPhoto[];
  siteImages: Record<string, SiteImageRow>;
  planOverrides: Record<string, PlanOverrideRow>;
  addonOverrides: Record<string, AddonOverrideRow>;
  customPlans: CustomPlanRow[];
  customAddons: CustomAddonRow[];
  customSpacePhotos: CustomSpacePhotoRow[];
  promoBanner: PromoBannerConfig | null;
}

export function buildDefaultContent(): DynamicStudioContent {
  return {
    rentalPlans: RENTAL_PLANS,
    podcastPlans: PODCAST_PLANS,
    addons: STUDIO_ADDONS,
    photos: STUDIO_PHOTOS,
    siteImages: {},
    planOverrides: {},
    addonOverrides: {},
    customPlans: [],
    customAddons: [],
    customSpacePhotos: [],
    promoBanner: null,
  };
}

function mapCustomPlanToStudioPlan(row: CustomPlanRow): StudioPlan {
  const accent =
    row.accent_color ||
    (row.category === 'podcast' ? Theme.colors.pink : Theme.colors.teal);
  const price = Number(row.price_rd);
  const orig =
    row.original_price_rd !== null &&
    row.original_price_rd !== undefined &&
    Number(row.original_price_rd) > price
      ? Number(row.original_price_rd)
      : undefined;

  return {
    id: row.id,
    category: row.category,
    name: row.name,
    tagline: row.tagline || '',
    priceRD: price,
    originalPriceRD: orig,
    billingUnit: row.billing_unit,
    minHours: row.billing_unit === 'month' ? 1 : Math.max(1, Number(row.min_hours) || 1),
    maxHours: row.billing_unit === 'month' ? 1 : Math.max(1, Number(row.max_hours) || 8),
    weeklySessions: row.billing_unit === 'month' ? 4 : undefined,
    includes: Array.isArray(row.includes)
      ? row.includes.filter((x) => typeof x === 'string' && x.trim().length > 0)
      : [],
    badge: row.badge?.trim() || undefined,
    accentColor: accent,
    accentSoft:
      row.category === 'podcast'
        ? Theme.colors.pinkSoft
        : Theme.colors.tealSoft,
    accentText:
      row.category === 'podcast'
        ? Theme.colors.pinkDark
        : Theme.colors.tealDark,
  };
}

function mapCustomAddonToStudioAddon(row: CustomAddonRow): StudioAddon {
  const price = Number(row.price_rd);
  const orig =
    row.original_price_rd !== null &&
    row.original_price_rd !== undefined &&
    Number(row.original_price_rd) > price
      ? Number(row.original_price_rd)
      : undefined;
  return {
    id: row.id,
    name: row.name,
    priceRD: price,
    originalPriceRD: orig,
    chargeType: row.charge_type,
    note: row.note?.trim() || undefined,
    category: row.charge_type === 'flat' ? 'cyclorama' : 'lighting',
  };
}

function mergePlans(
  basePlans: StudioPlan[],
  overrides: Record<string, PlanOverrideRow>,
  customRows: CustomPlanRow[],
  category: ServiceCategory
): StudioPlan[] {
  const mergedBase = basePlans
    .filter((plan) => !overrides[plan.id]?.hidden)
    .map((plan) => {
      const ov = overrides[plan.id];
      if (!ov) return plan;
      return {
        ...plan,
        priceRD: Number(ov.price_rd),
        originalPriceRD:
          ov.original_price_rd !== null &&
          ov.original_price_rd !== undefined &&
          Number(ov.original_price_rd) > Number(ov.price_rd)
            ? Number(ov.original_price_rd)
            : undefined,
        badge:
          ov.badge !== null && ov.badge !== undefined
            ? ov.badge.trim() || undefined
            : plan.badge,
      };
    });

  const mergedCustom = customRows
    .filter((r) => r.category === category)
    .map(mapCustomPlanToStudioPlan);

  return [...mergedBase, ...mergedCustom];
}

function mergeAddons(
  baseAddons: StudioAddon[],
  overrides: Record<string, AddonOverrideRow>,
  customRows: CustomAddonRow[]
): StudioAddon[] {
  const mergedBase = baseAddons
    .filter((addon) => !overrides[addon.id]?.hidden)
    .map((addon) => {
      const ov = overrides[addon.id];
      if (!ov) return addon;
      return {
        ...addon,
        priceRD: Number(ov.price_rd),
        originalPriceRD:
          ov.original_price_rd !== null &&
          ov.original_price_rd !== undefined &&
          Number(ov.original_price_rd) > Number(ov.price_rd)
            ? Number(ov.original_price_rd)
            : undefined,
      };
    });

  return [...mergedBase, ...customRows.map(mapCustomAddonToStudioAddon)];
}

const SPACE_TAG_DEFAULT_AREA: Record<SpacePhotoTag, string> = {
  all: 'Quarto Studio',
  ciclorama: 'Ciclorama',
  estudio: 'Set Principal',
  podcast: 'Podcast',
  lounge: 'Lounge y Acceso',
};

function applyPhotoOverrides(
  photos: StudioPhoto[],
  siteImages: Record<string, SiteImageRow>,
  customSpacePhotos: CustomSpacePhotoRow[]
): StudioPhoto[] {
  const baseWithOverrides = photos.map((photo) => {
    const ov = siteImages[`gallery_${photo.id}`];
    if (ov && ov.active && ov.image_url.trim()) {
      return {
        ...photo,
        source: { uri: ov.image_url.trim() },
      };
    }
    return photo;
  });

  const mappedCustom: StudioPhoto[] = customSpacePhotos
    .filter((row) => Boolean(row.image_url?.trim()))
    .map((row) => ({
      id: row.id,
      title: row.title,
      area: row.area?.trim() || SPACE_TAG_DEFAULT_AREA[row.tag] || 'El Espacio',
      tag: row.tag,
      description: row.description || '',
      source: { uri: row.image_url.trim() },
      aspectRatio: 16 / 10,
    }));

  return [...baseWithOverrides, ...mappedCustom];
}

export async function fetchDynamicStudioContent(): Promise<DynamicStudioContent> {
  const defaults = buildDefaultContent();
  if (!isSupabaseConfigured || !supabase) {
    return defaults;
  }

  try {
    const [
      plansRes,
      addonsRes,
      imagesRes,
      customPlansRes,
      customAddonsRes,
      customSpacePhotosRes,
    ] = await Promise.all([
      supabase
        .from('plan_overrides')
        .select(
          'plan_id, price_rd, original_price_rd, badge, hidden, updated_at'
        ),
      supabase
        .from('addon_overrides')
        .select('addon_id, price_rd, original_price_rd, hidden, updated_at'),
      supabase
        .from('site_images')
        .select(
          'slot_key, image_url, title, subtitle, cta_label, active, updated_at'
        ),
      supabase
        .from('custom_plans')
        .select(
          'id, category, name, tagline, price_rd, original_price_rd, billing_unit, min_hours, max_hours, includes, badge, accent_color, created_at'
        )
        .order('created_at', { ascending: true }),
      supabase
        .from('custom_addons')
        .select(
          'id, name, price_rd, original_price_rd, charge_type, note, created_at'
        )
        .order('created_at', { ascending: true }),
      supabase
        .from('custom_space_photos')
        .select('id, title, area, tag, description, image_url, created_at')
        .order('created_at', { ascending: true }),
    ]);

    const planOverrides: Record<string, PlanOverrideRow> = {};
    if (!plansRes.error && Array.isArray(plansRes.data)) {
      for (const row of plansRes.data as PlanOverrideRow[]) {
        planOverrides[row.plan_id] = row;
      }
    }

    const addonOverrides: Record<string, AddonOverrideRow> = {};
    if (!addonsRes.error && Array.isArray(addonsRes.data)) {
      for (const row of addonsRes.data as AddonOverrideRow[]) {
        addonOverrides[row.addon_id] = row;
      }
    }

    const siteImages: Record<string, SiteImageRow> = {};
    if (!imagesRes.error && Array.isArray(imagesRes.data)) {
      for (const row of imagesRes.data as SiteImageRow[]) {
        siteImages[row.slot_key] = row;
      }
    }

    const customPlans: CustomPlanRow[] =
      !customPlansRes.error && Array.isArray(customPlansRes.data)
        ? (customPlansRes.data as CustomPlanRow[])
        : [];

    const customAddons: CustomAddonRow[] =
      !customAddonsRes.error && Array.isArray(customAddonsRes.data)
        ? (customAddonsRes.data as CustomAddonRow[])
        : [];

    const customSpacePhotos: CustomSpacePhotoRow[] =
      !customSpacePhotosRes.error && Array.isArray(customSpacePhotosRes.data)
        ? (customSpacePhotosRes.data as CustomSpacePhotoRow[])
        : [];

    const promoRow = siteImages.promo_banner;
    const promoBanner: PromoBannerConfig | null =
      promoRow &&
      promoRow.active &&
      (promoRow.title.trim() || promoRow.image_url.trim())
        ? {
            active: true,
            title: promoRow.title.trim(),
            subtitle: promoRow.subtitle.trim(),
            ctaLabel: promoRow.cta_label.trim() || 'Ver tarifas y ofertas →',
            imageUrl: promoRow.image_url.trim(),
          }
        : null;

    return {
      rentalPlans: mergePlans(RENTAL_PLANS, planOverrides, customPlans, 'rental'),
      podcastPlans: mergePlans(
        PODCAST_PLANS,
        planOverrides,
        customPlans,
        'podcast'
      ),
      addons: mergeAddons(STUDIO_ADDONS, addonOverrides, customAddons),
      photos: applyPhotoOverrides(STUDIO_PHOTOS, siteImages, customSpacePhotos),
      siteImages,
      planOverrides,
      addonOverrides,
      customPlans,
      customAddons,
      customSpacePhotos,
      promoBanner,
    };
  } catch {
    return defaults;
  }
}
