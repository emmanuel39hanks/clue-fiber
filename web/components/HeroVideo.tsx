"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Full-bleed looping background video. Falls back to the dark gradient behind it when the file is
 * missing or fails, and stays paused on the poster frame for people who prefer reduced motion.
 */
export default function HeroVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      if (query.matches) video.pause();
      else void video.play().catch(() => undefined);
    };
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  if (failed) return null;
  return (
    <video
      ref={ref}
      className="absolute inset-0 h-full w-full object-cover"
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      poster="/hero-poster.jpg"
      aria-hidden="true"
      onError={() => setFailed(true)}
    >
      <source src="/hero.mp4" type="video/mp4" onError={() => setFailed(true)} />
    </video>
  );
}
