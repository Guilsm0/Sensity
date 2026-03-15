import { collection, doc, getDocs, setDoc, deleteDoc, onSnapshot, query } from 'firebase/firestore';
import { db, auth } from '../firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface Weapon {
  id: string;
  name: string;
  category: string;
  damage: number;
  fireRate: number;
  range: number;
  recoilVertical: number;
  recoilHorizontal: number;
}

export interface Attachment {
  id: string;
  name: string;
  type: string;
  recoilReduction: number;
  rangeIncrease: number;
}

export const subscribeToWeapons = (callback: (weapons: Weapon[]) => void) => {
  const q = query(collection(db, 'weapons'));
  return onSnapshot(q, (snapshot) => {
    const weapons: Weapon[] = [];
    snapshot.forEach((doc) => {
      weapons.push({ id: doc.id, ...doc.data() } as Weapon);
    });
    callback(weapons);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'weapons');
  });
};

export const subscribeToAttachments = (callback: (attachments: Attachment[]) => void) => {
  const q = query(collection(db, 'attachments'));
  return onSnapshot(q, (snapshot) => {
    const attachments: Attachment[] = [];
    snapshot.forEach((doc) => {
      attachments.push({ id: doc.id, ...doc.data() } as Attachment);
    });
    callback(attachments);
  }, (error) => {
    handleFirestoreError(error, OperationType.LIST, 'attachments');
  });
};

export const saveWeapon = async (weapon: Omit<Weapon, 'id'>, id?: string) => {
  const docRef = id ? doc(db, 'weapons', id) : doc(collection(db, 'weapons'));
  try {
    await setDoc(docRef, weapon);
  } catch (error) {
    handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, `weapons/${id || 'new'}`);
  }
};

export const deleteWeapon = async (id: string) => {
  try {
    await deleteDoc(doc(db, 'weapons', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `weapons/${id}`);
  }
};

export const saveAttachment = async (attachment: Omit<Attachment, 'id'>, id?: string) => {
  const docRef = id ? doc(db, 'attachments', id) : doc(collection(db, 'attachments'));
  try {
    await setDoc(docRef, attachment);
  } catch (error) {
    handleFirestoreError(error, id ? OperationType.UPDATE : OperationType.CREATE, `attachments/${id || 'new'}`);
  }
};

export const deleteAttachment = async (id: string) => {
  try {
    await deleteDoc(doc(db, 'attachments', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `attachments/${id}`);
  }
};
