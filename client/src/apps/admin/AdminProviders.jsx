import React, { useCallback, useEffect, useState } from 'react';
import { DEFAULT_BUSINESS } from '@/shared/config/business';
import { AppContext } from '@/shared/context/AppContext';
import { useAdminAuth } from '@/apps/admin/hooks/useAdminAuth';
import { adminAuthService } from '@/apps/admin/services/adminAuthService';
import { adminEnquiryService } from '@/apps/admin/services/adminEnquiryService';
import { adminPropertyService } from '@/apps/admin/services/adminPropertyService';
import { adminSettingsService } from '@/apps/admin/services/adminSettingsService';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

export function AdminProviders({ children }) {
  const { user, isAdmin, mfaRequired } = useAdminAuth();

  const [properties, setProperties] = useState([]);
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [propertiesError, setPropertiesError] = useState(null);

  const [settings, setSettings] = useState(DEFAULT_BUSINESS);
  const [adminEnquiries, setAdminEnquiries] = useState([]);
  const [adminEnquiriesLoading, setAdminEnquiriesLoading] = useState(false);

  const [toastMessage, setToastMessage] = useState(null);
  const [backGuard, setBackGuard] = useState(null);

  const showToast = useCallback((msg) => {
    setToastMessage(msg);
    window.clearTimeout(window.__slToast);
    window.__slToast = window.setTimeout(() => setToastMessage(null), 3200);
  }, []);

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

  // 30-minute idle timeout for authenticated admin sessions
  useEffect(() => {
    if (!user || !isAdmin) return undefined;

    let timerId = null;
    const resetTimer = () => {
      if (timerId) window.clearTimeout(timerId);
      timerId = window.setTimeout(async () => {
        await adminAuthService.signOut();
        showToast('Signed out after 30 minutes of inactivity');
      }, IDLE_TIMEOUT_MS);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (timerId) window.clearTimeout(timerId);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [user, isAdmin, showToast]);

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
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

