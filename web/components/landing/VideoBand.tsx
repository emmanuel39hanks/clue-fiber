"use client";

import { useEffect, useRef, useState } from "react";
import { media } from "@/lib/assets";
import { useReducedMotion } from "@/lib/useReducedMotion";

/**
 * A rounded, full-width video that plays only while it is on screen. Visitors who prefer less motion see the still
 * frame, and if the video can't be loaded the soft gradient shows behind the caption instead of a broken player.
 */
export default function VideoBand({ caption }: { caption: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video || reduced || failed) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void video.play().catch(() => undefined);
        else video.pause();
      },
      { threshold: 0.35 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [reduced, failed]);

  return (
    <figure
      className="relative mx-auto aspect-[16/9] w-full max-w-[1200px] overflow-hidden rounded-[28px] bg-[#e9e6ff] bg-cover bg-center"
      style={{ backgroundImage: `url(${media.textureWebp})` }}
    >
      {!failed && (
        <video
          ref={ref}
          muted
          loop
          playsInline
          preload="none"
          poster={media.videoPoster}
          aria-label="Footage of a small apartment building"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        >
          <source media="(min-width:1600px)" src={media.video1440} type="video/mp4" />
          <source src={media.video1080} type="video/mp4" onError={() => setFailed(true)} />
        </video>
      )}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" />
      <figcaption className="absolute bottom-5 left-6 max-w-[80%] font-display text-[22px] font-medium leading-tight tracking-[-0.02em] text-white md:bottom-8 md:left-10 md:text-[34px]">
        {caption}
      </figcaption>
    </figure>
  );
}
