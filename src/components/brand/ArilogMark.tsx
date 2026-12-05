/**
 * The ARILOG mark (same drawing as public/icons/icon.svg), for headers and splash screens.
 * Shares the octagon and "A" of the ARIKIT family; only the colours differ.
 */
export function ArilogMark({ className = "" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 40 40"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M11 2H29L38 11V29L29 38H11L2 29V11L11 2Z"
        fill="#0b1215"
        stroke="#ffffff"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />
      <path d="M20 8.5L30.8 30.5H25.1L20 19.3L14.9 30.5H9.2L20 8.5Z" fill="#14c5bd" />
      <path d="M14.2 24.4H25.8L24.2 28.2H15.8L14.2 24.4Z" fill="#ffffff" />
    </svg>
  );
}
