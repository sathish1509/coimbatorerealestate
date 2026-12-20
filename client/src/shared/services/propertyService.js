import { IS_MOCK_MODE } from '@/shared/config/env';
import { REQUIRE_LOGIN_TO_VIEW_LAND, STORAGE_BUCKET } from '@/shared/config/constants';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { mockStore } from '@/shared/services/mockStore';
import { storageService } from '@/shared/services/storageService';

function toCardShape(card) {
  const coverUrl = card.cover_image_url
    ? storageService.resolveMediaUrl(card.cover_image_url, STORAGE_BUCKET)
    : '';
  const coverThumb = card.cover_thumb_url
    ? storageService.resolveMediaUrl(card.cover_thumb_url, STORAGE_BUCKET)
    : coverUrl;
  return {
    id: card.id,
    title: card.title,
    slug: card.slug,
    location: card.location,
    landmark: card.landmark,
    land_area: card.land_area,
    area_unit: card.area_unit,
    price_per_unit: card.price_per_unit,
    total_price: card.total_price,
    property_type: card.property_type,
    facing: card.facing,
    approval_type: card.approval_type,
    status: card.status,
    is_featured: card.is_featured,
    is_published: card.is_published,
    created_at: card.created_at,
    property_images: coverUrl
      ? [{ id: 'cover', image_url: coverUrl, thumb_url: coverThumb, display_order: 0 }]
      : [],
  };
}

function hydratePropertyImages(prop) {
  if (!prop) return null;
  return {
    ...prop,
    property_images: (prop.property_images || []).map((img) => ({
      ...img,
      storage_path: storageService.extractStoragePath(img.image_url, STORAGE_BUCKET) || img.image_url,
      thumb_path: storageService.extractStoragePath(img.thumb_url, STORAGE_BUCKET) || img.thumb_url,
      image_url: storageService.resolveMediaUrl(img.image_url, STORAGE_BUCKET),
      thumb_url: storageService.resolveMediaUrl(img.thumb_url || img.image_url, STORAGE_BUCKET),
    })),
  };
}

const mockPropertyImpl = {
  async listPublished() {
    const published = mockStore.getProperties().filter((p) => p.is_published);
    if (!REQUIRE_LOGIN_TO_VIEW_LAND) {
      return { data: published, error: null };
    }
    return {
      data: published.map((p) => {
        const sorted = (p.property_images || [])
          .slice()
          .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
        return toCardShape({
          ...p,
          cover_image_url: sorted[0]?.image_url || '',
          cover_thumb_url: sorted[0]?.thumb_url || sorted[0]?.image_url || '',
        });
      }),
      error: null,
    };
  },
  async getBySlug(slug) {
    const item = mockStore.getProperties().find((p) => p.slug === slug && p.is_published);
    return { data: item || null, error: null };
  },
};

const realPropertyImpl = {
  async listPublished() {
    if (!supabaseClient) return { data: [], error: { message: 'Supabase not configured.' } };
    if (!REQUIRE_LOGIN_TO_VIEW_LAND) {
      const { data, error } = await supabaseClient
        .from('properties')
        .select('*, property_images(id, image_url, thumb_url, display_order)')
        .eq('is_published', true)
        .order('created_at', { ascending: false });
      return { data: (data || []).map(hydratePropertyImages), error };
    }
    const { data, error } = await supabaseClient
      .from('property_cards')
      .select('*')
      .order('created_at', { ascending: false });
    return { data: (data || []).map(toCardShape), error };
  },
  async getBySlug(slug) {
    if (!supabaseClient) return { data: null, error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient
      .from('properties')
      .select('*, property_images(id, image_url, thumb_url, display_order)')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle();
    return { data: hydratePropertyImages(data), error };
  },
};

export const propertyService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockPropertyImpl : realPropertyImpl;
