import { useState } from "react";
import { getCardImagePath } from "../lib/utils";

export function CardThumbnail({ id, name, className }: { id: number; name: string; className: string }) {
  const src = getCardImagePath(id);
  const [unavailablePath, setUnavailablePath] = useState<string>();
  if (unavailablePath === src) {
    return (
      <div className={`${className} flex items-center justify-center break-all bg-[#f4f4f1] px-1 text-center text-xs`}>
        {name}
      </div>
    );
  }
  return <img src={src} alt={name} className={className} onError={() => setUnavailablePath(src)} />;
}
