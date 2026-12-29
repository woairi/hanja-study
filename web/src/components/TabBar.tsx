'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/', label: '홈', emoji: '🏠' },
  { href: '/exam', label: '급수 도전', emoji: '🏆' },
  { href: '/progress', label: '진도', emoji: '🌱' },
];

/** 탭이 보이는 화면과 그때 켜지는 탭. 학습·퀴즈·시험처럼 집중하는 화면은 넣지 않는다. */
const ACTIVE_TAB: Record<string, string | null> = {
  '/': '/',
  '/exam': '/exam',
  '/exam/history': '/exam',
  '/progress': '/progress',
  '/settings': null,
  '/parents': null,
  '/progress/report': null,
  '/progress/export': null,
  '/about': null,
};

export function hasTabBar(pathname: string): boolean {
  return pathname in ACTIVE_TAB;
}

export default function TabBar() {
  const pathname = usePathname();
  if (!hasTabBar(pathname)) return null;

  return (
    <>
      {/* 고정된 탭에 마지막 내용이 가려지지 않도록 비워 두는 자리 */}
      <div aria-hidden className="h-[calc(5rem+env(safe-area-inset-bottom))]" />
      <nav
        aria-label="주요 메뉴"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bar pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-3">
          {TABS.map((t) => {
            const active = ACTIVE_TAB[pathname] === t.href;
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? 'page' : undefined}
                className={`focus-ring flex flex-col items-center justify-center gap-0.5 text-sm font-extrabold ${
                  active ? 'text-accent-text' : 'text-muted'
                }`}
              >
                <span aria-hidden className={`rounded-full px-4 text-xl leading-7 ${active ? 'bg-tint' : ''}`}>
                  {t.emoji}
                </span>
                {t.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
