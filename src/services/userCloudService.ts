import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { InspectionResult, LibraryBlueprintItem } from '../types';

export interface CloudUserProfile {
  uid: string;
  fullName: string;
  email: string;
  organizationName?: string;
  licenseNumber?: string;
  provider: 'google' | 'password';
  acceptedPrivacyPolicy: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CloudEngineerProject {
  id: string;
  ownerId: string;
  projectName: string;
  companyOrEntity?: string;
  location?: string;
  contractor?: string;
  consultant?: string;
  permitNumber?: string;
  createdAtMs?: number;
}

export interface CloudInspectionSummary {
  id: string;
  ownerId: string;
  projectId?: string;
  title: string;
  projectName?: string;
  location?: string;
  elementCategory?: string;
  complianceScore: number;
  overallStatus: string;
  criticalDefectsCount: number;
  mediumDefectsCount: number;
  minorDefectsCount: number;
  findingsCount: number;
  executiveSummary?: string;
  findingsSummary?: string[];
  blueprintName?: string;
  createdAtMs?: number;
}

export interface CloudBlueprintMetadata {
  id: string;
  ownerId: string;
  name: string;
  blueprintType: string;
  sheetCode?: string;
  projectName?: string;
  notes?: string;
  createdAtMs?: number;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `doc_${Date.now()}`;
}

function clampStr(val: string | undefined | null, maxLen: number): string {
  if (!val || typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isVerifiedFirebaseSession(uid: string): boolean {
  if (!auth || !db) return false;
  const current = auth.currentUser;
  return Boolean(current && current.uid === uid && current.emailVerified);
}

function timestampToMs(ts: unknown): number {
  if (ts && typeof ts === 'object' && 'toMillis' in ts && typeof (ts as Timestamp).toMillis === 'function') {
    return (ts as Timestamp).toMillis();
  }
  return Date.now();
}

export async function fetchUserProfileFromCloud(uid: string): Promise<CloudUserProfile | null> {
  if (!isVerifiedFirebaseSession(uid) || !db) return null;
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid));
    if (!snap.exists()) return null;
    return snap.data() as CloudUserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureUserProfileInCloud(profile: {
  uid: string;
  fullName: string;
  email: string;
  organizationName?: string;
  licenseNumber?: string;
  provider: 'google' | 'password';
  acceptedPrivacyPolicy: boolean;
}): Promise<void> {
  if (!isVerifiedFirebaseSession(profile.uid) || !db) return;
  const safeUid = sanitizeId(profile.uid);
  const ref = doc(db, 'users', safeUid);
  const path = `users/${safeUid}`;
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        uid: safeUid,
        fullName: clampStr(profile.fullName, 120) || 'مهندس موقع',
        email: clampStr(profile.email, 200) || 'user@alzubyani.com',
        organizationName: clampStr(profile.organizationName, 160),
        licenseNumber: clampStr(profile.licenseNumber, 60),
        provider: profile.provider,
        acceptedPrivacyPolicy: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const updates: Record<string, unknown> = {
        updatedAt: serverTimestamp(),
      };
      if (profile.fullName.trim()) updates.fullName = clampStr(profile.fullName, 120);
      if (profile.organizationName !== undefined) {
        updates.organizationName = clampStr(profile.organizationName, 160);
      }
      if (profile.licenseNumber !== undefined) {
        updates.licenseNumber = clampStr(profile.licenseNumber, 60);
      }
      await updateDoc(ref, updates);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileInCloud(
  uid: string,
  updates: { fullName: string; organizationName: string; licenseNumber: string }
): Promise<void> {
  if (!isVerifiedFirebaseSession(uid) || !db) return;
  const safeUid = sanitizeId(uid);
  const ref = doc(db, 'users', safeUid);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(ref, {
      fullName: clampStr(updates.fullName, 120) || 'مهندس موقع',
      organizationName: clampStr(updates.organizationName, 160),
      licenseNumber: clampStr(updates.licenseNumber, 60),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveInspectionSummaryToCloud(
  uid: string,
  result: InspectionResult,
  blueprintName?: string
): Promise<void> {
  if (!isVerifiedFirebaseSession(uid) || !db) return;
  const safeUid = sanitizeId(uid);
  const docId = sanitizeId(`insp_${Date.now()}`);
  const path = `users/${safeUid}/inspections/${docId}`;

  const findingsSummary = (result.findings || [])
    .slice(0, 50)
    .map((f) => clampStr(`${f.id}: ${f.title} (${f.severity})`, 300));

  try {
    await setDoc(doc(db, 'users', safeUid, 'inspections', docId), {
      ownerId: safeUid,
      projectId: '',
      title: clampStr(result.summary?.title || 'تقرير فحص موقع هندسي', 200),
      projectName: clampStr(result.projectInfo?.projectName || '', 180),
      location: clampStr(result.projectInfo?.location || '', 180),
      elementCategory: clampStr(result.summary?.elementCategory || '', 120),
      complianceScore: Math.max(0, Math.min(100, Number(result.summary?.complianceScore ?? 0))),
      overallStatus: clampStr(result.summary?.overallStatus || 'مكتمل', 120),
      criticalDefectsCount: Math.max(0, Math.min(500, Number(result.summary?.criticalDefectsCount ?? 0))),
      mediumDefectsCount: Math.max(0, Math.min(500, Number(result.summary?.mediumDefectsCount ?? 0))),
      minorDefectsCount: Math.max(0, Math.min(500, Number(result.summary?.minorDefectsCount ?? 0))),
      findingsCount: Math.max(0, Math.min(500, Number((result.findings || []).length))),
      executiveSummary: clampStr(result.summary?.executiveSummary || '', 2000),
      findingsSummary,
      blueprintName: clampStr(blueprintName || result.blueprintComparison?.blueprintTitle || '', 200),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserInspectionsFromCloud(uid: string): Promise<CloudInspectionSummary[]> {
  if (!isVerifiedFirebaseSession(uid) || !db) return [];
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/inspections`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'inspections'),
      where('ownerId', '==', safeUid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || safeUid),
          projectId: String(data.projectId || ''),
          title: String(data.title || ''),
          projectName: String(data.projectName || ''),
          location: String(data.location || ''),
          elementCategory: String(data.elementCategory || ''),
          complianceScore: Number(data.complianceScore ?? 0),
          overallStatus: String(data.overallStatus || ''),
          criticalDefectsCount: Number(data.criticalDefectsCount ?? 0),
          mediumDefectsCount: Number(data.mediumDefectsCount ?? 0),
          minorDefectsCount: Number(data.minorDefectsCount ?? 0),
          findingsCount: Number(data.findingsCount ?? 0),
          executiveSummary: String(data.executiveSummary || ''),
          findingsSummary: Array.isArray(data.findingsSummary) ? data.findingsSummary : [],
          blueprintName: String(data.blueprintName || ''),
          createdAtMs: timestampToMs(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProjectToCloud(
  uid: string,
  project: {
    id?: string;
    projectName: string;
    companyOrEntity?: string;
    location?: string;
    contractor?: string;
    consultant?: string;
    permitNumber?: string;
  }
): Promise<void> {
  if (!isVerifiedFirebaseSession(uid) || !db) return;
  const safeUid = sanitizeId(uid);
  const docId = sanitizeId(project.id || `proj_${Date.now()}`);
  const path = `users/${safeUid}/projects/${docId}`;
  try {
    await setDoc(doc(db, 'users', safeUid, 'projects', docId), {
      ownerId: safeUid,
      projectName: clampStr(project.projectName, 180) || 'مشروع هندسي',
      companyOrEntity: clampStr(project.companyOrEntity, 180),
      location: clampStr(project.location, 180),
      contractor: clampStr(project.contractor, 180),
      consultant: clampStr(project.consultant, 180),
      permitNumber: clampStr(project.permitNumber, 80),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserProjectsFromCloud(uid: string): Promise<CloudEngineerProject[]> {
  if (!isVerifiedFirebaseSession(uid) || !db) return [];
  const safeUid = sanitizeId(uid);
  const path = `users/${safeUid}/projects`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'projects'),
      where('ownerId', '==', safeUid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId || safeUid),
          projectName: String(data.projectName || ''),
          companyOrEntity: String(data.companyOrEntity || ''),
          location: String(data.location || ''),
          contractor: String(data.contractor || ''),
          consultant: String(data.consultant || ''),
          permitNumber: String(data.permitNumber || ''),
          createdAtMs: timestampToMs(data.createdAt),
        };
      })
      .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveBlueprintMetadataToCloud(
  uid: string,
  bp: LibraryBlueprintItem
): Promise<void> {
  if (!isVerifiedFirebaseSession(uid) || !db) return;
  const safeUid = sanitizeId(uid);
  const docId = sanitizeId(bp.id || `bp_${Date.now()}`);
  const path = `users/${safeUid}/blueprints/${docId}`;
  try {
    await setDoc(doc(db, 'users', safeUid, 'blueprints', docId), {
      ownerId: safeUid,
      name: clampStr(bp.name, 200) || 'مخطط هندسي',
      blueprintType: clampStr(bp.blueprintType || 'other', 60),
      sheetCode: clampStr(bp.sheetCode, 80),
      projectName: clampStr(bp.projectName, 180),
      notes: clampStr(bp.notes, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAllUserCloudData(uid: string): Promise<void> {
  if (!isVerifiedFirebaseSession(uid) || !db) return;
  const safeUid = sanitizeId(uid);
  const subcollections = ['inspections', 'projects', 'blueprints'] as const;

  for (const sub of subcollections) {
    const path = `users/${safeUid}/${sub}`;
    try {
      const q = query(collection(db, 'users', safeUid, sub), where('ownerId', '==', safeUid), limit(50));
      const snap = await getDocs(q);
      for (const d of snap.docs) {
        await deleteDoc(doc(db, 'users', safeUid, sub, d.id));
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  const profilePath = `users/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, profilePath);
  }
}
