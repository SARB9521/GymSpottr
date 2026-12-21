interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  subtitle?: string;
}

export function BrandLogo({ size = 'md', subtitle }: BrandLogoProps) {
  const imgSizes: Record<'sm' | 'md' | 'lg', string> = {
    sm: 'h-[40px] sm:h-[52px] w-auto rounded-lg object-contain',
    md: 'h-[52px] sm:h-[64px] w-auto rounded-lg object-contain',
    lg: 'h-[64px] sm:h-[78px] w-auto rounded-xl object-contain',
  };

  const wordmarkSizes: Record<'sm' | 'md' | 'lg', string> = {
    sm: 'text-[21px] sm:text-[27px]',
    md: 'text-2xl sm:text-3xl',
    lg: 'text-3xl sm:text-4xl',
  };

  return (
    <div className="inline-flex min-w-0 items-center gap-2 select-none sm:gap-3">
      <img
        src="/logo.webp"
        alt="GymSpottr"
        className={`shrink-0 ${imgSizes[size]}`}
      />

      <div className="min-w-0 leading-none">
        <span
          className={`font-display font-black italic uppercase tracking-tight ${wordmarkSizes[size]}`}
        >
          <span className="text-white">GYM</span>
          <span className="text-[#ef4444]">SPOTTR</span>
        </span>
        {subtitle && (
          <p className="mt-0.5 max-w-[130px] truncate text-[11px] font-medium text-zinc-400 sm:max-w-[240px]">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
