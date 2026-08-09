import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage';

import { ownerUidFrom, readRules } from './ownerUid';

const RULES = readRules('storage.rules');
const OWNER_UID = ownerUidFrom(RULES);
const STRANGER_UID = 'someone-else-uid';

const SMALL_IMAGE = new Uint8Array(1024);
const OVERSIZED_IMAGE = new Uint8Array(6 * 1024 * 1024);
const IMAGE_META = { contentType: 'image/jpeg' };

const OWNER_PHOTO = `users/${OWNER_UID}/recipes/soup.jpg`;

let testEnv: RulesTestEnvironment;

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'mypantry-rules-test',
    storage: { rules: RULES, host: '127.0.0.1', port: 9199 },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearStorage();
});

async function seedOwnerPhoto(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async context => {
    await uploadBytes(
      ref(context.storage(), OWNER_PHOTO),
      SMALL_IMAGE,
      IMAGE_META,
    );
  });
}

describe('reguły Storage dla zdjęć przepisów', () => {
  it('pozwala właścicielowi wgrać zdjęcie do własnego katalogu', async () => {
    const storage = testEnv.authenticatedContext(OWNER_UID).storage();

    await assertSucceeds(
      uploadBytes(ref(storage, OWNER_PHOTO), SMALL_IMAGE, IMAGE_META),
    );
  });

  it('pozwala właścicielowi odczytać własne zdjęcie', async () => {
    await seedOwnerPhoto();
    const storage = testEnv.authenticatedContext(OWNER_UID).storage();

    await assertSucceeds(getBytes(ref(storage, OWNER_PHOTO)));
  });

  it('pozwala właścicielowi usunąć własne zdjęcie', async () => {
    await seedOwnerPhoto();
    const storage = testEnv.authenticatedContext(OWNER_UID).storage();

    await assertSucceeds(deleteObject(ref(storage, OWNER_PHOTO)));
  });

  it('blokuje obcemu usunięcie zdjęcia właściciela', async () => {
    await seedOwnerPhoto();
    const stranger = testEnv.authenticatedContext(STRANGER_UID).storage();

    await assertFails(deleteObject(ref(stranger, OWNER_PHOTO)));
  });

  it('odrzuca plik, który nie jest obrazem', async () => {
    const storage = testEnv.authenticatedContext(OWNER_UID).storage();

    await assertFails(
      uploadBytes(
        ref(storage, `users/${OWNER_UID}/recipes/notes.pdf`),
        SMALL_IMAGE,
        { contentType: 'application/pdf' },
      ),
    );
  });

  it('odrzuca obraz powyżej 5 MB', async () => {
    const storage = testEnv.authenticatedContext(OWNER_UID).storage();

    await assertFails(
      uploadBytes(ref(storage, OWNER_PHOTO), OVERSIZED_IMAGE, IMAGE_META),
    );
  });

  it('blokuje właściciela w katalogu innego użytkownika', async () => {
    const storage = testEnv.authenticatedContext(OWNER_UID).storage();

    await assertFails(
      uploadBytes(
        ref(storage, `users/${STRANGER_UID}/recipes/soup.jpg`),
        SMALL_IMAGE,
        IMAGE_META,
      ),
    );
  });

  it('blokuje obcego i niezalogowanego przy odczycie', async () => {
    await seedOwnerPhoto();
    const stranger = testEnv.authenticatedContext(STRANGER_UID).storage();
    const anonymous = testEnv.unauthenticatedContext().storage();

    await assertFails(getBytes(ref(stranger, OWNER_PHOTO)));
    await assertFails(getBytes(ref(anonymous, OWNER_PHOTO)));
  });

  it('blokuje ścieżki poza katalogiem recipes', async () => {
    const storage = testEnv.authenticatedContext(OWNER_UID).storage();

    await assertFails(
      uploadBytes(
        ref(storage, `users/${OWNER_UID}/backups/dump.jpg`),
        SMALL_IMAGE,
        IMAGE_META,
      ),
    );
    await assertFails(
      uploadBytes(ref(storage, 'public/soup.jpg'), SMALL_IMAGE, IMAGE_META),
    );
  });
});
