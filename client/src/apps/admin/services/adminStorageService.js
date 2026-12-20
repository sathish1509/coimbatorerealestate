import imageCompression from 'browser-image-compression';
import { IS_MOCK_MODE } from '@/shared/config/env';
import { STORAGE_BUCKET } from '@/shared/config/constants';
import { supabaseClient } from '@/shared/lib/supabaseClient';
import { storageService } from '@/shared/services/storageService';
import { compressPropertyPhoto, fileToDataUrl } from '@/apps/admin/lib/imageCompression';
import { buildBrandLogoPath, buildPropertyPhotoPaths } from '@/apps/admin/lib/storagePaths';

export const BRAND_BUCKET = 'brand';

const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
const MAX_LOGO_BYTES = 1024 * 1024;

async function prepareLogoFile(file) {
  if (!file || !ALLOWED_LOGO_TYPES.includes(file.type)) {
    return { file: null, error: { message: 'Please upload a PNG, JPG, WebP, or SVG logo.' } };
  }
  if (file.size > MAX_LOGO_BYTES) {
    return { file: null, error: { message: 'Logo file must be 1 MB or smaller.' } };
  }
  if (file.type === 'image/svg+xml') {
    return { file, error: null };
  }
  const compressed = await imageCompression(file, {
    maxSizeMB: 0.25,
    maxWidthOrHeight: 512,
    useWebWorker: true,
    preserveExif: false,
  });
  return { file: compressed, error: null };
}

export const adminStorageService = {
  resolveMediaUrl: storageService.resolveMediaUrl,
  extractStoragePath: storageService.extractStoragePath,

  async uploadPropertyPhoto(file, propertyId = null) {
    const { fullFile, thumbFile } = await compressPropertyPhoto(file);
    if (IS_MOCK_MODE) {
      const [image_url, thumb_url] = await Promise.all([
        fileToDataUrl(fullFile),
        fileToDataUrl(thumbFile),
      ]);
      return { path: image_url, thumb_path: thumb_url, image_url, thumb_url, error: null };
    }
    if (!supabaseClient) {
      return { path: null, thumb_path: null, image_url: null, thumb_url: null, error: { message: 'Supabase not configured.' } };
    }

    const { fullPath, thumbPath } = buildPropertyPhotoPaths(propertyId, 'jpg');

    const [fullRes, thumbRes] = await Promise.all([
      supabaseClient.storage.from(STORAGE_BUCKET).upload(fullPath, fullFile, {
        contentType: 'image/jpeg',
        upsert: false,
      }),
      supabaseClient.storage.from(STORAGE_BUCKET).upload(thumbPath, thumbFile, {
        contentType: 'image/jpeg',
        upsert: false,
      }),
    ]);

    if (fullRes.error || thumbRes.error) {
      return {
        path: null,
        thumb_path: null,
        image_url: null,
        thumb_url: null,
        error: fullRes.error || thumbRes.error,
      };
    }

    return {
      path: fullPath,
      thumb_path: thumbPath,
      image_url: this.resolveMediaUrl(fullPath, STORAGE_BUCKET),
      thumb_url: this.resolveMediaUrl(thumbPath, STORAGE_BUCKET),
      error: null,
    };
  },

  async uploadBrandLogo(file) {
    const { file: prepared, error } = await prepareLogoFile(file);
    if (error || !prepared) return { path: null, image_url: null, error };

    if (IS_MOCK_MODE) {
      const image_url = await fileToDataUrl(prepared);
      return { path: image_url, image_url, error: null };
    }
    if (!supabaseClient) {
      return { path: null, image_url: null, error: { message: 'Supabase not configured.' } };
    }

    const ext =
      prepared.type === 'image/svg+xml'
        ? 'svg'
        : prepared.type === 'image/webp'
          ? 'webp'
          : prepared.type === 'image/jpeg'
            ? 'jpg'
            : 'png';
    const path = buildBrandLogoPath(ext);
    const { error: uploadErr } = await supabaseClient.storage
      .from(BRAND_BUCKET)
      .upload(path, prepared, { contentType: prepared.type, upsert: false });

    if (uploadErr) return { path: null, image_url: null, error: uploadErr };
    return {
      path,
      image_url: this.resolveMediaUrl(path, BRAND_BUCKET),
      error: null,
    };
  },

  async deleteFiles(pathsOrUrls = [], bucket = STORAGE_BUCKET) {
    if (IS_MOCK_MODE || !supabaseClient) return { error: null };
    const cleanPaths = Array.from(
      new Set(
        pathsOrUrls
          .map((item) => this.extractStoragePath(item, bucket))
          .filter(Boolean)
      )
    );
    if (cleanPaths.length === 0) return { error: null };
    return supabaseClient.storage.from(bucket).remove(cleanPaths);
  },
};

