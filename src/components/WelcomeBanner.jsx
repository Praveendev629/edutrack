import React from 'react';

export default function WelcomeBanner({ teacher }) {
  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#064526] via-[#0B542F] to-[#11693B] px-6 py-6 text-white shadow-md sm:px-8 sm:py-7">
      {/* Subtle decorative golden waves matching reference */}
      <svg
        className="pointer-events-none absolute right-0 bottom-0 h-full w-2/3 opacity-25"
        viewBox="0 0 600 200"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          d="M120 200 C240 120, 380 180, 600 60"
          stroke="#D9A52B"
          strokeWidth="3"
        />
        <path
          d="M200 200 C320 140, 440 190, 600 100"
          stroke="#D9A52B"
          strokeWidth="1.8"
        />
      </svg>

      <div className="relative z-10 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
        <div className="max-w-xl">
          <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Welcome Back, {teacher?.name || 'Dr. T. Kumar'}!
          </h1>
          <p className="mt-1.5 font-display text-base font-bold text-[#E6B840] sm:text-lg">
            Track. Analyze. Personalize.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-white/85">
            Get insights into your students&apos; performance and provide personalized learning support.
          </p>
        </div>

        {/* Official SIET Logo Asset + College Name aligned cleanly */}
        <div className="flex shrink-0 items-center justify-center gap-4 self-center sm:self-auto">
          <img
            src="/logo.png"
            alt="SIET Official Logo"
            className="h-28 w-auto max-w-[165px] object-contain drop-shadow-lg transition-transform duration-300 ease-out hover:scale-[1.03] sm:h-32"
          />
          <div className="border-l border-white/25 pl-4 text-left">
            <p className="font-display text-sm font-bold tracking-wide text-[#E6B840] sm:text-base">
              Sri Shakthi
            </p>
            <p className="mt-0.5 text-xs leading-snug text-white/95 sm:text-[13px]">
              Institute of Engineering
              <br />
              and Technology
            </p>
            <p className="mt-0.5 text-[10.5px] font-semibold uppercase tracking-widest text-white/75">
              COIMBATORE
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
