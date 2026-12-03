"use client";

import React, { useState } from "react";

interface AvatarProps {
  name: string;
  photoURL?: string | null;
  className?: string;
}

/** Google account photo when available, otherwise the athlete's initials. */
export function Avatar({ name, photoURL, className = "" }: AvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase();

  return (
    <span
      className={`inline-flex items-center justify-center overflow-hidden rounded-full border-2 border-[#14c5bd] bg-[#132026] font-black text-[#6df0e9] shrink-0 ${className}`}
    >
      {photoURL && photoURL !== failedUrl ? (
        <img
          src={photoURL}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(photoURL)}
          className="h-full w-full object-cover"
        />
      ) : (
        initials || "A"
      )}
    </span>
  );
}
