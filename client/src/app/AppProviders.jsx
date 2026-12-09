import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { DEFAULT_BUSINESS } from '@/config/business';
import { ENQUIRY_PURPOSES, ENQUIRY_TYPES } from '@/config/constants';
import { useAuth } from '@/hooks/useAuth';
import { clearPendingAction, getPendingAction, setPendingAction } from '@/lib/pendingAction';
import { authService } from '@/services/authService';
import { customerService } from '@/services/customerService';
import { enquiryService } from '@/services/enquiryService';
import { propertyService } from '@/services/propertyService';
import { settingsService } from '@/services/settingsService';

const AppContext = createContext(null);

export function AppProviders({ children }) {
  const { user, isAdmin } = useAuth();

  const [properties, setProperties] = useState([]);
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [propertiesError, setPropertiesError] = useState(null);

  const [settings, setSettings] = useState(DEFAULT_BUSINESS);
  const [savedIds, setSavedIds] = useState([]);
  const [savedLoading, setSavedLoading] = useState(false);

  const [customerProfile, setCustomerProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [userEnquiries, setUserEnquiries] = useState([]);
  const [enquiriesLoading, setEnquiriesLoading] = useState(false);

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
    setPropertiesLoading(true);
    setPropertiesError(null);
    const { data, error } = isAdmin
      ? await propertyService.listAllAdmin()
      : await propertyService.listPublished();
    if (error) {
      setPropertiesError('Could not load land listings.');
      setProperties([]);
    } else {
      setProperties(data);
    }
    setPropertiesLoading(false);
  }, [isAdmin]);

  const refreshSettings = useCallback(async () => {
    const { data } = await settingsService.get();
    if (data) setSettings(data);
  }, []);

  const refreshSaved = useCallback(async (uid) => {
    if (!uid) {
      setSavedIds([]);
      return;
    }
    setSavedLoading(true);
    const { data } = await customerService.getSavedIds(uid);
    setSavedIds(data || []);
    setSavedLoading(false);
  }, []);

  const refreshUserEnquiries = useCallback(async () => {
    if (!user) {
      setUserEnquiries([]);
      return;
    }
    setEnquiriesLoading(true);
    const { data } = await enquiryService.listMine(user.id);
    setUserEnquiries(data || []);
    setEnquiriesLoading(false);
  }, [user]);

  const refreshAdminEnquiries = useCallback(async () => {
    if (!isAdmin) return;
    setAdminEnquiriesLoading(true);
    const { data } = await enquiryService.listAllAdmin();
    setAdminEnquiries(data || []);
    setAdminEnquiriesLoading(false);
  }, [isAdmin]);

  const loadProfile = useCallback(async (uid, fallbackPhone) => {
    setProfileLoading(true);
    const { data } = await authService.getCustomerProfile(uid);
    setCustomerProfile(
      data || {
        id: uid,
        name: '',
        phone: fallbackPhone || '',
        email: '',
        purpose: ENQUIRY_PURPOSES.BUY,
      }
    );
    setProfileLoading(false);
  }, []);

  const completePendingAction = useCallback(async (uid) => {
    const pending = getPendingAction();
    if (!pending) return { completed: false };

    try {
      if (pending.type === 'view_land') {
        clearPendingAction();
        return {
          completed: true,
          returnTo: pending.returnTo,
          message: null,
        };
      }
      if (pending.type === 'save' && pending.propertyId) {
        const { error } = await customerService.saveProperty(uid, pending.propertyId);
        if (error) throw error;
        clearPendingAction();
        return {
          completed: true,
          returnTo: pending.returnTo,
          message: 'Land saved to your shortlist',
        };
      }
      if (pending.type === 'location_request' && pending.propertyId) {
        const { data: profile } = await authService.getCustomerProfile(uid);
        const { error } = await enquiryService.create({
          user_id: uid,
          property_id: pending.propertyId,
          enquiry_type: ENQUIRY_TYPES.LOCATION_REQUEST,
          purpose: ENQUIRY_PURPOSES.BUY,
          customer_name: profile?.name || 'Customer',
          phone: profile?.phone || '',
          message: `Requested exact location for ${pending.propertyTitle || 'land listing'}`,
        });
        if (error) throw error;
        clearPendingAction();
        return {
          completed: true,
          returnTo: pending.returnTo,
          message: 'Thanks, I will share the exact location when we arrange a visit.',
        };
      }
      if (pending.type === 'enquiry' && pending.formValues) {
        const { error } = await enquiryService.create({
          ...pending.formValues,
          user_id: uid,
        });
        if (error) throw error;
        clearPendingAction();
        return {
          completed: true,
          returnTo: pending.returnTo,
          message: `Enquiry sent! ${settings.business_name} will call you shortly.`,
        };
      }
    } catch {
      clearPendingAction();
    }
    return { completed: false };
  }, [settings.business_name]);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  useEffect(() => {
    refreshProperties();
  }, [refreshProperties]);

  useEffect(() => {
    if (isAdmin) refreshAdminEnquiries();
    else setAdminEnquiries([]);
  }, [isAdmin, refreshAdminEnquiries]);

  useEffect(() => {
    if (!user) {
      setCustomerProfile(null);
      setSavedIds([]);
      setUserEnquiries([]);
      return;
    }

    loadProfile(user.id, user.phone);
    refreshSaved(user.id);
    refreshUserEnquiries();

    completePendingAction(user.id).then((res) => {
      if (res.completed) {
        if (res.message) showToast(res.message);
        refreshSaved(user.id);
        refreshUserEnquiries();
      }
    });
  }, [user, loadProfile, refreshSaved, refreshUserEnquiries, completePendingAction, showToast]);

  const toggleSaveProperty = async (propertyId, returnTo = '/lands') => {
    if (!user) {
      setPendingAction({ type: 'save', propertyId, returnTo });
      return 'deferred';
    }
    const exists = savedIds.includes(propertyId);
    if (exists) {
      const { error } = await customerService.removeSavedProperty(user.id, propertyId);
      if (error) {
        showToast('Could not remove saved land');
        return 'saved';
      }
      setSavedIds((prev) => prev.filter((id) => id !== propertyId));
      showToast('Removed from saved lands');
      return 'removed';
    }
    const { error } = await customerService.saveProperty(user.id, propertyId);
    if (error) {
      showToast('Could not save land');
      return 'removed';
    }
    setSavedIds((prev) => [...prev, propertyId]);
    showToast('Saved to your shortlist');
    return 'saved';
  };

  const submitEnquiry = async (payload, returnTo = '/contact') => {
    if (!user) {
      setPendingAction({
        type: 'enquiry',
        propertyId: payload.property_id || null,
        formValues: payload,
        returnTo,
      });
      return 'deferred';
    }

    const { error } = await enquiryService.create({ ...payload, user_id: user.id });
    if (error) {
      showToast('Could not submit enquiry. Please try again.');
      return 'error';
    }
    showToast(`Enquiry sent! ${settings.business_name} will call you shortly.`);
    await refreshUserEnquiries();
    return 'sent';
  };

  const requestExactLocation = async (property, returnTo = '/lands') => {
    if (!user) {
      setPendingAction({
        type: 'location_request',
        propertyId: property.id,
        propertyTitle: property.title,
        returnTo,
      });
      return 'deferred';
    }

    const { error, duplicate } = await enquiryService.create({
      user_id: user.id,
      property_id: property.id,
      enquiry_type: ENQUIRY_TYPES.LOCATION_REQUEST,
      purpose: ENQUIRY_PURPOSES.BUY,
      customer_name: customerProfile?.name || 'Customer',
      phone: customerProfile?.phone || user.phone || '',
      message: `Requested exact location for ${property.title}`,
    });

    if (error) {
      showToast('Could not submit request. Please try again.');
      return 'error';
    }
    if (!duplicate) {
      showToast('Thanks, I will share the exact location when we arrange a visit.');
    }
    await refreshUserEnquiries();
    return 'sent';
  };

  const updateProfile = async (patch) => {
    if (!user) return false;
    const next = {
      id: user.id,
      name: patch.name ?? customerProfile?.name ?? '',
      phone: customerProfile?.phone || user.phone || '',
      email: patch.email !== undefined ? patch.email || null : customerProfile?.email || null,
      purpose: patch.purpose ?? customerProfile?.purpose ?? ENQUIRY_PURPOSES.BUY,
    };
    const { error } = await authService.upsertCustomerProfile(next);
    if (error) {
      showToast('Could not update profile');
      return false;
    }
    setCustomerProfile(next);
    showToast('Profile updated');
    return true;
  };

  const deleteAccount = async () => {
    if (!user) return false;
    const { error } = await authService.deleteOwnAccount(user.id);
    if (error) {
      showToast('Could not delete account right now');
      return false;
    }
    setCustomerProfile(null);
    setSavedIds([]);
    setUserEnquiries([]);
    showToast('Your account has been deleted');
    return true;
  };

  const updateBusinessSettings = async (patch) => {
    const { data, error } = await settingsService.update(patch);
    if (error) {
      showToast('Could not save settings');
      return false;
    }
    if (data) setSettings(data);
    showToast('Settings saved');
    return true;
  };

  const requestViewLand = (propertyId, returnTo) => {
    setPendingAction({ type: 'view_land', propertyId, returnTo });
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
        savedIds,
        savedLoading,
        toggleSaveProperty,
        requestViewLand,
        customerProfile,
        profileLoading,
        updateProfile,
        deleteAccount,
        userEnquiries,
        enquiriesLoading,
        refreshUserEnquiries,
        submitEnquiry,
        requestExactLocation,
        adminEnquiries,
        adminEnquiriesLoading,
        refreshAdminEnquiries,
        completePendingAction,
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

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProviders');
  return ctx;
}

