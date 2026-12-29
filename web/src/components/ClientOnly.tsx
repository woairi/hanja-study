'use client';

import { useSyncExternalStore, type ReactNode } from 'react';

const noop = () => () => {};

/**
 * 저장된 기록(localStorage)으로 그리는 화면을 감싼다.
 * 서버는 기록을 모르므로 브라우저에서만 그려야 서버 화면과 어긋나지 않는다.
 */
export default function ClientOnly({ children }: { children: ReactNode }) {
  const ready = useSyncExternalStore(noop, () => true, () => false);
  return ready ? children : <main className="mx-auto min-h-[70vh] max-w-md p-4" aria-busy="true" />;
}
