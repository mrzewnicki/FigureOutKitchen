import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

import { ownerUidFrom, readRules } from './ownerUid';

const RULES = readRules('firestore.rules');
const OWNER_UID = ownerUidFrom(RULES);
const STRANGER_UID = 'someone-else-uid';

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'mypantry-rules-test',
    firestore: { rules: RULES, host: '127.0.0.1', port: 8080 },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
});

const productData = {
  name: 'mleko',
  nameNormalized: 'mleko',
  schemaVersion: 1,
};

describe('reguły Firestore dla danych właściciela', () => {
  it('pozwala właścicielowi pisać i czytać we własnym drzewie', async () => {
    const db = testEnv.authenticatedContext(OWNER_UID).firestore();
    const ref = doc(db, `users/${OWNER_UID}/products/milk`);

    await assertSucceeds(setDoc(ref, productData));
    await assertSucceeds(getDoc(ref));
  });

  it('pozwala właścicielowi na zagnieżdżone kolekcje', async () => {
    const db = testEnv.authenticatedContext(OWNER_UID).firestore();

    await assertSucceeds(
      setDoc(doc(db, `users/${OWNER_UID}/inventoryItems/batch-1`), {
        productId: 'milk',
        schemaVersion: 1,
      }),
    );
    await assertSucceeds(
      setDoc(doc(db, `users/${OWNER_UID}/inventoryTransactions/tx-1`), {
        itemId: 'batch-1',
        schemaVersion: 1,
      }),
    );
  });

  it('blokuje właściciela w drzewie innego użytkownika', async () => {
    const db = testEnv.authenticatedContext(OWNER_UID).firestore();
    const ref = doc(db, `users/${STRANGER_UID}/products/milk`);

    await assertFails(setDoc(ref, productData));
    await assertFails(getDoc(ref));
  });

  it('blokuje innego zalogowanego użytkownika', async () => {
    const db = testEnv.authenticatedContext(STRANGER_UID).firestore();

    await assertFails(
      setDoc(doc(db, `users/${STRANGER_UID}/products/milk`), productData),
    );
    await assertFails(getDoc(doc(db, `users/${OWNER_UID}/products/milk`)));
  });

  it('blokuje użytkownika niezalogowanego', async () => {
    const db = testEnv.unauthenticatedContext().firestore();

    await assertFails(getDoc(doc(db, `users/${OWNER_UID}/products/milk`)));
    await assertFails(
      setDoc(doc(db, `users/${OWNER_UID}/products/milk`), productData),
    );
  });
});

describe('reguły Firestore dla foodCache', () => {
  it('pozwala właścicielowi czytać i zapisywać cache', async () => {
    const db = testEnv.authenticatedContext(OWNER_UID).firestore();
    const ref = doc(db, 'foodCache/off-3017620422003');

    await assertSucceeds(setDoc(ref, { provider: 'openFoodFacts' }));
    await assertSucceeds(getDoc(ref));
  });

  it('blokuje cache dla obcych i niezalogowanych', async () => {
    const stranger = testEnv.authenticatedContext(STRANGER_UID).firestore();
    const anonymous = testEnv.unauthenticatedContext().firestore();

    await assertFails(getDoc(doc(stranger, 'foodCache/off-1')));
    await assertFails(getDoc(doc(anonymous, 'foodCache/off-1')));
  });
});

describe('reguły Firestore dla ścieżek poza modelem danych', () => {
  it('blokuje wszystko poza users i foodCache, nawet właścicielowi', async () => {
    const db = testEnv.authenticatedContext(OWNER_UID).firestore();

    await assertFails(setDoc(doc(db, 'products/milk'), productData));
    await assertFails(getDoc(doc(db, 'admin/config')));
    await assertFails(setDoc(doc(db, 'users/other-root-doc'), { a: 1 }));
  });
});
