import { IS_MOCK_MODE } from '@/shared/config/env';
import { STORAGE_BUCKET, USER_ROLES } from '@/shared/config/constants';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { adminMockStore } from '@/apps/admin/services/adminMockStore';
import { adminStorageService } from '@/apps/admin/services/adminStorageService';

function hydratePropertyImages(prop) {
  if (!prop) return null;
  return {
    ...prop,
    property_images: (prop.property_images || []).map((img) => ({
      ...img,
      storage_path: adminStorageService.extractStoragePath(img.image_url, STORAGE_BUCKET) || img.image_url,
      thumb_path: adminStorageService.extractStoragePath(img.thumb_url, STORAGE_BUCKET) || img.thumb_url,
      image_url: adminStorageService.resolveMediaUrl(img.image_url, STORAGE_BUCKET),
      thumb_url: adminStorageService.resolveMediaUrl(img.thumb_url || img.image_url, STORAGE_BUCKET),
    })),
  };
}

const mockPropertyImpl = {
  async listAllAdmin() {
    const privLocMap = adminMockStore.getPrivateLocations();
    const privDetMap = adminMockStore.getPrivateDetails();
    const list = adminMockStore.getProperties().map((p) => ({
      ...p,
      property_private_location: privLocMap[p.id] || null,
      property_private_details: privDetMap[p.id] || null,
    }));
    return { data: list, error: null };
  },
  async uploadCompressedPhoto(file, propertyId = null) {
    return adminStorageService.uploadPropertyPhoto(file, propertyId);
  },
  async uploadBrandLogo(file) {
    return adminStorageService.uploadBrandLogo(file);
  },
  async create(payload, images = [], privateLocation = null, privateDetails = null) {
    const now = new Date().toISOString();
    const total_price = Number(payload.land_area || 0) * Number(payload.price_per_unit || 0);
    const newId = `mock-prop-${Date.now()}`;
    const newItem = {
      ...payload,
      id: newId,
      total_price,
      created_at: now,
      updated_at: now,
      property_images: images.map((img, idx) => ({
        id: `mock-img-${Date.now()}-${idx}`,
        image_url: img.image_url,
        thumb_url: img.thumb_url || img.image_url,
        display_order: idx,
      })),
    };
    adminMockStore.setProperties([newItem, ...adminMockStore.getProperties()]);

    if (privateLocation) {
      const privMap = adminMockStore.getPrivateLocations();
      privMap[newId] = { property_id: newId, ...privateLocation, updated_at: now };
      adminMockStore.setPrivateLocations(privMap);
    }
    if (privateDetails) {
      const detMap = adminMockStore.getPrivateDetails();
      detMap[newId] = { property_id: newId, ...privateDetails, updated_at: now };
      adminMockStore.setPrivateDetails(detMap);
    }
    return { data: newItem, error: null };
  },
  async update(id, patch, images, privateLocation, privateDetails) {
    if (adminMockStore.getSession()?.role !== USER_ROLES.ADMIN) {
      return { error: { message: 'Admin access required.' } };
    }
    const now = new Date().toISOString();
    const existingList = adminMockStore.getProperties();
    const current = existingList.find((p) => p.id === id);

    if (
      current &&
      patch.price_per_unit !== undefined &&
      Number(patch.price_per_unit) !== Number(current.price_per_unit)
    ) {
      const history = adminMockStore.getPriceHistory();
      adminMockStore.setPriceHistory([
        {
          id: `mock-ph-${Date.now()}`,
          property_id: id,
          old_price_per_unit: Number(current.price_per_unit),
          new_price_per_unit: Number(patch.price_per_unit),
          changed_by: adminMockStore.getSession()?.user?.id || 'mock-admin',
          changed_at: now,
        },
        ...history,
      ]);
    }

    const next = existingList.map((p) => {
      if (p.id !== id) return p;
      const merged = { ...p, ...patch, updated_at: now };
      merged.total_price = Number(merged.land_area || 0) * Number(merged.price_per_unit || 0);
      if (images !== undefined) {
        merged.property_images = images.map((img, idx) => ({
          id: img.id || `mock-img-${Date.now()}-${idx}`,
          image_url: img.image_url,
          thumb_url: img.thumb_url || img.image_url,
          display_order: idx,
        }));
      }
      return merged;
    });
    adminMockStore.setProperties(next);

    if (privateLocation !== undefined) {
      const privMap = adminMockStore.getPrivateLocations();
      privMap[id] = { property_id: id, ...privateLocation, updated_at: now };
      adminMockStore.setPrivateLocations(privMap);
    }
    if (privateDetails !== undefined) {
      const detMap = adminMockStore.getPrivateDetails();
      detMap[id] = { ...(detMap[id] || {}), property_id: id, ...privateDetails, updated_at: now };
      adminMockStore.setPrivateDetails(detMap);
    }
    return { error: null };
  },
  async listPriceHistory(propertyId) {
    if (adminMockStore.getSession()?.role !== USER_ROLES.ADMIN) {
      return { data: [], error: null };
    }
    const list = adminMockStore
      .getPriceHistory()
      .filter((h) => h.property_id === propertyId)
      .sort((a, b) => new Date(b.changed_at) - new Date(a.changed_at));
    return { data: list, error: null };
  },
  async remove(id) {
    adminMockStore.setProperties(adminMockStore.getProperties().filter((p) => p.id !== id));
    const privMap = adminMockStore.getPrivateLocations();
    delete privMap[id];
    adminMockStore.setPrivateLocations(privMap);
    const detMap = adminMockStore.getPrivateDetails();
    delete detMap[id];
    adminMockStore.setPrivateDetails(detMap);
    adminMockStore.setPriceHistory(adminMockStore.getPriceHistory().filter((h) => h.property_id !== id));
    return { error: null };
  },
};

const realPropertyImpl = {
  async listAllAdmin() {
    if (!supabaseClient) return { data: [], error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient
      .from('properties')
      .select(
        '*, property_images(id, image_url, thumb_url, display_order), property_private_location(*), property_private_details(*)'
      )
      .order('created_at', { ascending: false });
    return { data: (data || []).map(hydratePropertyImages), error };
  },
  async uploadCompressedPhoto(file, propertyId = null) {
    return adminStorageService.uploadPropertyPhoto(file, propertyId);
  },
  async uploadBrandLogo(file) {
    return adminStorageService.uploadBrandLogo(file);
  },
  async create(payload, images = [], privateLocation = null, privateDetails = null) {
    if (!supabaseClient) return { data: null, error: { message: 'Supabase not configured.' } };
    const total_price = Number(payload.land_area || 0) * Number(payload.price_per_unit || 0);
    const wantsPublished = Boolean(payload.is_published);
    const { data, error } = await supabaseClient
      .from('properties')
      .insert({ ...payload, is_published: false, total_price })
      .select()
      .single();

    if (error || !data) return { data: null, error };

    if (images.length > 0) {
      const { error: imgErr } = await supabaseClient.from('property_images').insert(
        images.map((img, idx) => ({
          property_id: data.id,
          image_url:
            adminStorageService.extractStoragePath(img.path || img.storage_path || img.image_url, STORAGE_BUCKET) ||
            img.image_url,
          thumb_url:
            adminStorageService.extractStoragePath(
              img.thumb_path || img.thumb_url || img.image_url,
              STORAGE_BUCKET
            ) ||
            img.thumb_url ||
            img.image_url,
          display_order: idx,
        }))
      );
      if (imgErr) return { data: null, error: imgErr };
    }

    if (wantsPublished) {
      const { error: pubErr } = await supabaseClient
        .from('properties')
        .update({ is_published: true })
        .eq('id', data.id);
      if (pubErr) return { data: null, error: pubErr };
      data.is_published = true;
    }

    if (privateLocation) {
      await supabaseClient.from('property_private_location').upsert(
        {
          property_id: data.id,
          latitude: privateLocation.latitude || null,
          longitude: privateLocation.longitude || null,
          map_link: privateLocation.map_link || null,
          map_embed_url: privateLocation.map_embed_url || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'property_id' }
      );
    }

    if (privateDetails) {
      await supabaseClient.from('property_private_details').upsert(
        {
          property_id: data.id,
          owner_name: privateDetails.owner_name || null,
          owner_phone: privateDetails.owner_phone || null,
          survey_number: privateDetails.survey_number || null,
          subdivision: privateDetails.subdivision || null,
          commission_terms: privateDetails.commission_terms || null,
          min_acceptable_price:
            privateDetails.min_acceptable_price !== '' && privateDetails.min_acceptable_price != null
              ? Number(privateDetails.min_acceptable_price)
              : null,
          internal_notes: privateDetails.internal_notes || null,
          sold_date: privateDetails.sold_date || null,
          final_price:
            privateDetails.final_price !== '' && privateDetails.final_price != null
              ? Number(privateDetails.final_price)
              : null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'property_id' }
      );
    }

    return { data, error: null };
  },
  async update(id, patch, images, privateLocation, privateDetails) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };

    if (images !== undefined) {
      const { data: oldRows } = await supabaseClient
        .from('property_images')
        .select('image_url, thumb_url')
        .eq('property_id', id);

      await supabaseClient.from('property_images').delete().eq('property_id', id);
      const nextRows = images.map((img, idx) => ({
        property_id: id,
        image_url:
          adminStorageService.extractStoragePath(img.path || img.storage_path || img.image_url, STORAGE_BUCKET) ||
          img.image_url,
        thumb_url:
          adminStorageService.extractStoragePath(
            img.thumb_path || img.thumb_url || img.image_url,
            STORAGE_BUCKET
          ) ||
          img.thumb_url ||
          img.image_url,
        display_order: idx,
      }));
      if (nextRows.length > 0) {
        const { error: imgErr } = await supabaseClient.from('property_images').insert(nextRows);
        if (imgErr) return { error: imgErr };
      }

      const keptPaths = new Set(nextRows.flatMap((r) => [r.image_url, r.thumb_url]));
      const removedPaths = (oldRows || [])
        .flatMap((r) => [r.image_url, r.thumb_url])
        .filter((p) => p && !keptPaths.has(p));
      if (removedPaths.length > 0) {
        await adminStorageService.deleteFiles(removedPaths, STORAGE_BUCKET);
      }
    }

    const { error } = await supabaseClient.from('properties').update(patch).eq('id', id);
    if (error) return { error };

    if (privateLocation !== undefined) {
      await supabaseClient.from('property_private_location').upsert(
        {
          property_id: id,
          latitude: privateLocation.latitude || null,
          longitude: privateLocation.longitude || null,
          map_link: privateLocation.map_link || null,
          map_embed_url: privateLocation.map_embed_url || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'property_id' }
      );
    }

    if (privateDetails !== undefined) {
      const detRow = { property_id: id, updated_at: new Date().toISOString() };
      if (privateDetails.owner_name !== undefined) detRow.owner_name = privateDetails.owner_name || null;
      if (privateDetails.owner_phone !== undefined) detRow.owner_phone = privateDetails.owner_phone || null;
      if (privateDetails.survey_number !== undefined) detRow.survey_number = privateDetails.survey_number || null;
      if (privateDetails.subdivision !== undefined) detRow.subdivision = privateDetails.subdivision || null;
      if (privateDetails.commission_terms !== undefined) detRow.commission_terms = privateDetails.commission_terms || null;
      if (privateDetails.min_acceptable_price !== undefined) {
        detRow.min_acceptable_price =
          privateDetails.min_acceptable_price !== '' && privateDetails.min_acceptable_price != null
            ? Number(privateDetails.min_acceptable_price)
            : null;
      }
      if (privateDetails.internal_notes !== undefined) detRow.internal_notes = privateDetails.internal_notes || null;
      if (privateDetails.sold_date !== undefined) detRow.sold_date = privateDetails.sold_date || null;
      if (privateDetails.final_price !== undefined) {
        detRow.final_price =
          privateDetails.final_price !== '' && privateDetails.final_price != null
            ? Number(privateDetails.final_price)
            : null;
      }
      const { error: detErr } = await supabaseClient
        .from('property_private_details')
        .upsert(detRow, { onConflict: 'property_id' });
      if (detErr) return { error: detErr };
    }

    return { error: null };
  },
  async listPriceHistory(propertyId) {
    if (!supabaseClient) return { data: [], error: { message: 'Supabase not configured.' } };
    const { data, error } = await supabaseClient
      .from('price_history')
      .select('id, property_id, old_price_per_unit, new_price_per_unit, changed_by, changed_at')
      .eq('property_id', propertyId)
      .order('changed_at', { ascending: false });
    return { data: data || [], error };
  },
  async remove(id) {
    if (!supabaseClient) return { error: { message: 'Supabase not configured.' } };
    const { data: oldRows } = await supabaseClient
      .from('property_images')
      .select('image_url, thumb_url')
      .eq('property_id', id);
    const { error } = await supabaseClient.from('properties').delete().eq('id', id);
    if (!error && oldRows?.length) {
      const paths = oldRows.flatMap((r) => [r.image_url, r.thumb_url]).filter(Boolean);
      await adminStorageService.deleteFiles(paths, STORAGE_BUCKET);
    }
    return { error };
  },
};

export const adminPropertyService =
  import.meta.env.DEV && IS_MOCK_MODE ? mockPropertyImpl : realPropertyImpl;

