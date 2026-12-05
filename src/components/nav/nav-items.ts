// pcOnly: PC ヘッダーのタブにだけ出す項目（チケット34）。
// モバイルの下部タブは 375px で5個が限度なので増やさない。「書類」は月に数回しか使わず、
// 授業中にワンタップする用途でもないので、モバイルの入口は「集計」画面と設定ハブのリンクにしてある。
export const navItems: readonly { href: string; label: string; pcOnly?: boolean }[] = [
  { href: "/", label: "今日" },
  { href: "/calendar", label: "カレンダー" },
  { href: "/summary", label: "集計" },
  { href: "/records", label: "記録" },
  { href: "/documents", label: "書類", pcOnly: true },
  { href: "/settings", label: "設定" },
];

// "/" は完全一致でのみ active。それ以外は前方一致（"/settings" は配下も active にする）。
export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}
