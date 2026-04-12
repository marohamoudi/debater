import React from "react";
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
  Sequence,
  Easing,
} from "remotion";

// ─── Shared helpers ──────────────────────────────────────────────────────────

const useSpring = (frame: number, fps: number, delay = 0) =>
  spring({ frame: frame - delay, fps, config: { damping: 14, stiffness: 120 } });

// ─── Colour palette ──────────────────────────────────────────────────────────
const C = {
  bg: "#0A0A14",
  purple: "#7B2FFF",
  pink: "#FF2F7B",
  yellow: "#FFE03A",
  cyan: "#2FFFFF",
  white: "#FFFFFF",
  darkCard: "#12122A",
};

// ─── Scene 1 · Logo Reveal (0-3s, frames 0-90) ───────────────────────────────
const LogoReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const yalaX = interpolate(frame, [0, 20], [-400, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateRight: "clamp",
  });
  const playX = interpolate(frame, [0, 20], [400, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateRight: "clamp",
  });
  const opacity = interpolate(frame, [0, 10], [0, 1], {
    extrapolateRight: "clamp",
  });
  const dotScale = useSpring(frame, fps, 18);
  const burstOpacity = interpolate(frame, [18, 35, 70, 90], [0, 0.7, 0.4, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at center, #1A0A3A 0%, ${C.bg} 70%)`,
        justifyContent: "center",
        alignItems: "center",
        opacity,
      }}
    >
      {/* Burst rays */}
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            width: 4,
            height: 600,
            background: `linear-gradient(to bottom, ${C.purple}00, ${C.purple}60, ${C.purple}00)`,
            transformOrigin: "center center",
            transform: `rotate(${i * 45}deg)`,
            opacity: burstOpacity,
          }}
        />
      ))}

      {/* Logo */}
      <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
        <span
          style={{
            fontFamily: "Arial Black, sans-serif",
            fontSize: 160,
            fontWeight: 900,
            color: C.white,
            transform: `translateX(${yalaX}px)`,
            letterSpacing: -4,
          }}
        >
          YALA
        </span>
        {/* dot */}
        <div
          style={{
            width: 24,
            height: 24,
            borderRadius: "50%",
            background: C.yellow,
            transform: `scale(${dotScale})`,
            margin: "0 4px",
            marginTop: 12,
            boxShadow: `0 0 30px ${C.yellow}`,
          }}
        />
        <span
          style={{
            fontFamily: "Arial Black, sans-serif",
            fontSize: 160,
            fontWeight: 900,
            color: C.purple,
            transform: `translateX(${playX}px)`,
            letterSpacing: -4,
          }}
        >
          PLAY
        </span>
      </div>

      {/* tagline fade in */}
      <span
        style={{
          position: "absolute",
          bottom: 800,
          fontFamily: "Arial, sans-serif",
          fontSize: 40,
          color: C.white,
          letterSpacing: 8,
          opacity: interpolate(frame, [40, 70], [0, 0.7], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          textTransform: "uppercase",
        }}
      >
        Social · Games · Vibes
      </span>
    </AbsoluteFill>
  );
};

// ─── Scene 2 · Headline (3-5s, frames 90-150) ────────────────────────────────
const Headline: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = useSpring(frame, fps, 5);
  const opacity = interpolate(frame, [0, 15, 50, 60], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: C.bg,
        justifyContent: "center",
        alignItems: "center",
        opacity,
      }}
    >
      <div
        style={{
          textAlign: "center",
          transform: `scale(${interpolate(s, [0, 1], [0.7, 1])})`,
        }}
      >
        <p
          style={{
            fontFamily: "Arial Black, sans-serif",
            fontSize: 72,
            color: C.white,
            margin: 0,
            lineHeight: 1.1,
          }}
        >
          Play together.
        </p>
        <p
          style={{
            fontFamily: "Arial Black, sans-serif",
            fontSize: 72,
            color: C.purple,
            margin: 0,
            lineHeight: 1.1,
          }}
        >
          No downloads.
        </p>
        <p
          style={{
            fontFamily: "Arial Black, sans-serif",
            fontSize: 72,
            color: C.pink,
            margin: 0,
            lineHeight: 1.1,
          }}
        >
          Just fun.
        </p>
      </div>
    </AbsoluteFill>
  );
};

// ─── Feature card component ───────────────────────────────────────────────────
const FeatureScene: React.FC<{
  emoji: string;
  number: string;
  title: string;
  subtitle: string;
  accentColor: string;
  bgGradient: string;
}> = ({ emoji, number, title, subtitle, accentColor, bgGradient }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const s = useSpring(frame, fps, 0);
  const cardY = interpolate(frame, [0, 25], [120, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateRight: "clamp",
  });
  const opacity = interpolate(frame, [0, 15, 90, 110], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const emojiScale = useSpring(frame, fps, 15);

  return (
    <AbsoluteFill
      style={{ background: C.bg, opacity, justifyContent: "center", alignItems: "center" }}
    >
      {/* Background glow */}
      <div
        style={{
          position: "absolute",
          width: 800,
          height: 800,
          borderRadius: "50%",
          background: bgGradient,
          opacity: 0.15,
          transform: `scale(${interpolate(s, [0, 1], [0.5, 1])})`,
        }}
      />

      {/* Card */}
      <div
        style={{
          background: C.darkCard,
          border: `3px solid ${accentColor}40`,
          borderRadius: 48,
          padding: "80px 70px",
          width: 860,
          transform: `translateY(${cardY}px)`,
          boxShadow: `0 40px 120px ${accentColor}20`,
        }}
      >
        {/* Step number */}
        <div
          style={{
            fontFamily: "Arial Black, sans-serif",
            fontSize: 28,
            color: accentColor,
            letterSpacing: 4,
            marginBottom: 32,
            opacity: 0.8,
          }}
        >
          STEP {number}
        </div>

        {/* Emoji */}
        <div
          style={{
            fontSize: 140,
            transform: `scale(${emojiScale})`,
            transformOrigin: "left center",
            marginBottom: 32,
          }}
        >
          {emoji}
        </div>

        {/* Title */}
        <p
          style={{
            fontFamily: "Arial Black, sans-serif",
            fontSize: 80,
            color: C.white,
            margin: 0,
            lineHeight: 1,
            marginBottom: 24,
          }}
        >
          {title}
        </p>

        {/* Subtitle */}
        <p
          style={{
            fontFamily: "Arial, sans-serif",
            fontSize: 40,
            color: `${C.white}99`,
            margin: 0,
            lineHeight: 1.4,
          }}
        >
          {subtitle}
        </p>

        {/* Accent bar */}
        <div
          style={{
            height: 6,
            background: `linear-gradient(to right, ${accentColor}, ${accentColor}00)`,
            borderRadius: 3,
            marginTop: 48,
            width: interpolate(frame, [20, 60], [0, 700], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        />
      </div>
    </AbsoluteFill>
  );
};

// ─── Scene 6 · CTA (17-20s, frames 510-600) ──────────────────────────────────
const CTA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const s = useSpring(frame, fps, 5);
  const opacity = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  const logoScale = useSpring(frame, fps, 0);

  const btnScale = useSpring(frame, fps, 25);
  const btnOpacity = interpolate(frame, [20, 40], [0, 1], { extrapolateRight: "clamp" });

  const pulseOpacity = interpolate(
    frame % 30,
    [0, 15, 30],
    [0.4, 0.9, 0.4],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at center, #1A0A3A 0%, ${C.bg} 70%)`,
        justifyContent: "center",
        alignItems: "center",
        opacity,
      }}
    >
      {/* Animated rings */}
      {[300, 500, 700].map((size, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            width: size,
            height: size,
            borderRadius: "50%",
            border: `2px solid ${C.purple}`,
            opacity:
              interpolate(frame, [i * 8, i * 8 + 20], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }) * 0.2,
            transform: `scale(${interpolate(s, [0, 1], [0.6, 1])})`,
          }}
        />
      ))}

      <div style={{ alignItems: "center", display: "flex", flexDirection: "column", gap: 0 }}>
        {/* Logo wordmark */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            transform: `scale(${interpolate(logoScale, [0, 1], [0.5, 1])})`,
            marginBottom: 60,
          }}
        >
          <span
            style={{
              fontFamily: "Arial Black, sans-serif",
              fontSize: 100,
              fontWeight: 900,
              color: C.white,
            }}
          >
            YALA
          </span>
          <div
            style={{
              width: 16,
              height: 16,
              borderRadius: "50%",
              background: C.yellow,
              margin: "0 4px",
              marginTop: 8,
              boxShadow: `0 0 20px ${C.yellow}`,
            }}
          />
          <span
            style={{
              fontFamily: "Arial Black, sans-serif",
              fontSize: 100,
              fontWeight: 900,
              color: C.purple,
            }}
          >
            PLAY
          </span>
        </div>

        {/* CTA button */}
        <div
          style={{
            background: `linear-gradient(135deg, ${C.purple}, ${C.pink})`,
            borderRadius: 60,
            paddingTop: 36,
            paddingBottom: 36,
            paddingLeft: 80,
            paddingRight: 80,
            transform: `scale(${btnScale})`,
            opacity: btnOpacity,
            boxShadow: `0 20px 80px ${C.purple}60`,
          }}
        >
          <span
            style={{
              fontFamily: "Arial Black, sans-serif",
              fontSize: 52,
              color: C.white,
              letterSpacing: 2,
            }}
          >
            Download Free →
          </span>
        </div>

        {/* Available on */}
        <p
          style={{
            fontFamily: "Arial, sans-serif",
            fontSize: 32,
            color: `${C.white}66`,
            marginTop: 40,
            opacity: btnOpacity,
            letterSpacing: 4,
            textTransform: "uppercase",
          }}
        >
          iOS · Android · Web
        </p>
      </div>
    </AbsoluteFill>
  );
};

// ─── Root composition ─────────────────────────────────────────────────────────
export const YalaPlayDemo: React.FC = () => {
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {/* Scene 1: Logo Reveal (0-90) */}
      <Sequence from={0} durationInFrames={90}>
        <LogoReveal />
      </Sequence>

      {/* Scene 2: Headline (90-150) */}
      <Sequence from={90} durationInFrames={60}>
        <Headline />
      </Sequence>

      {/* Scene 3: Feature – Create (150-270) */}
      <Sequence from={150} durationInFrames={120}>
        <FeatureScene
          emoji="🎮"
          number="01"
          title="CREATE"
          subtitle="Set up a game room in under 10 seconds. No account needed."
          accentColor={C.purple}
          bgGradient={`radial-gradient(circle, ${C.purple}, transparent)`}
        />
      </Sequence>

      {/* Scene 4: Feature – Invite (270-390) */}
      <Sequence from={270} durationInFrames={120}>
        <FeatureScene
          emoji="👥"
          number="02"
          title="INVITE"
          subtitle="Send a link. Your crew joins instantly from any device."
          accentColor={C.pink}
          bgGradient={`radial-gradient(circle, ${C.pink}, transparent)`}
        />
      </Sequence>

      {/* Scene 5: Feature – Play (390-510) */}
      <Sequence from={390} durationInFrames={120}>
        <FeatureScene
          emoji="⚡"
          number="03"
          title="PLAY"
          subtitle="100+ games. Zero downloads. Infinite fun."
          accentColor={C.yellow}
          bgGradient={`radial-gradient(circle, ${C.yellow}, transparent)`}
        />
      </Sequence>

      {/* Scene 6: CTA (510-600) */}
      <Sequence from={510} durationInFrames={90}>
        <CTA />
      </Sequence>
    </AbsoluteFill>
  );
};
