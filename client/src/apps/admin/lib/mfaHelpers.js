export function hasVerifiedTotpFactor(factors) {
  return Array.isArray(factors)
    ? factors.some((f) => f?.factor_type === 'totp' && f?.status === 'verified')
    : false;
}

