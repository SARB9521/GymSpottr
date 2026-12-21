interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
}

export function BrandLogo({ size = 'md', subtitle }: BrandLogoProps) {
  const imgSizes: Record<'sm' | 'md' | 'lg', string> = {
    sm: 'h-10 w-auto object-contain',
    md: 'h-11 w-auto object-contain',
    lg: 'h-12 w-auto object-contain',
  };

  const wordmarkSizes: Record<'sm' | 'md' | 'lg', string> = {
    sm: 'text-xl sm:text-2xl',
    md: 'text-2xl',
    lg: 'text-2xl sm:text-3xl',
  };

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <img
        src="/logo.webp"
        alt="GymSpottr"
        className={`shrink-0 ${imgSizes[size]}`}
      />

      <div className="leading-none">
        <span
          className={`font-display font-black italic uppercase tracking-tight ${wordmarkSizes[size]}`}
        >
          <span className="text-white">GYM</span>
          <span className="text-[#ef4444]">SPOTTR</span>
        </span>
        {subtitle && (
          <p className="mt-0.5 text-[11px] font-medium text-zinc-400">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
