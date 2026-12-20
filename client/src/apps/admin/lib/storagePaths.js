function getUuid() {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  throw new Error('crypto.randomUUID() is required to generate unguessable storage paths.');
}

/**
 * Builds unguessable UUID-only storage paths for a property photo and thumbnail.
 * Never includes title, slug, original filename, counters, or timestamps.
 */
export function buildPropertyPhotoPaths(propertyId = null, ext = 'jpg') {
  const folder = propertyId && /^[0-9a-f-]{36}$/i.test(String(propertyId))
    ? String(propertyId)
    : getUuid();
  const fileId = getUuid();
  const cleanExt = String(ext || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
  return {
    fullPath: `lands/${folder}/${fileId}.${cleanExt}`,
    thumbPath: `thumbs/${folder}/${fileId}.${cleanExt}`,
  };
}

/**
 * Builds an unguessable UUID-only storage path for the brand logo.
 */
export function buildBrandLogoPath(ext = 'png') {
  const cleanExt = String(ext || 'png').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'png';
  return `logo-${getUuid()}.${cleanExt}`;
}

