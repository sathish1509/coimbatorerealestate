import {
  APPROVAL_TYPES,
  DRAFT_STALE_DAYS,
  FACING_OPTIONS,
  PROPERTY_STATUS_LABELS,
  STALE_LISTING_DAYS,
  UTILITY_STATUSES,
  VERIFICATION_STALE_MONTHS,
} from '@/shared/config/constants';

export function statusLabel(status) {
  return PROPERTY_STATUS_LABELS[status] || status || 'Draft';
}

export function facingLabel(facing) {
  return FACING_OPTIONS.find((o) => o.value === facing)?.label || facing || 'Unknown';
}

export function approvalLabel(approval) {
  return APPROVAL_TYPES.find((o) => o.value === approval)?.label || approval || 'Not sure';
}

export function utilityLabel(val) {
  return UTILITY_STATUSES.find((o) => o.value === val)?.label || val || 'Not checked';
}

export function getNeedsUpdateReasons(prop, nowMs = Date.now()) {
  if (!prop) return [];
  const reasons = [];
  const updatedMs = prop.updated_at ? new Date(prop.updated_at).getTime() : 0;
  const createdMs = prop.created_at ? new Date(prop.created_at).getTime() : 0;

  const staleMs = STALE_LISTING_DAYS * 24 * 60 * 60 * 1000;
  if (prop.status !== 'sold' && updatedMs && nowMs - updatedMs > staleMs) {
    reasons.push('Not edited in 30+ days');
  }

  if (prop.documents_verified && prop.documents_verified_on) {
    const verDate = new Date(prop.documents_verified_on);
    const sixMonthsAgo = new Date(nowMs);
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - VERIFICATION_STALE_MONTHS);
    if (verDate < sixMonthsAgo) {
      reasons.push('Verification older than 6 months');
    }
  }

  const draftMs = DRAFT_STALE_DAYS * 24 * 60 * 60 * 1000;
  if (prop.status === 'draft' && (updatedMs || createdMs) && nowMs - (updatedMs || createdMs) > draftMs) {
    reasons.push('Draft older than 7 days');
  }

  if (prop.is_published && (!prop.property_images || prop.property_images.length === 0)) {
    reasons.push('Published listing missing photos');
  }

  return reasons;
}

export function isNeedsUpdate(prop, nowMs = Date.now()) {
  return getNeedsUpdateReasons(prop, nowMs).length > 0;
}

