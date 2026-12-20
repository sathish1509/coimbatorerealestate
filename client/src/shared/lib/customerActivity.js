/**
 * Single definition of customer "last activity" in JS (mirrors SQL compute_customer_last_activity):
 * The most recent timestamp among: joined_at, last_enquiry_at, last_saved_at, last_view_at.
 */
export function computeCustomerLastActivity({
  joinedAt,
  lastEnquiryAt = null,
  lastSavedAt = null,
  lastViewAt = null,
}) {
  const candidates = [joinedAt, lastEnquiryAt, lastSavedAt, lastViewAt]
    .filter(Boolean)
    .map((ts) => new Date(ts).getTime())
    .filter((ms) => Number.isFinite(ms));

  if (candidates.length === 0) return new Date().toISOString();
  return new Date(Math.max(...candidates)).toISOString();
}

