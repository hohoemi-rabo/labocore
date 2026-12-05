// 書類のブランド定義の単一の置き場（REQUIREMENTS_phase3 §1）。
//
// AddZero は別会社ではなく「ほほ笑みラボのサービスの一つ」なので、発行者・連番・事業者情報は共通で、
// ここで出し分けるのは書類の見た目（表記と色）だけ。
// ロゴ画像ファイルは存在しない（先生確認済み 2026-12-05）。AddZero だけは名刺のアウトラインから起こした
// インライン SVG（印刷ページの addzero-logo.tsx・36 で先生の要望により追加）、教室は文字組みで表現する。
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
   * 紙面の見た目（名刺から採った色）。AddZero = 深緑の帯＋金のライン / 教室 = 生成りの紙＋深緑。
   *
   * ⚠️ 意味のある情報を**背景色に載せない**。印刷ダイアログの「背景のグラフィック」が
   * オフ（多くのブラウザの既定）だと背景は刷られないため、帯や線は border で描く
   * （border は背景設定に関係なく刷られる）。文字は白地の上に置く。
   */
  theme: {
    /** 紙面の最上端の帯（太い罫線） */
    bandClass: string;
    /** 帯の下に添える細いライン */
    bandLineClass: string;
    /** 合計金額の下線など差し色の罫線 */
    accentRuleClass: string;
    /** 画面で見るときの紙の色（印刷では常に白） */
    paperClass: string;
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
      bandClass: "border-t-[10px] border-doc-green",
      bandLineClass: "border-t-2 border-doc-gold",
      accentRuleClass: "border-doc-gold",
      paperClass: "bg-white",
    },
  },
  classroom: {
    id: "classroom",
    name: "パソコン・スマホ ほほ笑みラボ",
    shortName: "教室",
    subtitle: null,
    url: "https://www.hohoemi-rabo.com/",
    theme: {
      bandClass: "border-t-[3px] border-doc-green",
      bandLineClass: "border-t border-doc-green",
      accentRuleClass: "border-doc-green",
      // 生成りは画面だけ。印刷ではインクの節約と「背景のグラフィック」オフに備えて白（36）
      paperClass: "bg-doc-cream print:bg-white",
    },
  },
};

export function isBrandId(value: unknown): value is BrandId {
  return (BRAND_IDS as readonly unknown[]).includes(value);
}
