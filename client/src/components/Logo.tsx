// Custom SVG mark for 集味. Three stacked nested arcs evoke
// "layered taste / curation". Single color via currentColor.
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-label="集味"
      className="text-primary"
    >
      <circle cx="16" cy="16" r="15" fill="currentColor" />
      <path
        d="M9 12 q7 -7 14 0 M9 17 q7 -7 14 0 M9 22 q7 -7 14 0"
        stroke="hsl(28 100% 98%)"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
