import localFont from "next/font/local";
import { Suspense } from "react";
import { ReaderClient } from "@/components/reader-client";
import "katex/dist/katex.min.css";
import "../reader-redesign.css";
import "../chapter-reader.css";
import "../precompiled-html-reader.css";

const readerSerif = localFont({
  src: [
    { path: "../../../public/fonts/TestTiemposText-Regular.otf", weight: "400", style: "normal" },
    { path: "../../../public/fonts/TestTiemposText-RegularItalic.otf", weight: "400", style: "italic" },
    { path: "../../../public/fonts/TestTiemposText-Medium.otf", weight: "500", style: "normal" },
    { path: "../../../public/fonts/TestTiemposText-MediumItalic.otf", weight: "500", style: "italic" },
    { path: "../../../public/fonts/TestTiemposText-Semibold.otf", weight: "600", style: "normal" },
    { path: "../../../public/fonts/TestTiemposText-SemiboldItalic.otf", weight: "600", style: "italic" },
    { path: "../../../public/fonts/TestTiemposText-Bold.otf", weight: "700", style: "normal" },
    { path: "../../../public/fonts/TestTiemposText-BoldItalic.otf", weight: "700", style: "italic" },
  ],
  variable: "--reader-serif-font",
  display: "swap",
});

export default function ReadPage() {
  return (
    <Suspense fallback={<main className="next-reader-error" role="status">Loading reader…</main>}>
      <ReaderClient readerFontClassName={readerSerif.variable} />
    </Suspense>
  );
}
