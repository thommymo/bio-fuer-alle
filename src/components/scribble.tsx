/**
 * Offizieller smartive-Scribble (Figma). Max. einer pro Seite, nur auf einem Wort
 * in einem Titel ab 32px. Das Wort behält die Textfarbe.
 */
const TONE = {
  sesam: "text-sesam",
  minze: "text-minze",
  lavendel: "text-lavendel",
  rueebli: "text-rueebli",
} as const;

export function Scribble({
  children,
  tone = "sesam",
}: {
  children: React.ReactNode;
  tone?: "sesam" | "minze" | "lavendel" | "rueebli";
}) {
  return (
    <span className="relative inline-block whitespace-nowrap">
      {children}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="-4 -4 517 61"
        fill="none"
        aria-hidden="true"
        className={`pointer-events-none absolute -left-[2%] top-[calc(100%-0.12em)] h-auto w-[104%] ${TONE[tone]}`}
      >
        <path d="M6 47C83.3 22.6 290.8 -16.5 503 22.5" stroke="currentColor" strokeWidth="18" strokeLinecap="round" />
      </svg>
    </span>
  );
}
