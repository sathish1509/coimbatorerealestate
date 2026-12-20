import { MEDIA_BASE_URL } from '@/shared/config/env';
import { STORAGE_BUCKET } from '@/shared/config/constants';
import { supabaseClient } from '@/shared/lib/supabaseClient';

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
};
