import type { Pinia } from 'pinia';

import type { App } from 'vue';

import { createPinia } from 'pinia';
import SecureLSModule from 'secure-ls';

// secure-ls v2 UMD interop under Vite 8: constructor may be on .default
const SecureLS: typeof SecureLSModule =
  (SecureLSModule as any).default ?? SecureLSModule;

let pinia: Pinia;

export interface InitStoreOptions {
  /**
   * @zh_CN Tên ứng dụng, vì @vben/stores dùng chung nên sau này có thể có nhiều app, để tránh xung đột cache giữa nhiều app, có thể cấu hình tên ứng dụng tại đây, tên ứng dụng sẽ được dùng làm tiền tố lưu trữ bền vững
   */
  namespace: string;
}

/**
 * @zh_CN Khởi tạo pinia
 */
export async function initStores(app: App, options: InitStoreOptions) {
  const { createPersistedState } = await import('pinia-plugin-persistedstate');
  pinia = createPinia();
  const { namespace } = options;
  const ls = new SecureLS({
    encodingType: 'aes',
    encryptionSecret: import.meta.env.VITE_APP_STORE_SECURE_KEY,
    isCompression: true,
    // @ts-ignore secure-ls does not have a type definition for this
    metaKey: `${namespace}-secure-meta`,
  });
  pinia.use(
    createPersistedState({
      // key $appName-$store.id
      key: (storeKey) => `${namespace}-${storeKey}`,
      storage: import.meta.env.DEV
        ? localStorage
        : {
            getItem(key) {
              return ls.get(key);
            },
            setItem(key, value) {
              ls.set(key, value);
            },
          },
    }),
  );
  app.use(pinia);
  return pinia;
}

export function resetAllStores() {
  if (!pinia) {
    console.error('Pinia is not installed');
    return;
  }
  const allStores = (pinia as any)._s;
  for (const [_key, store] of allStores) {
    store.$reset();
  }
}
