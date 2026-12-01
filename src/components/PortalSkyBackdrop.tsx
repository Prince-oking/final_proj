import type { CSSProperties } from 'react';

interface PortalSkyBackdropProps {
  isPortalHome: boolean;
}

interface StarSpec {
  top: string;
  left: string;
  size: number;
  duration: string;
  delay: string;
  minOpacity: number;
  maxOpacity: number;
  tint: string;
  sparkle?: boolean;
}

const TWINKLE_STARS: StarSpec[] = [
  { top: '3%', left: '7%', size: 2, duration: '3.6s', delay: '0.2s', minOpacity: 0.25, maxOpacity: 0.92, tint: '#F5F3EE' },
  { top: '5%', left: '19%', size: 1.5, duration: '4.4s', delay: '1.1s', minOpacity: 0.2, maxOpacity: 0.78, tint: '#DDE8E4' },
  { top: '8%', left: '32%', size: 3, duration: '5.2s', delay: '0.5s', minOpacity: 0.35, maxOpacity: 1, tint: '#F5F3EE', sparkle: true },
  { top: '4%', left: '46%', size: 1.5, duration: '3.9s', delay: '2.0s', minOpacity: 0.2, maxOpacity: 0.85, tint: '#F5EAD0' },
  { top: '7%', left: '61%', size: 2, duration: '4.8s', delay: '0.8s', minOpacity: 0.22, maxOpacity: 0.9, tint: '#F5F3EE' },
  { top: '3%', left: '74%', size: 2.5, duration: '4.1s', delay: '1.7s', minOpacity: 0.3, maxOpacity: 0.95, tint: '#CBE2DD', sparkle: true },
  { top: '9%', left: '88%', size: 2, duration: '3.4s', delay: '0.4s', minOpacity: 0.2, maxOpacity: 0.82, tint: '#F5F3EE' },
  { top: '12%', left: '94%', size: 1.5, duration: '5.0s', delay: '2.3s', minOpacity: 0.18, maxOpacity: 0.75, tint: '#F5EAD0' },

  { top: '15%', left: '4%', size: 2, duration: '4.6s', delay: '1.4s', minOpacity: 0.25, maxOpacity: 0.88, tint: '#F5EAD0' },
  { top: '18%', left: '14%', size: 2.5, duration: '3.8s', delay: '0.9s', minOpacity: 0.3, maxOpacity: 0.95, tint: '#F5F3EE', sparkle: true },
  { top: '16%', left: '27%', size: 1.5, duration: '4.9s', delay: '2.5s', minOpacity: 0.2, maxOpacity: 0.76, tint: '#DDE8E4' },
  { top: '21%', left: '41%', size: 2, duration: '3.7s', delay: '0.3s', minOpacity: 0.24, maxOpacity: 0.9, tint: '#F5F3EE' },
  { top: '14%', left: '53%', size: 1.5, duration: '4.3s', delay: '1.8s', minOpacity: 0.2, maxOpacity: 0.8, tint: '#F5EAD0' },
  { top: '19%', left: '68%', size: 2, duration: '5.4s', delay: '0.6s', minOpacity: 0.25, maxOpacity: 0.85, tint: '#CBE2DD' },
  { top: '17%', left: '82%', size: 3, duration: '4.0s', delay: '2.1s', minOpacity: 0.32, maxOpacity: 1, tint: '#F5F3EE', sparkle: true },

  { top: '26%', left: '9%', size: 1.5, duration: '4.5s', delay: '1.2s', minOpacity: 0.22, maxOpacity: 0.8, tint: '#F5F3EE' },
  { top: '29%', left: '22%', size: 2, duration: '3.5s', delay: '0.1s', minOpacity: 0.25, maxOpacity: 0.92, tint: '#F5EAD0' },
  { top: '25%', left: '36%', size: 1.5, duration: '5.1s', delay: '2.4s', minOpacity: 0.18, maxOpacity: 0.74, tint: '#F5F3EE' },
  { top: '31%', left: '49%', size: 2.5, duration: '4.2s', delay: '0.7s', minOpacity: 0.3, maxOpacity: 0.95, tint: '#DDE8E4', sparkle: true },
  { top: '28%', left: '64%', size: 2, duration: '3.8s', delay: '1.5s', minOpacity: 0.24, maxOpacity: 0.88, tint: '#F5F3EE' },
  { top: '33%', left: '77%', size: 1.5, duration: '4.7s', delay: '0.9s', minOpacity: 0.2, maxOpacity: 0.82, tint: '#F5EAD0' },
  { top: '27%', left: '91%', size: 2, duration: '3.9s', delay: '2.2s', minOpacity: 0.25, maxOpacity: 0.9, tint: '#CBE2DD' },

  { top: '39%', left: '5%', size: 2, duration: '5.0s', delay: '1.6s', minOpacity: 0.22, maxOpacity: 0.86, tint: '#F5F3EE' },
  { top: '43%', left: '17%', size: 1.5, duration: '3.6s', delay: '0.4s', minOpacity: 0.2, maxOpacity: 0.78, tint: '#F5EAD0' },
  { top: '41%', left: '30%', size: 2, duration: '4.4s', delay: '2.0s', minOpacity: 0.25, maxOpacity: 0.9, tint: '#DDE8E4' },
  { top: '45%', left: '58%', size: 1.5, duration: '3.9s', delay: '1.0s', minOpacity: 0.2, maxOpacity: 0.82, tint: '#F5F3EE' },
  { top: '40%', left: '72%', size: 2.5, duration: '4.8s', delay: '0.3s', minOpacity: 0.32, maxOpacity: 0.96, tint: '#F5F3EE', sparkle: true },
  { top: '46%', left: '86%', size: 2, duration: '3.5s', delay: '1.9s', minOpacity: 0.22, maxOpacity: 0.88, tint: '#CBE2DD' },

  { top: '53%', left: '11%', size: 3, duration: '4.3s', delay: '0.8s', minOpacity: 0.3, maxOpacity: 0.96, tint: '#F5EAD0', sparkle: true },
  { top: '56%', left: '25%', size: 1.5, duration: '5.2s', delay: '2.6s', minOpacity: 0.18, maxOpacity: 0.76, tint: '#F5F3EE' },
  { top: '52%', left: '43%', size: 2, duration: '3.7s', delay: '1.3s', minOpacity: 0.24, maxOpacity: 0.9, tint: '#DDE8E4' },
  { top: '58%', left: '66%', size: 1.5, duration: '4.6s', delay: '0.5s', minOpacity: 0.2, maxOpacity: 0.8, tint: '#F5F3EE' },
  { top: '55%', left: '80%', size: 2, duration: '3.8s', delay: '1.7s', minOpacity: 0.25, maxOpacity: 0.92, tint: '#CBE2DD' },
  { top: '61%', left: '93%', size: 1.5, duration: '4.9s', delay: '2.1s', minOpacity: 0.2, maxOpacity: 0.78, tint: '#F5F3EE' },

  { top: '67%', left: '6%', size: 1.5, duration: '4.1s', delay: '1.1s', minOpacity: 0.22, maxOpacity: 0.82, tint: '#F5F3EE' },
  { top: '71%', left: '19%', size: 2, duration: '3.4s', delay: '2.3s', minOpacity: 0.25, maxOpacity: 0.9, tint: '#F5EAD0' },
  { top: '69%', left: '34%', size: 2.5, duration: '4.7s', delay: '0.6s', minOpacity: 0.3, maxOpacity: 0.95, tint: '#F5F3EE', sparkle: true },
  { top: '73%', left: '52%', size: 1.5, duration: '5.0s', delay: '1.8s', minOpacity: 0.2, maxOpacity: 0.8, tint: '#DDE8E4' },
  { top: '68%', left: '70%', size: 2, duration: '3.9s', delay: '0.2s', minOpacity: 0.24, maxOpacity: 0.88, tint: '#CBE2DD' },
  { top: '74%', left: '85%', size: 1.5, duration: '4.5s', delay: '1.4s', minOpacity: 0.2, maxOpacity: 0.82, tint: '#F5F3EE' },

  { top: '81%', left: '8%', size: 2, duration: '3.7s', delay: '0.9s', minOpacity: 0.24, maxOpacity: 0.9, tint: '#F5EAD0' },
  { top: '85%', left: '23%', size: 1.5, duration: '4.8s', delay: '2.2s', minOpacity: 0.2, maxOpacity: 0.78, tint: '#F5F3EE' },
  { top: '83%', left: '41%', size: 2, duration: '4.2s', delay: '0.4s', minOpacity: 0.22, maxOpacity: 0.86, tint: '#DDE8E4' },
  { top: '88%', left: '59%', size: 2.5, duration: '5.1s', delay: '1.6s', minOpacity: 0.3, maxOpacity: 0.96, tint: '#F5F3EE', sparkle: true },
  { top: '84%', left: '75%', size: 1.5, duration: '3.6s', delay: '0.7s', minOpacity: 0.2, maxOpacity: 0.82, tint: '#CBE2DD' },
  { top: '91%', left: '90%', size: 2, duration: '4.4s', delay: '1.9s', minOpacity: 0.24, maxOpacity: 0.88, tint: '#F5F3EE' },
];

export function PortalSkyBackdrop({ isPortalHome }: PortalSkyBackdropProps) {
  // Render the matte charcoal + warm amber left / misty sage right ambient canvas
  // across ALL pages in both Light and Dark modes.
  // In Dark Mode, layer subtle twinkling stars across the same atmospheric backdrop.
  const startTopClass = isPortalHome
    ? 'top-[480px] sm:top-[560px] lg:top-[640px]'
    : 'top-0';

  return (
    <div
      aria-hidden="true"
      data-testid="ambient-mesh-backdrop"
      className={`block pointer-events-none select-none absolute inset-x-0 ${startTopClass} bottom-0 z-0 overflow-hidden bg-[#141514]`}
    >
      {/* Top-left warm olive-amber edge aura */}
      <div
        className="absolute -left-40 top-0 sm:top-6 w-[560px] sm:w-[740px] h-[560px] sm:h-[740px] rounded-full blur-[110px]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(178, 158, 92, 0.34) 0%, rgba(132, 114, 68, 0.16) 44%, rgba(20, 21, 20, 0) 74%)',
        }}
      />

      {/* Upper-right muted slate-sage mist */}
      <div
        className="absolute -right-36 top-24 sm:top-32 w-[500px] sm:w-[660px] h-[500px] sm:h-[660px] rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(108, 148, 140, 0.24) 0%, rgba(76, 110, 102, 0.10) 48%, rgba(20, 21, 20, 0) 74%)',
        }}
      />

      {/* Mid-left warm bronze-taupe ambient glow */}
      <div
        className="absolute -left-32 top-[34%] w-[520px] sm:w-[700px] h-[520px] sm:h-[700px] rounded-full blur-[115px]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(168, 128, 94, 0.32) 0%, rgba(124, 96, 72, 0.14) 46%, rgba(20, 21, 20, 0) 74%)',
        }}
      />

      {/* Mid-right misty sage-teal glow */}
      <div
        className="absolute -right-32 top-[45%] w-[540px] sm:w-[720px] h-[540px] sm:h-[720px] rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(102, 162, 152, 0.32) 0%, rgba(74, 122, 114, 0.14) 48%, rgba(20, 21, 20, 0) 74%)',
        }}
      />

      {/* Lower-left quiet warm earth aura */}
      <div
        className="absolute -left-28 bottom-[14%] w-[460px] sm:w-[600px] h-[460px] sm:h-[600px] rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(146, 118, 88, 0.20) 0%, rgba(104, 84, 64, 0.08) 48%, rgba(20, 21, 20, 0) 75%)',
        }}
      />

      {/* Bottom-right pale dusty mint-cyan glow sweeping into footer */}
      <div
        className="absolute -right-32 -bottom-28 w-[620px] sm:w-[820px] h-[520px] sm:h-[660px] rounded-full blur-[120px]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(124, 180, 170, 0.34) 0%, rgba(88, 136, 128, 0.15) 46%, rgba(20, 21, 20, 0) 75%)',
        }}
      />

      {/* Dark Mode Twinkling Starfield across Portal & Inner Pages */}
      <div className="hidden dark:block absolute inset-0" data-testid="dark-mode-stars">
        {TWINKLE_STARS.map((star, index) => {
          const style = {
            top: star.top,
            left: star.left,
            '--star-duration': star.duration,
            '--star-delay': star.delay,
            '--star-min-opacity': String(star.minOpacity),
            '--star-max-opacity': String(star.maxOpacity),
          } as CSSProperties;

          if (star.sparkle) {
            return (
              <svg
                key={index}
                viewBox="0 0 16 16"
                style={{
                  ...style,
                  width: `${star.size * 3.5}px`,
                  height: `${star.size * 3.5}px`,
                  color: star.tint,
                  filter: 'drop-shadow(0 0 6px rgba(255, 255, 255, 0.55))',
                }}
                className="absolute star-twinkle"
                fill="currentColor"
              >
                <path d="M8 0 L9.4 6.6 L16 8 L9.4 9.4 L8 16 L6.6 9.4 L0 8 L6.6 6.6 Z" />
              </svg>
            );
          }

          return (
            <span
              key={index}
              style={{
                ...style,
                width: `${star.size}px`,
                height: `${star.size}px`,
                backgroundColor: star.tint,
                boxShadow: '0 0 5px rgba(255, 255, 255, 0.45)',
              }}
              className="absolute rounded-full star-twinkle"
            />
          );
        })}
      </div>

      {/* Ultra-fine matte gallery grain overlay to eliminate gradient banding */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.035] mix-blend-overlay"
        xmlns="http://www.w3.org/2000/svg"
      >
        <filter id="tugon-matte-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.78"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#tugon-matte-grain)" />
      </svg>
    </div>
  );
}
