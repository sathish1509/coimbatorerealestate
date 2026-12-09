import imageCompression from 'browser-image-compression';
import { IS_MOCK_MODE, MEDIA_BASE_URL } from '@/config/env';
import { STORAGE_BUCKET } from '@/config/constants';
import { compressPropertyPhoto, fileToDataUrl } from '@/lib/imageCompression';
import { buildBrandLogoPath, buildPropertyPhotoPaths } from '@/lib/storagePaths';
import { supabaseClient } from '@/lib/supabaseClient';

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

export const storageService = {
  resolveMediaUrl(pathOrUrl, bucket = STORAGE_BUCKET) {
    if (!pathOrUrl) return '';
    if (
      pathOrUrl.startsWith('data:') ||
      pathOrUrl.startsWith('http://') ||
      pathOrUrl.startsWith('https://') ||
      pathOrUrl.startsWith('/')
    ) {
      return pathOrUrl;
    }
    const cleanPath = pathOrUrl.replace(/^\/+/, '');
    if (MEDIA_BASE_URL) {
      return `${MEDIA_BASE_URL}/${bucket}/${cleanPath}`;
    }
    if (supabaseClient) {
      return supabaseClient.storage.from(bucket).getPublicUrl(cleanPath).data.publicUrl;
    }
    return cleanPath;
  },

  extractStoragePath(pathOrUrl, bucket = STORAGE_BUCKET) {
    if (!pathOrUrl || pathOrUrl.startsWith('data:') || pathOrUrl.startsWith('/')) {
      return null;
    }
    if (!pathOrUrl.startsWith('http://') && !pathOrUrl.startsWith('https://')) {
      return pathOrUrl.replace(/^\/+/, '');
    }
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = pathOrUrl.indexOf(marker);
    if (idx !== -1) {
      return pathOrUrl.slice(idx + marker.length);
    }
    if (MEDIA_BASE_URL && pathOrUrl.startsWith(`${MEDIA_BASE_URL}/${bucket}/`)) {
      return pathOrUrl.slice(`${MEDIA_BASE_URL}/${bucket}/`.length);
    }
    return null;
  },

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

