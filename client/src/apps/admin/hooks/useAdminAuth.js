import { useCallback, useEffect, useState } from 'react';
import { USER_ROLES } from '@/shared/config/constants';
import {
  adminAuthService,
  subscribeAdminAuthSync,
} from '@/apps/admin/services/adminAuthService';

export function useAdminAuth() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [mfaStatus, setMfaStatus] = useState({
    currentLevel: 'aal1',
    nextLevel: 'aal1',
    factors: [],
  });
  const [loading, setLoading] = useState(true);

  const refreshMfa = useCallback(async () => {
    const res = await adminAuthService.getMfaStatus();
    setMfaStatus({
      currentLevel: res.currentLevel || 'aal1',
      nextLevel: res.nextLevel || 'aal1',
      factors: res.factors || [],
    });
    return res;
  }, []);

  useEffect(() => {
    let mounted = true;

    adminAuthService.getSessionAndRole().then(async ({ user: u, role: r }) => {
      if (!mounted) return;
      setUser(u);
      setRole(r);
      if (u && r === USER_ROLES.ADMIN) {
        const res = await adminAuthService.getMfaStatus();
        if (mounted) {
          setMfaStatus({
            currentLevel: res.currentLevel || 'aal1',
            nextLevel: res.nextLevel || 'aal1',
            factors: res.factors || [],
          });
        }
      }
      if (mounted) setLoading(false);
    });

    const unsub = adminAuthService.onAuthChange(async (session) => {
      if (!mounted) return;
      const u = session?.user || null;
      const r = session?.role || null;
      setUser(u);
      setRole(r);
      if (u && r === USER_ROLES.ADMIN) {
        const res = await adminAuthService.getMfaStatus();
        if (mounted) {
          setMfaStatus({
            currentLevel: res.currentLevel || 'aal1',
            nextLevel: res.nextLevel || 'aal1',
            factors: res.factors || [],
          });
        }
      } else {
        setMfaStatus({ currentLevel: 'aal1', nextLevel: 'aal1', factors: [] });
      }
      if (mounted) setLoading(false);
    });

    const unsubSync = subscribeAdminAuthSync(() => {
      if (!mounted) return;
      setUser(null);
      setRole(null);
      setMfaStatus({ currentLevel: 'aal1', nextLevel: 'aal1', factors: [] });
    });

    return () => {
      mounted = false;
      unsub();
      unsubSync();
    };
  }, []);

  const isAdmin = role === USER_ROLES.ADMIN;
  const mfaRequired =
    isAdmin && mfaStatus.nextLevel === 'aal2' && mfaStatus.currentLevel !== 'aal2';

  return {
    user,
    role,
    isAdmin,
    mfaStatus,
    mfaRequired,
    refreshMfa,
    loading,
  };
}

