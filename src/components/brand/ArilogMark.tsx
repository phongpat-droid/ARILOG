/** The ARILOG app icon (same drawing as public/icons/icon.svg), for headers and splash screens. */
export function ArilogMark({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      aria-hidden="true"
    >
      <rect width="512" height="512" rx="112" fill="#0b0f12" />
      <rect
        x="24"
        y="24"
        width="464"
        height="464"
        rx="92"
        fill="none"
        stroke="#00b8b0"
        strokeOpacity="0.45"
        strokeWidth="8"
      />
      <rect x="92" y="236" width="328" height="24" rx="12" fill="#334155" />
      <rect x="76" y="182" width="34" height="132" rx="10" fill="#00b8b0" />
      <rect x="118" y="202" width="24" height="92" rx="8" fill="#19c8c0" />
      <rect x="402" y="182" width="34" height="132" rx="10" fill="#00b8b0" />
      <rect x="370" y="202" width="24" height="92" rx="8" fill="#19c8c0" />
      <path
        d="M256 122 L338 358 H292 L274 302 H238 L220 358 H174 L256 122 Z M249 264 H263 L256 206 Z"
        fill="#ffffff"
      />
    </svg>
  );
}
