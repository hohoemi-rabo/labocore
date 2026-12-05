// 書類のブランド定義の単一の置き場（REQUIREMENTS_phase3 §1）。
//
// AddZero は別会社ではなく「ほほ笑みラボのサービスの一つ」なので、発行者・連番・事業者情報は共通で、
// ここで出し分けるのは書類の見た目（表記と色）だけ。
// ロゴ画像は存在しない（先生確認済み 2026-12-05）。両ブランドとも文字組みで表現する。
//
// 色の実体は tailwind.config.ts の印刷用トークン（doc-green / doc-gold / doc-cream）にある。
// Tailwind は文字列の断片からクラスを生成できないので、ここには**完全なクラス名**で書く。

/** DB の `documents.brand` の CHECK と同じ値。 */
export const BRAND_IDS = ["addzero", "classroom"] as const;
export type BrandId = (typeof BRAND_IDS)[number];

export type Brand = {
  id: BrandId;
  /** 発行者欄・管理画面で使う表示名 */
  name: string;
  /** 管理画面のタブ・一覧で使う短い名前（教室の正式名は長くて 375px のタブに収まらない） */
  shortName: string;
  /** 表示名の下に添える副題（無ければ出さない） */
  subtitle: string | null;
  url: string;
  /**
   * 紙面の色（名刺から採った値）。
   * AddZero = 深緑地＋金のアクセント / 教室 = 生成り地＋深緑。
   */
  theme: {
    /** 帯・見出しなど面を塗るところ */
    fillClass: string;
    /** 塗った面の上に載る文字 */
    onFillClass: string;
    /** 合計金額・罫線などの差し色（文字） */
    accentTextClass: string;
    /** 差し色の罫線 */
    accentBorderClass: string;
  };
};

export const BRANDS: Record<BrandId, Brand> = {
  addzero: {
    id: "addzero",
    name: "AddZero",
    shortName: "AddZero",
    subtitle: "ほほ笑みラボの業務改善サービス",
    url: "https://www.hohoemi-rabo.com/addzero",
    theme: {
      fillClass: "bg-doc-green",
      onFillClass: "text-doc-cream",
      accentTextClass: "text-doc-gold",
      accentBorderClass: "border-doc-gold",
    },
  },
  classroom: {
    id: "classroom",
    name: "パソコン・スマホ ほほ笑みラボ",
    shortName: "教室",
    subtitle: null,
    url: "https://www.hohoemi-rabo.com/",
    theme: {
      fillClass: "bg-doc-cream",
      onFillClass: "text-doc-green",
      accentTextClass: "text-doc-green",
      accentBorderClass: "border-doc-green",
    },
  },
};

export function isBrandId(value: unknown): value is BrandId {
  return (BRAND_IDS as readonly unknown[]).includes(value);
}
