import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { DEFAULT_BUSINESS } from '@/shared/config/business';
import {
  ADMIN_IDLE_TIMEOUT_MINUTES,
  ADMIN_IDLE_WARNING_SECONDS,
  ADMIN_SESSION_MAX_HOURS,
} from '@/shared/config/timing';
import { AppContext } from '@/shared/context/AppContext';
import { AdminIdleWarningModal } from '@/apps/admin/components/AdminIdleWarningModal';
import { AdminSessionEndedModal } from '@/apps/admin/components/AdminSessionEndedModal';
import { useAdminAuth } from '@/apps/admin/hooks/useAdminAuth';
import {
  adminAuthService,
  getAdminLoginAt,
} from '@/apps/admin/services/adminAuthService';
import { adminEnquiryService } from '@/apps/admin/services/adminEnquiryService';
import { adminPropertyService } from '@/apps/admin/services/adminPropertyService';
import { adminSettingsService } from '@/apps/admin/services/adminSettingsService';

export function AdminProviders({ children }) {
  const { user, isAdmin, mfaRequired } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [properties, setProperties] = useState([]);
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [propertiesError, setPropertiesError] = useState(null);

  const [settings, setSettings] = useState(DEFAULT_BUSINESS);
  const [adminEnquiries, setAdminEnquiries] = useState([]);
  const [adminEnquiriesLoading, setAdminEnquiriesLoading] = useState(false);

  const [toastMessage, setToastMessage] = useState(null);
  const [backGuard, setBackGuard] = useState(null);

  const [uploadBusyCount, setUploadBusyCount] = useState(0);
  const [idleWarningOpen, setIdleWarningOpen] = useState(false);
  const [idleSecondsLeft, setIdleSecondsLeft] = useState(ADMIN_IDLE_WARNING_SECONDS);
  const [sessionEndedOpen, setSessionEndedOpen] = useState(false);

  const wasAuthenticatedRef = useRef(false);
  const intentionalSignOutRef = useRef(false);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    window.clearTimeout(window.__slToast);
    window.__slToast = window.setTimeout(() => setToastMessage(null), 3200);
  }, []);

  const beginUpload = useCallback(() => {
    setUploadBusyCount((c) => c + 1);
  }, []);

  const endUpload = useCallback(() => {
    setUploadBusyCount((c) => Math.max(0, c - 1));
  }, []);

  const clearAdminMemory = useCallback(() => {
    setProperties([]);
    setAdminEnquiries([]);
  }, []);

  const performSignOut = useCallback(
    async (toastText = null) => {
      intentionalSignOutRef.current = true;
      setIdleWarningOpen(false);
      await adminAuthService.signOut();
      clearAdminMemory();
      if (toastText) showToast(toastText);
      navigate('/login', { replace: true });
    },
    [clearAdminMemory, navigate, showToast]
  );

  const refreshProperties = useCallback(async () => {
    if (!isAdmin || mfaRequired) {
      setProperties([]);
      setPropertiesLoading(false);
      return;
    }
    setPropertiesLoading(true);
    setPropertiesError(null);
    const { data, error } = await adminPropertyService.listAllAdmin();
    if (error) {
      setPropertiesError('Could not load land listings.');
      setProperties([]);
    } else {
      setProperties(data);
    }
    setPropertiesLoading(false);
  }, [isAdmin, mfaRequired]);

  const refreshSettings = useCallback(async () => {
    const { data } = await adminSettingsService.get();
    if (data) setSettings(data);
  }, []);

  const refreshAdminEnquiries = useCallback(async () => {
    if (!isAdmin || mfaRequired) return;
    setAdminEnquiriesLoading(true);
    const { data } = await adminEnquiryService.listAllAdmin();
    setAdminEnquiries(data || []);
    setAdminEnquiriesLoading(false);
  }, [isAdmin, mfaRequired]);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    refreshProperties();
  }, [refreshProperties]);

  useEffect(() => {
    if (isAdmin && !mfaRequired) refreshAdminEnquiries();
    else setAdminEnquiries([]);
  }, [isAdmin, mfaRequired, refreshAdminEnquiries]);

  // Detect unexpected session end while working in the admin app
  useEffect(() => {
    if (user && isAdmin) {
      wasAuthenticatedRef.current = true;
      intentionalSignOutRef.current = false;
      setSessionEndedOpen(false);
      return;
    }

    if (location.pathname === '/login') {
      wasAuthenticatedRef.current = false;
      intentionalSignOutRef.current = false;
      setSessionEndedOpen(false);
      return;
    }

    if (wasAuthenticatedRef.current && !user) {
      wasAuthenticatedRef.current = false;
      if (!intentionalSignOutRef.current) {
        setSessionEndedOpen(true);
      }
      intentionalSignOutRef.current = false;
    }
  }, [user, isAdmin, location.pathname]);

  // Idle timeout with warning dialog (paused while an upload is running)
  useEffect(() => {
    if (!user || !isAdmin || uploadBusyCount > 0) return undefined;

    const totalIdleMs = ADMIN_IDLE_TIMEOUT_MINUTES * 60 * 1000;
    const warningLeadMs = Math.min(totalIdleMs - 1000, ADMIN_IDLE_WARNING_SECONDS * 1000);
    const warnAtMs = Math.max(1000, totalIdleMs - warningLeadMs);

    let warnTimer = null;
    const scheduleTimers = () => {
      if (warnTimer) window.clearTimeout(warnTimer);
      warnTimer = window.setTimeout(() => {
        setIdleSecondsLeft(ADMIN_IDLE_WARNING_SECONDS);
        setIdleWarningOpen(true);
      }, warnAtMs);
    };

    const handleActivity = () => {
      if (!idleWarningOpen) {
        scheduleTimers();
      }
    };

    const events = ['pointerdown', 'mousemove', 'keydown', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, handleActivity, { passive: true }));
    scheduleTimers();

    return () => {
      if (warnTimer) window.clearTimeout(warnTimer);
      events.forEach((evt) => window.removeEventListener(evt, handleActivity));
    };
  }, [user, isAdmin, uploadBusyCount, idleWarningOpen]);

  // Countdown while idle warning modal is open
  useEffect(() => {
    if (!idleWarningOpen) return undefined;
    if (idleSecondsLeft <= 0) {
      performSignOut(`Signed out after ${ADMIN_IDLE_TIMEOUT_MINUTES} minutes of inactivity`);
      return undefined;
    }
    const t = window.setTimeout(() => setIdleSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [idleWarningOpen, idleSecondsLeft, performSignOut]);

  // Absolute session cap (ADMIN_SESSION_MAX_HOURS from login)
  useEffect(() => {
    if (!user || !isAdmin) return undefined;
    const maxMs = ADMIN_SESSION_MAX_HOURS * 60 * 60 * 1000;
    const loginAt = getAdminLoginAt() || Date.now();
    const remainingMs = Math.max(0, maxMs - (Date.now() - loginAt));

    const capTimer = window.setTimeout(() => {
      performSignOut('Session time limit reached. Please sign in again.');
    }, remainingMs);

    return () => window.clearTimeout(capTimer);
  }, [user, isAdmin, performSignOut]);

  const updateBusinessSettings = async (patch) => {
    const { data, error } = await adminSettingsService.update(patch);
    if (error) {
      showToast('Could not save settings');
      return false;
    }
    if (data) setSettings(data);
    showToast('Settings saved');
    return true;
  };

  return (
    <AppContext.Provider
      value={{
        properties,
        propertiesLoading,
        propertiesError,
        refreshProperties,
        settings,
        updateBusinessSettings,
        adminEnquiries,
        adminEnquiriesLoading,
        refreshAdminEnquiries,
        backGuard,
        setBackGuard,
        toastMessage,
        showToast,
        beginUpload,
        endUpload,
        clearAdminMemory,
      }}
    >
      {children}
      <AdminIdleWarningModal
        open={idleWarningOpen}
        secondsLeft={idleSecondsLeft}
        onStaySignedIn={() => setIdleWarningOpen(false)}
        onSignOutNow={() => performSignOut('Signed out of Admin')}
      />
      <AdminSessionEndedModal
        open={sessionEndedOpen}
        onDismiss={() => setSessionEndedOpen(false)}
        onSignIn={() => {
          setSessionEndedOpen(false);
          const next = encodeURIComponent(location.pathname + location.search);
          navigate(`/login?next=${next}`, { replace: true });
        }}
      />
    </AppContext.Provider>
  );
}
