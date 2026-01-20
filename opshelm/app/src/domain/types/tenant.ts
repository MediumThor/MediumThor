export type Role = 'Owner' | 'Lead' | 'Contributor';

export type UserIdentity = {
  uid: string; // Firebase UID
  email?: string;
  displayName?: string;
  photoURL?: string;
  phone?: string;
  createdAt: string; // ISO
  lastSeenAt: string; // ISO
};

export type Shop = {
  id: string; // shopId
  name: string;
  createdAt: string; // ISO
  createdByUid: string;
};

export type Membership = {
  shopId: string;
  uid: string;
  role: Role;
  createdAt: string; // ISO
  userEmail?: string;
  userDisplayName?: string;
};

export type Invite = {
  id: string; // inviteId (code)
  shopId: string;
  role: Role;
  usesRemaining: number;
  expiresAt: string; // ISO
  revoked: boolean;
  createdAt: string; // ISO
  createdByUid: string;
};

