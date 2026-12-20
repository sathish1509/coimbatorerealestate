import { useEffect, useRef, useState } from 'react';
import { USER_ROLES } from '@/shared/config/constants';
import {
  authService,
  subscribePublicAuthSync,
} from '@/shared/services/authService';

export function useAuth({ onSessionEnded } = {}) {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const prevIdentityRef = useRef(null);
  const onSessionEndedRef = useRef(onSessionEnded);
  onSessionEndedRef.current = onSessionEnded;

  useEffect(() => {
    let mounted = true;

    authService.getSessionAndRole().then(({ user: u, role: r, expiredReason }) => {
      if (!mounted) return;
      if (expiredReason === 'max_age') {
        onSessionEndedRef.current?.('Please sign in again to continue');
      }
      prevIdentityRef.current = u ? { id: u.id, phone: u.phone || '', role: r } : null;
      setUser(u);
      setRole(r);
      setLoading(false);
    });

    const unsub = authService.onAuthChange(async (session) => {
      if (!mounted) return;
      const nextUser = session?.user || null;
      const nextRole = session?.role || null;
      const event = session?.event;

      if (event === 'SESSION_MAX_AGE') {
        prevIdentityRef.current = null;
        setUser(null);
        setRole(null);
        onSessionEndedRef.current?.('Please sign in again to continue');
        setLoading(false);
        return;
      }

      if (!nextUser && prevIdentityRef.current && event === 'TOKEN_REFRESHED') {
        prevIdentityRef.current = null;
        setUser(null);
        setRole(null);
        onSessionEndedRef.current?.('Session ended, please sign in again');
        setLoading(false);
        return;
      }

      if (
        nextUser &&
        prevIdentityRef.current &&
        prevIdentityRef.current.id === nextUser.id &&
        ((prevIdentityRef.current.phone && nextUser.phone && prevIdentityRef.current.phone !== nextUser.phone) ||
          (prevIdentityRef.current.role && nextRole && prevIdentityRef.current.role !== nextRole))
      ) {
        prevIdentityRef.current = null;
        await authService.signOut({ preservePending: true });
        setUser(null);
        setRole(null);
        onSessionEndedRef.current?.('Please sign in again to continue');
        setLoading(false);
        return;
      }

      prevIdentityRef.current = nextUser
        ? { id: nextUser.id, phone: nextUser.phone || '', role: nextRole }
        : null;
      setUser(nextUser);
      setRole(nextRole);
      setLoading(false);
    });

    const unsubSync = subscribePublicAuthSync(() => {
      if (!mounted) return;
      prevIdentityRef.current = null;
      setUser(null);
      setRole(null);
    });

    return () => {
      mounted = false;
      unsub();
      unsubSync();
    };
  }, []);

  return { user, role, isAdmin: role === USER_ROLES.ADMIN, loading };
}
