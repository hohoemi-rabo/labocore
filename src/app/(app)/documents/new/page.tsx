import Link from "next/link";
import { sectionTitleClass, v2CanvasClass } from "@/components/v2/styles";
import { NewDocumentForm } from "./new-document-form";

export default function NewDocumentPage() {
  return (
    <div className={v2CanvasClass}>
      <div className="mx-auto max-w-[680px]">
        <Link href="/documents" className="inline-flex min-h-[44px] items-center text-[15px] text-sub">
          ‹ 書類
        </Link>

        <h1 className={`${sectionTitleClass} mt-4`}>新しい書類</h1>
        <p className="mb-6 text-[17px] text-fg-body">
          種類とブランドを選ぶと下書きができます。宛先や明細はこのあと入力します。
          番号は「発行」したときに付きます。
        </p>

        <NewDocumentForm />
      </div>
    </div>
  );
}
