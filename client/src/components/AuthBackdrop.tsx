export function AuthBackdrop() {
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -z-10 h-[500px] w-[700px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-red-600/25 blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 z-0 flex -translate-x-1/2 -translate-y-1/2 justify-center select-none"
      >
        <img
          src="/auth-biceps.webp"
          alt=""
          className="h-auto w-[1020px] max-w-[115vw] scale-[0.78] object-contain opacity-25 sm:scale-[0.88] md:scale-[1.12] md:opacity-80"
          style={{
            clipPath: 'inset(0 0 14% 0)',
            filter: 'drop-shadow(0 0 25px rgba(239, 68, 68, 0.25))',
          }}
        />
      </div>
    </>
  );
}
