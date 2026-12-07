import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as firebaseUpdateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from '../firebase';
import {
  deleteAllUserCloudData,
  ensureUserProfileInCloud,
  fetchUserInspectionsFromCloud,
  fetchUserProfileFromCloud,
  fetchUserProjectsFromCloud,
  saveBlueprintMetadataToCloud,
  saveInspectionSummaryToCloud,
  saveProjectToCloud,
  updateUserProfileInCloud,
  type CloudEngineerProject,
  type CloudInspectionSummary,
} from '../services/userCloudService';
import type { InspectionResult, LibraryBlueprintItem } from '../types';

export interface AuthUser {
  uid: string;
  fullName: string;
  email: string;
  organizationName: string;
  licenseNumber: string;
  provider: 'google' | 'password' | 'demo';
  emailVerified: boolean;
  isDemo: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  cloudInspections: CloudInspectionSummary[];
  cloudProjects: CloudEngineerProject[];
  isSyncingData: boolean;
  signInWithGoogle: (lang?: 'ar' | 'en') => Promise<boolean>;
  signInWithEmail: (email: string, password: string, lang?: 'ar' | 'en') => Promise<boolean>;
  signUpWithEmail: (params: {
    fullName: string;
    organizationName?: string;
    email: string;
    password: string;
    lang?: 'ar' | 'en';
  }) => Promise<{ ok: boolean; needsVerification?: boolean }>;
  sendPasswordReset: (email: string, lang?: 'ar' | 'en') => Promise<boolean>;
  resendVerificationEmail: (lang?: 'ar' | 'en') => Promise<boolean>;
  enterDemoMode: (lang?: 'ar' | 'en') => void;
  updateUserProfile: (updates: {
    fullName: string;
    organizationName: string;
    licenseNumber: string;
  }) => Promise<boolean>;
  signOutUser: () => Promise<void>;
  deleteAccountAndData: (lang?: 'ar' | 'en') => Promise<{ ok: boolean; message?: string }>;
  refreshUserRecords: () => Promise<void>;
  syncInspectionSummary: (result: InspectionResult, blueprintName?: string) => Promise<void>;
  syncProjectRecord: (project: {
    id?: string;
    projectName: string;
    companyOrEntity?: string;
    location?: string;
    contractor?: string;
    consultant?: string;
    permitNumber?: string;
  }) => Promise<void>;
  syncBlueprintRecord: (bp: LibraryBlueprintItem) => Promise<void>;
}

const DEMO_SESSION_KEY = 'ssi_demo_session_v1';
const PROFILE_META_PREFIX = 'ssi_profile_meta_';
const LOCAL_INSPECTIONS_PREFIX = 'ssi_user_inspections_';
const LOCAL_PROJECTS_PREFIX = 'ssi_user_projects_';

const AuthContext = createContext<AuthContextValue | null>(null);

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

function mapFirebaseAuthError(error: unknown, lang: 'ar' | 'en' = 'ar'): string {
  const code = (error as { code?: string })?.code || '';
  const isAr = lang === 'ar';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return isAr
        ? 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.'
        : 'Sign-in window was closed before completing authentication.';
    case 'auth/popup-blocked':
      return isAr
        ? 'قام المتصفح بحظر النافذة المنبثقة. يرجى السماح بالنوافذ المنبثقة لهذا الموقع والمحاولة مجدداً.'
        : 'The browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/operation-not-allowed':
      return isAr
        ? 'تسجيل الدخول بالبريد الإلكتروني غير مفعّل حالياً في إعدادات Firebase Console. يمكنك تفعيله من قسم Authentication أو استخدام حساب Google أو الدخول التجريبي السريع.'
        : 'Email/Password sign-in is not currently enabled in Firebase Console. Enable it under Authentication or use Google Sign-In / Quick Demo Mode.';
    case 'auth/invalid-email':
      return isAr ? 'صيغة البريد الإلكتروني غير صحيحة.' : 'Invalid email address format.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return isAr
        ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة.'
        : 'Incorrect email address or password.';
    case 'auth/email-already-in-use':
      return isAr
        ? 'هذا البريد الإلكتروني مسجل مسبقاً. يرجى تسجيل الدخول أو استعادة كلمة المرور.'
        : 'This email is already registered. Please sign in or reset your password.';
    case 'auth/weak-password':
      return isAr
        ? 'كلمة المرور ضعيفة جداً؛ يجب أن تتكون من 6 أحرف على الأقل.'
        : 'Password is too weak; it must be at least 6 characters long.';
    case 'auth/too-many-requests':
      return isAr
        ? 'تم إرسال محاولات كثيرة مؤقتاً. يرجى الانتظار قليلاً ثم إعادة المحاولة.'
        : 'Too many attempts temporarily. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return isAr
        ? 'تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت وحاول مجدداً.'
        : 'Network error. Please check your internet connection and try again.';
    case 'auth/unauthorized-domain': {
      const currentHost =
        typeof window !== 'undefined' && window.location?.hostname
          ? window.location.hostname
          : 'aldubyane-web.github.io';
      return isAr
        ? `لتمكين الدخول بحساب Google على النطاق (${currentHost})، أضف هذا النطاق مرة واحدة في Firebase Console لمشروع smart-site-inspector عبر: Authentication ثم Settings ثم Authorized domains ثم Add domain، أو استخدم الدخول بالبريد الإلكتروني / الدخول التجريبي.`
        : `To enable Google Sign-In on (${currentHost}), add this domain once in Firebase Console for smart-site-inspector under Authentication > Settings > Authorized domains > Add domain, or use Email Sign-In / Quick Demo Mode.`;
    }
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    case 'auth/configuration-not-found':
      return isAr
        ? 'مفتاح Firebase API (VITE_FIREBASE_API_KEY) غير صالح أو إعدادات Authentication غير مفعلة لمشروع smart-site-inspector.'
        : 'The Firebase API key (VITE_FIREBASE_API_KEY) is invalid or Authentication is not enabled for smart-site-inspector.';
    case 'auth/requires-recent-login':
      return isAr
        ? 'لأسباب أمنية، يرجى تسجيل الخروج وإعادة تسجيل الدخول حديثاً ثم إعادة محاولة حذف الحساب.'
        : 'For security reasons, please sign out and sign in again before deleting your account.';
    default:
      return isAr
        ? 'تعذر إتمام عملية المصادقة حالياً. تحقق من الاتصال وإعدادات مشروع Firebase وحاول مرة أخرى.'
        : 'Authentication could not be completed at this time. Please check your connection and Firebase settings and try again.';
  }
}

function getMissingConfigMessage(lang: 'ar' | 'en' = 'ar'): string {
  return lang === 'ar'
    ? 'لم يتم العثور على مفتاح VITE_FIREBASE_API_KEY لمشروع smart-site-inspector في متغيرات البيئة. يرجى إضافته في Settings > Secrets ثم إعادة تحميل التطبيق، أو استخدام الدخول التجريبي السريع.'
    : 'VITE_FIREBASE_API_KEY for project smart-site-inspector was not found in environment variables. Please add it in Settings > Secrets and reload, or use Quick Demo Mode.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudInspections, setCloudInspections] = useState<CloudInspectionSummary[]>([]);
  const [cloudProjects, setCloudProjects] = useState<CloudEngineerProject[]>([]);
  const [isSyncingData, setIsSyncingData] = useState<boolean>(false);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const loadRecordsForUser = useCallback(async (targetUser: AuthUser) => {
    setIsSyncingData(true);
    const localInsp = readJsonStorage<CloudInspectionSummary[]>(
      `${LOCAL_INSPECTIONS_PREFIX}${targetUser.uid}`,
      []
    );
    const localProj = readJsonStorage<CloudEngineerProject[]>(
      `${LOCAL_PROJECTS_PREFIX}${targetUser.uid}`,
      []
    );

    if (targetUser.isDemo || !targetUser.emailVerified || !isFirebaseConfigured) {
      setCloudInspections(localInsp);
      setCloudProjects(localProj);
      setIsSyncingData(false);
      return;
    }

    try {
      const [remoteInsp, remoteProj] = await Promise.all([
        fetchUserInspectionsFromCloud(targetUser.uid),
        fetchUserProjectsFromCloud(targetUser.uid),
      ]);

      const mergedInsp = [...remoteInsp];
      for (const item of localInsp) {
        if (!mergedInsp.some((r) => r.id === item.id)) {
          mergedInsp.push(item);
        }
      }
      mergedInsp.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

      const mergedProj = [...remoteProj];
      for (const item of localProj) {
        if (!mergedProj.some((r) => r.id === item.id)) {
          mergedProj.push(item);
        }
      }
      mergedProj.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));

      setCloudInspections(mergedInsp);
      setCloudProjects(mergedProj);
    } catch {
      setCloudInspections(localInsp);
      setCloudProjects(localProj);
    } finally {
      setIsSyncingData(false);
    }
  }, []);

  const hydrateFromFirebaseUser = useCallback(
    async (fbUser: FirebaseUser) => {
      const isGoogle = fbUser.providerData.some((p) => p.providerId === 'google.com');
      const provider: 'google' | 'password' = isGoogle ? 'google' : 'password';
      const localMeta = readJsonStorage<{
        fullName?: string;
        organizationName?: string;
        licenseNumber?: string;
      }>(`${PROFILE_META_PREFIX}${fbUser.uid}`, {});

      let fullName = fbUser.displayName || localMeta.fullName || fbUser.email?.split('@')[0] || 'مهندس موقع';
      let organizationName = localMeta.organizationName || '';
      let licenseNumber = localMeta.licenseNumber || '';

      if (fbUser.emailVerified && isFirebaseConfigured) {
        try {
          const existing = await fetchUserProfileFromCloud(fbUser.uid);
          if (existing) {
            fullName = existing.fullName || fullName;
            organizationName = existing.organizationName || organizationName;
            licenseNumber = existing.licenseNumber || licenseNumber;
          } else {
            await ensureUserProfileInCloud({
              uid: fbUser.uid,
              fullName,
              email: fbUser.email || '',
              organizationName,
              licenseNumber,
              provider,
              acceptedPrivacyPolicy: true,
            });
          }
        } catch {
          // Non-fatal: keep local profile state so sign-in succeeds cleanly
        }
      }

      const resolved: AuthUser = {
        uid: fbUser.uid,
        fullName,
        email: fbUser.email || '',
        organizationName,
        licenseNumber,
        provider,
        emailVerified: fbUser.emailVerified,
        isDemo: false,
      };

      writeJsonStorage(`${PROFILE_META_PREFIX}${fbUser.uid}`, {
        fullName: resolved.fullName,
        organizationName: resolved.organizationName,
        licenseNumber: resolved.licenseNumber,
      });

      setUser(resolved);
      await loadRecordsForUser(resolved);
    },
    [loadRecordsForUser]
  );

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      const savedDemo = readJsonStorage<AuthUser | null>(DEMO_SESSION_KEY, null);
      if (savedDemo) {
        setUser(savedDemo);
        void loadRecordsForUser(savedDemo);
      }
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        localStorage.removeItem(DEMO_SESSION_KEY);
        await hydrateFromFirebaseUser(fbUser);
      } else {
        const savedDemo = readJsonStorage<AuthUser | null>(DEMO_SESSION_KEY, null);
        if (savedDemo) {
          setUser(savedDemo);
          await loadRecordsForUser(savedDemo);
        } else {
          setUser(null);
          setCloudInspections([]);
          setCloudProjects([]);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, [hydrateFromFirebaseUser, loadRecordsForUser]);

  const signInWithGoogle = useCallback(
    async (lang: 'ar' | 'en' = 'ar'): Promise<boolean> => {
      setAuthError(null);
      if (!isFirebaseConfigured || !auth) {
        setAuthError(getMissingConfigMessage(lang));
        return false;
      }
      try {
        const cred = await signInWithPopup(auth, googleProvider);
        localStorage.removeItem(DEMO_SESSION_KEY);
        await hydrateFromFirebaseUser(cred.user);
        return true;
      } catch (error) {
        setAuthError(mapFirebaseAuthError(error, lang));
        return false;
      }
    },
    [hydrateFromFirebaseUser]
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string, lang: 'ar' | 'en' = 'ar'): Promise<boolean> => {
      setAuthError(null);
      if (!isFirebaseConfigured || !auth) {
        setAuthError(getMissingConfigMessage(lang));
        return false;
      }
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        localStorage.removeItem(DEMO_SESSION_KEY);
        await hydrateFromFirebaseUser(cred.user);
        return true;
      } catch (error) {
        setAuthError(mapFirebaseAuthError(error, lang));
        return false;
      }
    },
    [hydrateFromFirebaseUser]
  );

  const signUpWithEmail = useCallback(
    async ({
      fullName,
      organizationName = '',
      email,
      password,
      lang = 'ar',
    }: {
      fullName: string;
      organizationName?: string;
      email: string;
      password: string;
      lang?: 'ar' | 'en';
    }): Promise<{ ok: boolean; needsVerification?: boolean }> => {
      setAuthError(null);
      if (!isFirebaseConfigured || !auth) {
        setAuthError(getMissingConfigMessage(lang));
        return { ok: false };
      }
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const cleanName = fullName.trim() || email.split('@')[0];
        const cleanOrg = organizationName.trim();

        writeJsonStorage(`${PROFILE_META_PREFIX}${cred.user.uid}`, {
          fullName: cleanName,
          organizationName: cleanOrg,
          licenseNumber: '',
        });

        try {
          await firebaseUpdateProfile(cred.user, { displayName: cleanName });
        } catch {
          // ignore displayName update failure
        }

        try {
          await sendEmailVerification(cred.user);
        } catch {
          // ignore email verification throttling
        }

        localStorage.removeItem(DEMO_SESSION_KEY);
        await hydrateFromFirebaseUser(cred.user);
        return { ok: true, needsVerification: !cred.user.emailVerified };
      } catch (error) {
        setAuthError(mapFirebaseAuthError(error, lang));
        return { ok: false };
      }
    },
    [hydrateFromFirebaseUser]
  );

  const sendPasswordReset = useCallback(
    async (email: string, lang: 'ar' | 'en' = 'ar'): Promise<boolean> => {
      setAuthError(null);
      if (!isFirebaseConfigured || !auth) {
        setAuthError(getMissingConfigMessage(lang));
        return false;
      }
      if (!email.trim()) {
        setAuthError(
          lang === 'ar' ? 'يرجى إدخال البريد الإلكتروني أولاً.' : 'Please enter your email address first.'
        );
        return false;
      }
      try {
        await sendPasswordResetEmail(auth, email.trim());
        return true;
      } catch (error) {
        setAuthError(mapFirebaseAuthError(error, lang));
        return false;
      }
    },
    []
  );

  const resendVerificationEmail = useCallback(async (lang: 'ar' | 'en' = 'ar'): Promise<boolean> => {
    if (!auth?.currentUser) return false;
    try {
      await sendEmailVerification(auth.currentUser);
      return true;
    } catch (error) {
      setAuthError(mapFirebaseAuthError(error, lang));
      return false;
    }
  }, []);

  const enterDemoMode = useCallback(
    (lang: 'ar' | 'en' = 'ar') => {
      setAuthError(null);
      const demoUser: AuthUser = {
        uid: 'demo_engineer_local',
        fullName: lang === 'ar' ? 'مهندس موقع (الوضع التجريبي)' : 'Site Engineer (Demo Mode)',
        email: 'demo@alzubyani.com',
        organizationName: lang === 'ar' ? 'مكتب إشراف هندسي تجريبي' : 'Demo Engineering Office',
        licenseNumber: 'SCE-DEMO',
        provider: 'demo',
        emailVerified: true,
        isDemo: true,
      };
      writeJsonStorage(DEMO_SESSION_KEY, demoUser);
      setUser(demoUser);
      void loadRecordsForUser(demoUser);
    },
    [loadRecordsForUser]
  );

  const updateUserProfile = useCallback(
    async (updates: {
      fullName: string;
      organizationName: string;
      licenseNumber: string;
    }): Promise<boolean> => {
      if (!user) return false;
      const cleanName = updates.fullName.trim() || user.fullName;
      const cleanOrg = updates.organizationName.trim();
      const cleanLicense = updates.licenseNumber.trim();

      const updatedUser: AuthUser = {
        ...user,
        fullName: cleanName,
        organizationName: cleanOrg,
        licenseNumber: cleanLicense,
      };

      setUser(updatedUser);
      writeJsonStorage(`${PROFILE_META_PREFIX}${user.uid}`, {
        fullName: cleanName,
        organizationName: cleanOrg,
        licenseNumber: cleanLicense,
      });

      if (user.isDemo) {
        writeJsonStorage(DEMO_SESSION_KEY, updatedUser);
        return true;
      }

      try {
        if (auth?.currentUser && auth.currentUser.displayName !== cleanName) {
          await firebaseUpdateProfile(auth.currentUser, { displayName: cleanName });
        }
        if (user.emailVerified && isFirebaseConfigured) {
          await updateUserProfileInCloud(user.uid, {
            fullName: cleanName,
            organizationName: cleanOrg,
            licenseNumber: cleanLicense,
          });
        }
        return true;
      } catch {
        return true;
      }
    },
    [user]
  );

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    localStorage.removeItem(DEMO_SESSION_KEY);
    if (auth?.currentUser) {
      try {
        await signOut(auth);
      } catch {
        // ignore signOut errors
      }
    }
    setUser(null);
    setCloudInspections([]);
    setCloudProjects([]);
  }, []);

  const deleteAccountAndData = useCallback(
    async (lang: 'ar' | 'en' = 'ar'): Promise<{ ok: boolean; message?: string }> => {
      if (!user) return { ok: false };
      const uid = user.uid;

      localStorage.removeItem(`${PROFILE_META_PREFIX}${uid}`);
      localStorage.removeItem(`${LOCAL_INSPECTIONS_PREFIX}${uid}`);
      localStorage.removeItem(`${LOCAL_PROJECTS_PREFIX}${uid}`);
      localStorage.removeItem(DEMO_SESSION_KEY);

      if (user.isDemo) {
        setUser(null);
        setCloudInspections([]);
        setCloudProjects([]);
        return { ok: true };
      }

      try {
        if (user.emailVerified && isFirebaseConfigured) {
          await deleteAllUserCloudData(uid);
        }
        if (auth?.currentUser) {
          await deleteUser(auth.currentUser);
        }
        setUser(null);
        setCloudInspections([]);
        setCloudProjects([]);
        return { ok: true };
      } catch (error) {
        return { ok: false, message: mapFirebaseAuthError(error, lang) };
      }
    },
    [user]
  );

  const refreshUserRecords = useCallback(async () => {
    if (!user) return;
    await loadRecordsForUser(user);
  }, [user, loadRecordsForUser]);

  const syncInspectionSummary = useCallback(
    async (result: InspectionResult, blueprintName?: string) => {
      if (!user) return;
      const summaryRecord: CloudInspectionSummary = {
        id: `insp_${Date.now()}`,
        ownerId: user.uid,
        title: result.summary?.title || 'تقرير فحص موقع هندسي',
        projectName: result.projectInfo?.projectName || '',
        location: result.projectInfo?.location || '',
        elementCategory: result.summary?.elementCategory || '',
        complianceScore: Number(result.summary?.complianceScore ?? 0),
        overallStatus: result.summary?.overallStatus || '',
        criticalDefectsCount: Number(result.summary?.criticalDefectsCount ?? 0),
        mediumDefectsCount: Number(result.summary?.mediumDefectsCount ?? 0),
        minorDefectsCount: Number(result.summary?.minorDefectsCount ?? 0),
        findingsCount: (result.findings || []).length,
        executiveSummary: result.summary?.executiveSummary || '',
        findingsSummary: (result.findings || [])
          .slice(0, 50)
          .map((f) => `${f.id}: ${f.title} (${f.severity})`),
        blueprintName: blueprintName || result.blueprintComparison?.blueprintTitle || '',
        createdAtMs: Date.now(),
      };

      const existingLocal = readJsonStorage<CloudInspectionSummary[]>(
        `${LOCAL_INSPECTIONS_PREFIX}${user.uid}`,
        []
      );
      const updatedLocal = [summaryRecord, ...existingLocal].slice(0, 50);
      writeJsonStorage(`${LOCAL_INSPECTIONS_PREFIX}${user.uid}`, updatedLocal);
      setCloudInspections((prev) => [summaryRecord, ...prev].slice(0, 50));

      if (!user.isDemo && user.emailVerified && isFirebaseConfigured) {
        try {
          await saveInspectionSummaryToCloud(user.uid, result, blueprintName);
        } catch {
          // Local copy already persisted
        }
      }
    },
    [user]
  );

  const syncProjectRecord = useCallback(
    async (project: {
      id?: string;
      projectName: string;
      companyOrEntity?: string;
      location?: string;
      contractor?: string;
      consultant?: string;
      permitNumber?: string;
    }) => {
      if (!user) return;
      const record: CloudEngineerProject = {
        id: project.id || `proj_${Date.now()}`,
        ownerId: user.uid,
        projectName: project.projectName.trim() || 'مشروع هندسي',
        companyOrEntity: project.companyOrEntity?.trim() || '',
        location: project.location?.trim() || '',
        contractor: project.contractor?.trim() || '',
        consultant: project.consultant?.trim() || '',
        permitNumber: project.permitNumber?.trim() || '',
        createdAtMs: Date.now(),
      };

      const existingLocal = readJsonStorage<CloudEngineerProject[]>(
        `${LOCAL_PROJECTS_PREFIX}${user.uid}`,
        []
      );
      const updatedLocal = [record, ...existingLocal.filter((p) => p.id !== record.id)].slice(0, 50);
      writeJsonStorage(`${LOCAL_PROJECTS_PREFIX}${user.uid}`, updatedLocal);
      setCloudProjects((prev) => [record, ...prev.filter((p) => p.id !== record.id)].slice(0, 50));

      if (!user.isDemo && user.emailVerified && isFirebaseConfigured) {
        try {
          await saveProjectToCloud(user.uid, record);
        } catch {
          // Local copy already persisted
        }
      }
    },
    [user]
  );

  const syncBlueprintRecord = useCallback(
    async (bp: LibraryBlueprintItem) => {
      if (!user || user.isDemo || !user.emailVerified || !isFirebaseConfigured) return;
      try {
        await saveBlueprintMetadataToCloud(user.uid, bp);
      } catch {
        // Non-fatal
      }
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authError,
        clearAuthError,
        cloudInspections,
        cloudProjects,
        isSyncingData,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        enterDemoMode,
        updateUserProfile,
        signOutUser,
        deleteAccountAndData,
        refreshUserRecords,
        syncInspectionSummary,
        syncProjectRecord,
        syncBlueprintRecord,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
