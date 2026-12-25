/**
 * The app's name, madaLense, with the goniometer mark (logo E-03, "Scale"): the goniometer's two arms
 * with its scale ticks between them. Drawn in the text colour; the name is set in Outfit 500.
 */
export function Wordmark({ className = 'brand-wordmark' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 2105.6 460" role="img" aria-label="madaLense">
      <g transform="translate(6.7 27.9) scale(0.42123)" stroke="currentColor" strokeLinecap="round">
        <line x1="220" y1="790" x2="880" y2="790" strokeWidth="92" />
        <line x1="220" y1="790" x2="445.7" y2="169.8" strokeWidth="92" />
        <line x1="735" y1="627.6" x2="849.5" y2="591.5" strokeWidth="56" />
        <line x1="662.3" y1="480.3" x2="760.6" y2="411.4" strokeWidth="56" />
        <line x1="548.7" y1="361.6" x2="621.8" y2="266.4" strokeWidth="56" />
      </g>
      <text x="478.5" y="380" fontFamily="Outfit, sans-serif" fontWeight="500" fontSize="300" fill="currentColor">
        madaLense
      </text>
    </svg>
  )
}
