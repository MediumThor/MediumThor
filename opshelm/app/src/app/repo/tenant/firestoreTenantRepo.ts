import type { DocumentData } from 'firebase/firestore';
import {
  Timestamp,
  collection,
  collectionGroup,
  doc,
  deleteDoc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  addDoc,
} from 'firebase/firestore';

import { db } from '../../firebase/firebase';
import type { Invite, Membership, Role, Shop, UserIdentity } from '../../../domain/types';

function isoNow(): string {
  return new Date().toISOString();
}

function asString(v: unknown): string | undefined {
  return typeof v === 'string' ? v : undefined;
}

function asNumber(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

function toIso(v: unknown): string | undefined {
  if (typeof v === 'string') return v;
  if (v instanceof Timestamp) return v.toDate().toISOString();
  return undefined;
}

function requireDb() {
  if (!db) throw new Error('Firebase is not configured. Add env vars to .env.local (see env.example).');
  return db;
}

function shopNameKey(input: string): string {
  // Normalize so shop IDs are unique per human name (case/spacing/punctuation-insensitive).
  // This enforces "no two shops named the same thing" by construction.
  const s = input
    .trim()
    .toLowerCase()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-') // spaces/punct -> -
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  if (!s) throw new Error('Shop name is required.');
  // Keep doc IDs reasonably short.
  return s.slice(0, 48);
}

export async function upsertUserIdentity(input: { uid: string; email?: string | null; displayName?: string | null; photoURL?: string | null }) {
  const dbi = requireDb();
  const ref = doc(dbi, 'userIdentities', input.uid);
  const existing = await getDoc(ref);
  const createdAt = existing.exists() ? (existing.data().createdAt as string | undefined) : isoNow();

  await setDoc(
    ref,
    {
      uid: input.uid,
      email: input.email ?? null,
      displayName: input.displayName ?? null,
      photoURL: input.photoURL ?? null,
      createdAt,
      lastSeenAt: isoNow(),
      // also keep a server timestamp for debugging; not used by app logic
      _lastSeenAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function updateUserProfile(input: { uid: string; displayName?: string | null; phone?: string | null }) {
  const dbi = requireDb();
  const ref = doc(dbi, 'userIdentities', input.uid);
  await setDoc(
    ref,
    {
      uid: input.uid,
      displayName: input.displayName ?? null,
      phone: input.phone ?? null,
      lastSeenAt: isoNow(),
      _lastSeenAt: serverTimestamp(),
    },
    { merge: true },
  );
}

export async function getUserIdentity(uid: string): Promise<UserIdentity | null> {
  const dbi = requireDb();
  const snap = await getDoc(doc(dbi, 'userIdentities', uid));
  if (!snap.exists()) return null;
  const d = snap.data() as DocumentData;
  return {
    uid,
    email: asString(d.email),
    displayName: asString(d.displayName),
    photoURL: asString(d.photoURL),
    phone: asString(d.phone),
    createdAt: asString(d.createdAt) ?? isoNow(),
    lastSeenAt: asString(d.lastSeenAt) ?? isoNow(),
  };
}

export async function createShopWithOwner(input: {
  name: string;
  owner: { uid: string; email?: string | null; displayName?: string | null };
}): Promise<{ shop: Shop; membership: Membership }> {
  const dbi = requireDb();
  const name = input.name.trim();
  const shopId = shopNameKey(name);

  return await runTransaction(dbi, async (tx) => {
    const nowIso = isoNow();
    const nowTs = Timestamp.now();
    const shopRef = doc(dbi, 'shops', shopId);
    const existing = await tx.get(shopRef);
    if (existing.exists()) {
      throw new Error('A shop with that name already exists. Choose a different name.');
    }

    // Enforce single-shop for pilot: once set, a user cannot switch shops.
    const userRef = doc(dbi, 'userIdentities', input.owner.uid);
    const userSnap = await tx.get(userRef);
    const existingPrimary = userSnap.exists() ? (userSnap.data() as DocumentData).primaryShopId : null;
    if (existingPrimary && existingPrimary !== shopId) {
      throw new Error('This user already belongs to a shop.');
    }

    tx.set(
      shopRef,
      {
        name,
        nameKey: shopId,
        createdAt: nowTs,
        createdAtIso: nowIso,
        createdByUid: input.owner.uid,
      },
      { merge: false },
    );

    const membership: Membership = {
      shopId,
      uid: input.owner.uid,
      role: 'Owner',
      createdAt: nowIso,
      userEmail: input.owner.email ?? undefined,
      userDisplayName: input.owner.displayName ?? undefined,
    };

    const memberRef = doc(dbi, 'shops', shopId, 'members', input.owner.uid);
    tx.set(
      memberRef,
      {
        ...membership,
        uid: input.owner.uid,
        shopId,
        createdAt: nowTs,
        createdAtIso: nowIso,
      },
      { merge: true },
    );

    // Pin user to this shop for pilot constraint.
    tx.set(userRef, { uid: input.owner.uid, primaryShopId: shopId }, { merge: true });

    const shop: Shop = { id: shopId, name, createdAt: nowIso, createdByUid: input.owner.uid };
    return { shop, membership };
  });
}

export async function getShop(shopId: string): Promise<Shop | null> {
  const dbi = requireDb();
  const snap = await getDoc(doc(dbi, 'shops', shopId));
  if (!snap.exists()) return null;
  const d = snap.data() as DocumentData;
  const name = asString(d.name) ?? '(Unnamed shop)';
  const createdAt = toIso(d.createdAt) ?? isoNow();
  const createdByUid = asString(d.createdByUid) ?? '';
  return { id: snap.id, name, createdAt, createdByUid };
}

export async function listMembershipsForUser(uid: string): Promise<Membership[]> {
  const dbi = requireDb();
  // Membership docs live at shops/{shopId}/members/{uid}.
  // We query by uid field via collectionGroup.
  const q = query(collectionGroup(dbi, 'members'), where('uid', '==', uid));
  const snap = await getDocs(q);

  const memberships: Membership[] = [];
  for (const docSnap of snap.docs) {
    const d = docSnap.data() as DocumentData;
    const shopId = asString(d.shopId) ?? undefined;
    const role = asString(d.role) as Role | undefined;
    const createdAt = toIso(d.createdAt) ?? undefined;
    if (!shopId || !role || !createdAt) continue;
    memberships.push({
      shopId,
      uid,
      role,
      createdAt,
      userEmail: asString(d.userEmail),
      userDisplayName: asString(d.userDisplayName),
    });
  }

  memberships.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return memberships;
}

export async function listMembers(shopId: string): Promise<Membership[]> {
  const dbi = requireDb();
  const snap = await getDocs(collection(dbi, 'shops', shopId, 'members'));
  const members: Membership[] = [];
  for (const docSnap of snap.docs) {
    const d = docSnap.data() as DocumentData;
    const uid = asString(d.uid) ?? docSnap.id;
    const role = asString(d.role) as Role | undefined;
    const createdAt = toIso(d.createdAt) ?? isoNow();
    members.push({
      shopId,
      uid,
      role: role ?? 'Contributor',
      createdAt,
      userEmail: asString(d.userEmail),
      userDisplayName: asString(d.userDisplayName),
    });
  }
  members.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
  return members;
}

export async function createInvite(input: {
  shopId: string;
  role: Role;
  createdByUid: string;
  usesRemaining?: number;
  expiresInDays?: number;
}): Promise<Invite> {
  const dbi = requireDb();
  const nowIso = isoNow();
  const nowTs = Timestamp.now();
  const usesRemaining = Math.max(1, input.usesRemaining ?? 1);
  const expiresInDays = input.expiresInDays ?? 7;
  const expiresAtDate = new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000);
  const expiresAtTs = Timestamp.fromDate(expiresAtDate);

  const docRef = await addDoc(collection(dbi, 'invites'), {
    shopId: input.shopId,
    role: input.role,
    usesRemaining,
    expiresAt: expiresAtTs,
    revoked: false,
    createdAt: nowTs,
    createdByUid: input.createdByUid,
  });

  return {
    id: docRef.id,
    shopId: input.shopId,
    role: input.role,
    usesRemaining,
    expiresAt: expiresAtDate.toISOString(),
    revoked: false,
    createdAt: nowIso,
    createdByUid: input.createdByUid,
  };
}

export async function redeemInviteTransaction(input: { inviteId: string; uid: string; userEmail?: string | null; userDisplayName?: string | null }) {
  const dbi = requireDb();
  const nowIso = isoNow();
  const nowTs = Timestamp.now();

  return await runTransaction(dbi, async (tx) => {
    const inviteRef = doc(dbi, 'invites', input.inviteId);
    const inviteSnap = await tx.get(inviteRef);
    if (!inviteSnap.exists()) throw new Error('Invite not found.');

    const invite = inviteSnap.data() as DocumentData;
    const shopId = asString(invite.shopId);
    const role = asString(invite.role) as Role | undefined;
    const revoked = Boolean(invite.revoked);
    const usesRemaining = asNumber(invite.usesRemaining) ?? 0;
    const expiresAtIso = toIso(invite.expiresAt) ?? asString(invite.expiresAt);
    const expiresAt = expiresAtIso ? Date.parse(expiresAtIso) : NaN;

    if (!shopId) throw new Error('Invite is missing shopId.');
    if (!role) throw new Error('Invite is missing role.');
    if (revoked) throw new Error('Invite is revoked.');
    if (usesRemaining <= 0) throw new Error('Invite has no uses remaining.');
    if (Number.isFinite(expiresAt) && expiresAt < Date.now()) throw new Error('Invite is expired.');

    const memberRef = doc(dbi, 'shops', shopId, 'members', input.uid);
    const memberSnap = await tx.get(memberRef);

    let membershipCreated = false;
    if (!memberSnap.exists()) {
      tx.set(
        memberRef,
        {
          shopId,
          uid: input.uid,
          role,
          createdAt: nowTs,
          createdAtIso: nowIso,
          joinedViaInviteId: input.inviteId,
          userEmail: input.userEmail ?? null,
          userDisplayName: input.userDisplayName ?? null,
        },
        { merge: true },
      );
      membershipCreated = true;
    }

    tx.update(inviteRef, { usesRemaining: usesRemaining - 1 });

    // Pin user to this shop for pilot constraint.
    const userRef = doc(dbi, 'userIdentities', input.uid);
    const userSnap = await tx.get(userRef);
    const existingPrimary = userSnap.exists() ? (userSnap.data() as DocumentData).primaryShopId : null;
    if (existingPrimary && existingPrimary !== shopId) {
      throw new Error('This user already belongs to a different shop.');
    }
    tx.set(userRef, { uid: input.uid, primaryShopId: shopId }, { merge: true });

    return { shopId, role, membershipCreated };
  });
}

export async function removeMember(input: { shopId: string; uid: string }) {
  const dbi = requireDb();
  await deleteDoc(doc(dbi, 'shops', input.shopId, 'members', input.uid));
}

