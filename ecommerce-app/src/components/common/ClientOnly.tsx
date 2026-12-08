'use client';

import React, { ReactElement, useSyncExternalStore } from 'react';

const subscribe = (): (() => void) => () => {};

interface ClientOnlyProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function ClientOnly({ children, fallback = null }: ClientOnlyProps): ReactElement {
  // 서버 렌더와 hydration 중에는 false, 클라이언트에서는 true
  const hasMounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  if (!hasMounted) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
