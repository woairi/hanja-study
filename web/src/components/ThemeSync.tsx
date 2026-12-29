'use client';

import { useLayoutEffect } from 'react';
import { applyTheme, getStoredTheme } from '@/lib/useTheme';

/**
 * ThemeScript가 <html>에 넣은 data-theme을 다시 맞춘다.
 * 서버 HTML과 기기 기록이 달라 React가 화면을 통째로 다시 그리면 그 속성이 지워지기 때문이다.
 */
export function ThemeSync() {
  useLayoutEffect(() => applyTheme(getStoredTheme()), []);
  return null;
}
