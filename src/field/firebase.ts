import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import type { Fix, Job, SitePhoto } from "@/field/model";
import type { Packet } from "@/field/store";

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let testedOnce = false;
export async function testConnection(): Promise<void> {
  if (testedOnce) return;
  testedOnce = true;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

function sanitizeId(raw: string, fallback: string, maxLen = 64): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "-").slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeCode(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9-]/g, "-").slice(0, 24);
  return cleaned.length >= 2 ? cleaned : "FW-SITE";
}

function sanitizeHex64(raw: string): string {
  const lower = raw.toLowerCase().replace(/[^a-f0-9]/g, "");
  return lower.padEnd(64, "0").slice(0, 64);
}

function clampStr(raw: string, fallback: string, maxLen: number): string {
  const trimmed = raw.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : fallback;
}

export async function signInWithGoogleAccount(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  await ensureUserProfile(cred.user);
  return cred.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function ensureUserProfile(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const uid = sanitizeId(user.uid, "inspector", 128);
  const path = `users/${uid}`;
  const ref = doc(db, "users", uid);
  const displayName = clampStr(user.displayName || user.email || "Field Inspector", "Field Inspector", 120);
  const email = clampStr(user.email || "inspector@fieldwright.local", "inspector@fieldwright.local", 180);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName,
        email,
        role: "inspector",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.displayName !== displayName) {
      await updateDoc(ref, {
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncParcelToFirestore(user: User, job: Job): Promise<void> {
  if (!user.emailVerified) return;
  const uid = sanitizeId(user.uid, "inspector", 128);
  const parcelId = sanitizeId(job.id, "parcel", 64);
  const path = `users/${uid}/parcels/${parcelId}`;
  const ref = doc(db, "users", uid, "parcels", parcelId);

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: parcelId,
        ownerId: uid,
        code: sanitizeCode(job.code),
        address: clampStr(job.address, parcelId, 180),
        roofClass: clampStr(job.roofClass, "Roof system", 80),
        pitchLabel: clampStr(job.pitchLabel, "6:12", 24),
        lat: Math.max(-90, Math.min(90, Number(job.lat) || 0)),
        lon: Math.max(-180, Math.min(180, Number(job.lon) || 0)),
        storyFt: Math.max(4, Math.min(120, Number(job.storyFt) || 10)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        address: clampStr(job.address, parcelId, 180),
        pitchLabel: clampStr(job.pitchLabel, "6:12", 24),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncPacketToFirestore(
  user: User,
  packet: Packet,
  photos: SitePhoto[],
  job: Job,
  fix: Fix,
): Promise<void> {
  if (!user.emailVerified) return;
  const uid = sanitizeId(user.uid, "inspector", 128);
  const packetId = sanitizeId(packet.id, "pkt", 64);
  const packetPath = `users/${uid}/packets/${packetId}`;
  const packetRef = doc(db, "users", uid, "packets", packetId);

  try {
    const snap = await getDoc(packetRef);
    if (!snap.exists()) {
      await setDoc(packetRef, {
        id: packetId,
        ownerId: uid,
        jobId: sanitizeId(packet.jobId, "job", 64),
        code: sanitizeCode(packet.code),
        address: clampStr(packet.address, packetId, 180),
        sealedAt: clampStr(packet.sealedAt, new Date().toISOString(), 40),
        merkle: sanitizeHex64(packet.merkle),
        tier: clampStr(packet.tier, "Verified by AUCTUM", 64),
        squares: Math.max(0, Math.min(5000, Number(packet.squares.toFixed(2)) || 0)),
        areaSqFt: Math.max(0, Math.min(500000, Math.round(packet.areaSqFt) || 0)),
        pitch: clampStr(packet.pitch, "6:12", 24),
        material: clampStr(packet.material, "Roof material", 80),
        label: clampStr(packet.label, "Verified label", 120),
        atlasFiled: Boolean(packet.atlasFiled),
        recordCount: Math.max(1, Math.min(200, packet.records.length)),
        photoCount: Math.max(0, Math.min(100, photos.length)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (snap.data()?.atlasFiled === false) {
      if (packet.atlasFiled) {
        await updateDoc(packetRef, {
          atlasFiled: true,
          updatedAt: serverTimestamp(),
        });
      } else if (photos.length > Number(snap.data()?.photoCount ?? 0)) {
        await updateDoc(packetRef, {
          photoCount: Math.max(0, Math.min(100, photos.length)),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, packetPath);
  }

  for (const photo of photos) {
    const photoId = sanitizeId(photo.id, `ph-${photo.seq}`, 64);
    const photoPath = `users/${uid}/packets/${packetId}/photos/${photoId}`;
    const photoRef = doc(db, "users", uid, "packets", packetId, "photos", photoId);
    try {
      const existing = await getDoc(photoRef);
      if (!existing.exists()) {
        const lat = photo.lat ?? (fix.mode === "gnss" ? fix.lat : null) ?? job.lat;
        const lon = photo.lon ?? (fix.mode === "gnss" ? fix.lon : null) ?? job.lon;
        await setDoc(photoRef, {
          id: photoId,
          ownerId: uid,
          packetId,
          sha256: sanitizeHex64(photo.sha256),
          capturedAt: clampStr(photo.at, new Date().toISOString(), 40),
          source: photo.source,
          filename: clampStr(photo.filename, `photo-${photo.seq}.jpg`, 140),
          caption: (photo.caption || "").trim().slice(0, 240),
          lat: Math.max(-90, Math.min(90, Number(lat) || 0)),
          lon: Math.max(-180, Math.min(180, Number(lon) || 0)),
          pitchDeg: Math.max(-90, Math.min(90, Number(photo.pitchDeg ?? 0))),
          bearingDeg: Math.max(0, Math.min(360, Number(photo.bearingDeg ?? 0))),
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, photoPath);
    }
  }
}

export type CloudPacketSummary = {
  id: string;
  code: string;
  address: string;
  merkle: string;
  squares: number;
  atlasFiled: boolean;
  photoCount: number;
  sealedAt: string;
};

export async function loadCloudLedgerSummary(user: User): Promise<{
  packetCount: number;
  parcelCount: number;
  packets: CloudPacketSummary[];
}> {
  if (!user.emailVerified) {
    return { packetCount: 0, parcelCount: 0, packets: [] };
  }
  const uid = sanitizeId(user.uid, "inspector", 128);
  const packetsPath = `users/${uid}/packets`;
  const parcelsPath = `users/${uid}/parcels`;

  let packets: CloudPacketSummary[] = [];
  let parcelCount = 0;

  try {
    const pq = query(
      collection(db, "users", uid, "packets"),
      where("ownerId", "==", uid),
      limit(50),
    );
    const pSnap = await getDocs(pq);
    packets = pSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        code: String(data.code ?? ""),
        address: String(data.address ?? ""),
        merkle: String(data.merkle ?? ""),
        squares: Number(data.squares ?? 0),
        atlasFiled: Boolean(data.atlasFiled),
        photoCount: Number(data.photoCount ?? 0),
        sealedAt: String(data.sealedAt ?? ""),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, packetsPath);
  }

  try {
    const cq = query(
      collection(db, "users", uid, "parcels"),
      where("ownerId", "==", uid),
      limit(50),
    );
    const cSnap = await getDocs(cq);
    parcelCount = cSnap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, parcelsPath);
  }

  return {
    packetCount: packets.length,
    parcelCount,
    packets,
  };
}
