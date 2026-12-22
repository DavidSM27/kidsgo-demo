/** Logotipo: un gomet y el nombre. */
export default function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-lg font-bold ${className}`}>
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
        <circle cx="14" cy="14" r="13" fill="#ffc531" />
        <path d="M8.5 14.5l4 4 7-8" fill="none" stroke="#1d2a44" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      KidsGo
    </span>
  );
}
