import Image from "next/image";

export function DropmatchWordmark({ width, decorative = false }: { width: number; decorative?: boolean }) {
  return (
    <Image
      src="/images/dropmatch/wordmark.webp"
      alt={decorative ? "" : "DROPMATCH"}
      width={width}
      height={Math.round(width * 168 / 1568)}
      className="inline-block h-auto max-w-full align-middle"
    />
  );
}
