import { useEffect, useState } from 'react';
import { USER_ROLES } from '@/shared/config/constants';
import { authService } from '@/shared/services/authService';

export function useAuth() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    authService.getSessionAndRole().then(({ user: u, role: r }) => {
      if (!mounted) return;
      setUser(u);
      setRole(r);
      setLoading(false);
    });

    const unsub = authService.onAuthChange((session) => {
      if (!mounted) return;
      setUser(session?.user || null);
      setRole(session?.role || null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  return { user, role, isAdmin: role === USER_ROLES.ADMIN, loading };
}
