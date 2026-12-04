import React, { useEffect, useRef, useState } from 'react';

interface SplashScreenProps {
  onDone: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onDone }) => {
  const [fadingOut, setFadingOut] = useState(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 2000);

    const doneTimer = window.setTimeout(() => {
      onDoneRef.current();
    }, 2400);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, []);

  const dismissNow = () => {
    setFadingOut(true);
    window.setTimeout(() => {
      onDoneRef.current();
    }, 180);
  };

  return (
    <div
      onClick={dismissNow}
      role="region"
      aria-label="Wasif Game Welcome Screen"
      className={`fixed inset-0 z-50 bg-[#091024] flex flex-col items-center justify-center px-6 text-center select-none cursor-pointer transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center max-w-sm w-full">
        <p className="text-sm sm:text-base font-medium tracking-wide text-slate-300 mb-1">
          Welcome
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-50 mb-7 sm:mb-8">
          Wasif Game
        </h1>

        <div className="relative flex items-center justify-center">
          <div
            aria-hidden="true"
            className="absolute inset-0 rounded-3xl bg-amber-400/15 blur-2xl scale-110"
          />
          <img
            src="/icon.svg"
            alt="Wasif Game Logo"
            className="relative w-36 h-36 sm:w-44 sm:h-44 rounded-3xl shadow-[0_18px_45px_rgba(0,0,0,0.55)]"
          />
        </div>

        <p className="mt-7 sm:mt-8 font-display text-base sm:text-lg font-semibold text-amber-300 tracking-wide">
          Play Wasif Game and Enjoy Game
        </p>
      </div>
    </div>
  );
};
