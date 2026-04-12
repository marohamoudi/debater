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

// ─── Brand palette (extracted from yallaplay-theta.vercel.app) ───────────────
const C = {
  bg: "#050505",
  green: "#22C55E",
  greenDark: "#15803D",
  greenGlow: "#22C55E40",
  gold: "#EAB308",
  white: "#FFFFFF",
  gray: "#9CA3AF",
  card: "#0D1A0D",
  cardBorder: "#1A3A1A",
  pitchLine: "#22C55E18",
};

const useSpr = (frame: number, fps: number, delay = 0) =>
  spring({ frame: frame - delay, fps, config: { damping: 12, stiffness: 100 } });

// ─── Football pitch lines background ────────────────────────────────────────
const PitchBG: React.FC<{ opacity?: number }> = ({ opacity = 0.08 }) => (
  <>
    {/* Center circle */}
    <div
      style={{
        position: "absolute",
        width: 500,
        height: 500,
        borderRadius: "50%",
        border: `2px solid ${C.green}`,
        opacity,
        top: "50%",
        left: "50%",
        transform: "translate(-50%, -50%)",
      }}
    />
    {/* Center line */}
    <div
      style={{
        position: "absolute",
        width: "100%",
        height: 2,
        background: C.green,
        opacity,
        top: "50%",
      }}
    />
    {/* Corner arcs */}
    {[
      { top: -40, left: -40 },
      { top: -40, right: -40 },
      { bottom: -40, left: -40 },
      { bottom: -40, right: -40 },
    ].map((pos, i) => (
      <div
        key={i}
        style={{
          position: "absolute",
          width: 80,
          height: 80,
          borderRadius: "50%",
          border: `2px solid ${C.green}`,
          opacity: opacity * 0.6,
          ...pos,
        }}
      />
    ))}
  </>
);

// ─── Scene 1 · Logo Reveal (0–75 frames / 0–2.5s) ──────────────────────────
const LogoReveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const yallaX = interpolate(frame, [5, 25], [-500, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const playX = interpolate(frame, [12, 32], [500, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeIn = interpolate(frame, [0, 15], [0, 1], { extrapolateRight: "clamp" });

  const glowPulse = interpolate(frame, [30, 50], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const taglineOp = interpolate(frame, [40, 60], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const pitchOp = interpolate(frame, [0, 30], [0, 0.06], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at 50% 60%, #0A1A0A 0%, ${C.bg} 70%)`,
        justifyContent: "center",
        alignItems: "center",
        opacity: fadeIn,
      }}
    >
      <PitchBG opacity={pitchOp} />

      {/* Green glow behind logo */}
      <div
        style={{
          position: "absolute",
          width: 600,
          height: 300,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${C.green}30, transparent)`,
          opacity: glowPulse * 0.5,
          filter: "blur(60px)",
        }}
      />

      {/* Logo */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
          <span
            style={{
              fontFamily: "Arial Black, sans-serif",
              fontSize: 140,
              fontWeight: 900,
              color: C.green,
              transform: `translateX(${yallaX}px)`,
              letterSpacing: -2,
            }}
          >
            Yalla
          </span>
          <span
            style={{
              fontFamily: "Arial Black, sans-serif",
              fontSize: 140,
              fontWeight: 900,
              color: C.gold,
              transform: `translateX(${playX}px)`,
              letterSpacing: -2,
            }}
          >
            Play
          </span>
        </div>

        {/* Location badge */}
        <div
          style={{
            opacity: taglineOp,
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: C.green,
              boxShadow: `0 0 12px ${C.green}`,
            }}
          />
          <span
            style={{
              fontFamily: "Arial, sans-serif",
              fontSize: 36,
              color: C.gray,
              letterSpacing: 6,
              textTransform: "uppercase",
            }}
          >
            Abu Dhabi, UAE
          </span>
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: C.green,
              boxShadow: `0 0 12px ${C.green}`,
            }}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ─── Scene 2 · BOOK. PLAY. REPEAT. (75–150 / 2.5–5s) ───────────────────────
const BookPlayRepeat: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const words = [
    { text: "BOOK.", color: C.white, delay: 0 },
    { text: "PLAY.", color: C.green, delay: 8 },
    { text: "REPEAT.", color: C.green, delay: 16 },
  ];

  const subtitleOp = interpolate(frame, [30, 45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const fadeOut = interpolate(frame, [60, 75], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: C.bg,
        justifyContent: "center",
        alignItems: "center",
        opacity: fadeOut,
      }}
    >
      <PitchBG opacity={0.04} />

      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", paddingLeft: 100, paddingRight: 100 }}>
        {words.map(({ text, color, delay }, i) => {
          const s = useSpr(frame, fps, delay);
          const scale = interpolate(s, [0, 1], [1.4, 1]);
          const op = interpolate(s, [0, 1], [0, 1]);
          const x = interpolate(s, [0, 1], [-60, 0]);
          return (
            <p
              key={i}
              style={{
                fontFamily: "Arial Black, sans-serif",
                fontSize: 150,
                fontWeight: 900,
                color,
                margin: 0,
                lineHeight: 1.05,
                transform: `scale(${scale}) translateX(${x}px)`,
                opacity: op,
              }}
            >
              {text}
            </p>
          );
        })}

        {/* Subtitle */}
        <div style={{ marginTop: 40, opacity: subtitleOp }}>
          <p
            style={{
              fontFamily: "Arial, sans-serif",
              fontSize: 42,
              color: C.gray,
              margin: 0,
              lineHeight: 1.4,
            }}
          >
            Abu Dhabi football.
          </p>
          <p
            style={{
              fontFamily: "Arial, sans-serif",
              fontSize: 42,
              color: C.green,
              margin: 0,
              lineHeight: 1.4,
              fontStyle: "italic",
            }}
          >
            Simplified.
          </p>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ─── Feature slide with app mockup ───────────────────────────────────────────
const FeatureSlide: React.FC<{
  step: string;
  title: string;
  subtitle: string;
  icon: string;
  mockupContent: React.ReactNode;
}> = ({ step, title, subtitle, icon, mockupContent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const s = useSpr(frame, fps, 0);
  const cardY = interpolate(frame, [0, 20], [80, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const opacity = interpolate(frame, [0, 12, 95, 115], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const iconScale = useSpr(frame, fps, 10);
  const mockupOp = interpolate(frame, [15, 35], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const mockupY = interpolate(frame, [15, 35], [40, 0], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const barWidth = interpolate(frame, [20, 70], [0, 800], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: C.bg,
        opacity,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      {/* Background glow */}
      <div
        style={{
          position: "absolute",
          width: 700,
          height: 700,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${C.green}15, transparent)`,
          transform: `scale(${interpolate(s, [0, 1], [0.5, 1])})`,
        }}
      />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          width: 920,
          transform: `translateY(${cardY}px)`,
        }}
      >
        {/* Step badge */}
        <div
          style={{
            background: `${C.green}15`,
            border: `1px solid ${C.green}40`,
            borderRadius: 40,
            paddingTop: 8,
            paddingBottom: 8,
            paddingLeft: 28,
            paddingRight: 28,
            marginBottom: 30,
          }}
        >
          <span
            style={{
              fontFamily: "Arial, sans-serif",
              fontSize: 24,
              color: C.green,
              letterSpacing: 4,
              fontWeight: 700,
            }}
          >
            {step}
          </span>
        </div>

        {/* Icon */}
        <div
          style={{
            fontSize: 100,
            transform: `scale(${iconScale})`,
            marginBottom: 20,
          }}
        >
          {icon}
        </div>

        {/* Title */}
        <p
          style={{
            fontFamily: "Arial Black, sans-serif",
            fontSize: 90,
            color: C.white,
            margin: 0,
            lineHeight: 1,
            textAlign: "center",
            marginBottom: 16,
          }}
        >
          {title}
        </p>

        {/* Subtitle */}
        <p
          style={{
            fontFamily: "Arial, sans-serif",
            fontSize: 38,
            color: C.gray,
            margin: 0,
            lineHeight: 1.4,
            textAlign: "center",
            marginBottom: 40,
          }}
        >
          {subtitle}
        </p>

        {/* Green accent bar */}
        <div
          style={{
            height: 4,
            background: `linear-gradient(to right, ${C.green}, ${C.green}00)`,
            borderRadius: 2,
            width: barWidth,
            marginBottom: 40,
          }}
        />

        {/* App mockup card */}
        <div
          style={{
            opacity: mockupOp,
            transform: `translateY(${mockupY}px)`,
            background: C.card,
            border: `1px solid ${C.cardBorder}`,
            borderRadius: 32,
            padding: 40,
            width: 860,
            boxShadow: `0 30px 80px #00000080, 0 0 60px ${C.greenGlow}`,
          }}
        >
          {mockupContent}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ─── Mockup: Booking screen ──────────────────────────────────────────────────
const BookingMockup: React.FC = () => (
  <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
    {/* Header */}
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <span style={{ fontFamily: "Arial Black, sans-serif", fontSize: 28, color: C.green }}>
        Yalla Play
      </span>
      <div style={{ display: "flex", gap: 8 }}>
        {["Home", "Booking", "Players"].map((t) => (
          <span
            key={t}
            style={{
              fontFamily: "Arial, sans-serif",
              fontSize: 18,
              color: C.gray,
              padding: "6px 12px",
            }}
          >
            {t}
          </span>
        ))}
      </div>
    </div>

    {/* Hero text */}
    <p
      style={{
        fontFamily: "Arial Black, sans-serif",
        fontSize: 32,
        color: C.white,
        margin: 0,
        lineHeight: 1.2,
        marginTop: 16,
      }}
    >
      Book Football Games{"\n"}
      <span style={{ color: C.green }}>Instantly in Abu Dhabi</span>
    </p>

    {/* Buttons */}
    <div
      style={{
        background: C.green,
        borderRadius: 16,
        padding: "18px 0",
        textAlign: "center",
        marginTop: 16,
      }}
    >
      <span style={{ fontFamily: "Arial, sans-serif", fontSize: 22, color: C.bg, fontWeight: 700 }}>
        Book a Game
      </span>
    </div>
    <div
      style={{
        background: "transparent",
        border: `1px solid ${C.cardBorder}`,
        borderRadius: 16,
        padding: "18px 0",
        textAlign: "center",
      }}
    >
      <span style={{ fontFamily: "Arial, sans-serif", fontSize: 22, color: C.white, fontWeight: 600 }}>
        Find Players Near You
      </span>
    </div>
  </div>
);

// ─── Mockup: Matchmaking ─────────────────────────────────────────────────────
const MatchMockup: React.FC = () => (
  <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
    <p style={{ fontFamily: "Arial Black, sans-serif", fontSize: 26, color: C.white, margin: 0 }}>
      Smart Matchmaking
    </p>
    {["Solo Player", "Bring Your Team", "Join Open Match"].map((label, i) => (
      <div
        key={label}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 16,
          background: i === 0 ? `${C.green}15` : "transparent",
          border: `1px solid ${i === 0 ? C.green + "50" : C.cardBorder}`,
          borderRadius: 16,
          padding: "16px 24px",
        }}
      >
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            background: i === 0 ? C.green : C.cardBorder,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 20 }}>{["1", "5", "?"][i]}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontFamily: "Arial, sans-serif", fontSize: 22, color: C.white, fontWeight: 600 }}>
            {label}
          </span>
          <span style={{ fontFamily: "Arial, sans-serif", fontSize: 16, color: C.gray }}>
            {["Get matched instantly", "Book a private pitch", "Fill empty spots"][i]}
          </span>
        </div>
      </div>
    ))}
  </div>
);

// ─── Mockup: Leaderboard ─────────────────────────────────────────────────────
const LeaderboardMockup: React.FC = () => {
  const players = [
    { name: "Ahmed A.", gk: 9, rating: "9.00", top: true },
    { name: "Ahmad G.", gk: 8, rating: "8.50", top: false },
    { name: "Youssef M.", gk: 8, rating: "8.20", top: false },
  ];
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <p style={{ fontFamily: "Arial Black, sans-serif", fontSize: 26, color: C.white, margin: 0 }}>
        Leaderboard
      </p>
      <p style={{ fontFamily: "Arial, sans-serif", fontSize: 16, color: C.gray, margin: 0 }}>
        Top performers across Abu Dhabi&apos;s pitches
      </p>
      {/* Table header */}
      <div style={{ display: "flex", gap: 0, borderBottom: `1px solid ${C.cardBorder}`, paddingBottom: 10 }}>
        <span style={{ flex: 0.5, fontFamily: "Arial, sans-serif", fontSize: 16, color: C.gray }}>#</span>
        <span style={{ flex: 2, fontFamily: "Arial, sans-serif", fontSize: 16, color: C.gray }}>PLAYER</span>
        <span style={{ flex: 1, fontFamily: "Arial, sans-serif", fontSize: 16, color: C.gray, textAlign: "center" }}>G/K</span>
        <span style={{ flex: 1, fontFamily: "Arial, sans-serif", fontSize: 16, color: C.gray, textAlign: "right" }}>RATIO</span>
      </div>
      {players.map((p, i) => (
        <div
          key={p.name}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 0,
            paddingTop: 8,
            paddingBottom: 8,
          }}
        >
          <span style={{ flex: 0.5, fontFamily: "Arial, sans-serif", fontSize: 20, color: C.gray }}>
            {i + 1}
          </span>
          <div style={{ flex: 2, display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: [C.green, "#3B82F6", "#EAB308"][i],
                opacity: 0.8,
              }}
            />
            <span style={{ fontFamily: "Arial, sans-serif", fontSize: 20, color: C.white }}>
              {p.name}
            </span>
          </div>
          <span style={{ flex: 1, fontFamily: "Arial, sans-serif", fontSize: 20, color: C.white, textAlign: "center" }}>
            {p.gk}
          </span>
          <div style={{ flex: 1, display: "flex", justifyContent: "flex-end" }}>
            <div
              style={{
                background: p.top ? C.green : `${C.green}30`,
                borderRadius: 8,
                padding: "4px 14px",
              }}
            >
              <span
                style={{
                  fontFamily: "Arial, sans-serif",
                  fontSize: 18,
                  color: p.top ? C.bg : C.green,
                  fontWeight: 700,
                }}
              >
                {p.rating}
              </span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

// ─── Scene 6 · CTA (510–600 / 17–20s) ───────────────────────────────────────
const CTAScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const fadeIn = interpolate(frame, [0, 20], [0, 1], { extrapolateRight: "clamp" });
  const logoScale = useSpr(frame, fps, 0);
  const btnScale = useSpr(frame, fps, 20);
  const btnOp = interpolate(frame, [18, 35], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const badgeOp = interpolate(frame, [30, 50], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(ellipse at 50% 60%, #0A1A0A 0%, ${C.bg} 70%)`,
        justifyContent: "center",
        alignItems: "center",
        opacity: fadeIn,
      }}
    >
      <PitchBG opacity={0.05} />

      {/* Glow rings */}
      {[350, 550, 750].map((size, i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            width: size,
            height: size,
            borderRadius: "50%",
            border: `1.5px solid ${C.green}`,
            opacity: 0.08 + i * 0.02,
          }}
        />
      ))}

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        {/* Logo */}
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 16,
            transform: `scale(${interpolate(logoScale, [0, 1], [0.5, 1])})`,
            marginBottom: 50,
          }}
        >
          <span
            style={{
              fontFamily: "Arial Black, sans-serif",
              fontSize: 110,
              fontWeight: 900,
              color: C.green,
            }}
          >
            Yalla
          </span>
          <span
            style={{
              fontFamily: "Arial Black, sans-serif",
              fontSize: 110,
              fontWeight: 900,
              color: C.gold,
            }}
          >
            Play
          </span>
        </div>

        {/* CTA button */}
        <div
          style={{
            background: C.green,
            borderRadius: 60,
            paddingTop: 34,
            paddingBottom: 34,
            paddingLeft: 80,
            paddingRight: 80,
            transform: `scale(${btnScale})`,
            opacity: btnOp,
            boxShadow: `0 20px 80px ${C.greenGlow}, 0 0 40px ${C.green}30`,
          }}
        >
          <span
            style={{
              fontFamily: "Arial Black, sans-serif",
              fontSize: 48,
              color: C.bg,
              letterSpacing: 2,
            }}
          >
            PLAY TONIGHT →
          </span>
        </div>

        {/* Badge: #1 */}
        <div
          style={{
            marginTop: 50,
            opacity: badgeOp,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 8,
          }}
        >
          <span
            style={{
              fontFamily: "Arial Black, sans-serif",
              fontSize: 64,
              color: C.green,
            }}
          >
            #1
          </span>
          <span
            style={{
              fontFamily: "Arial, sans-serif",
              fontSize: 26,
              color: C.gray,
              letterSpacing: 4,
              textTransform: "uppercase",
            }}
          >
            Football Booking Platform
          </span>
          <span
            style={{
              fontFamily: "Arial, sans-serif",
              fontSize: 22,
              color: C.gray,
              letterSpacing: 3,
              textTransform: "uppercase",
              opacity: 0.6,
            }}
          >
            Abu Dhabi · UAE
          </span>
        </div>

        {/* Platform links */}
        <p
          style={{
            fontFamily: "Arial, sans-serif",
            fontSize: 28,
            color: `${C.white}50`,
            marginTop: 50,
            opacity: badgeOp,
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
      {/* Scene 1: Logo Reveal (0–75) */}
      <Sequence from={0} durationInFrames={75}>
        <LogoReveal />
      </Sequence>

      {/* Scene 2: BOOK. PLAY. REPEAT. (75–150) */}
      <Sequence from={75} durationInFrames={75}>
        <BookPlayRepeat />
      </Sequence>

      {/* Scene 3: Feature – BOOK (150–270) */}
      <Sequence from={150} durationInFrames={120}>
        <FeatureSlide
          step="STEP 01"
          icon="⚽"
          title="BOOK"
          subtitle="Pick a premium pitch and lock in your game in seconds."
          mockupContent={<BookingMockup />}
        />
      </Sequence>

      {/* Scene 4: Feature – MATCH (270–390) */}
      <Sequence from={270} durationInFrames={120}>
        <FeatureSlide
          step="STEP 02"
          icon="👥"
          title="MATCH"
          subtitle="Join solo or bring your squad. Smart matchmaking handles the rest."
          mockupContent={<MatchMockup />}
        />
      </Sequence>

      {/* Scene 5: Feature – COMPETE (390–510) */}
      <Sequence from={390} durationInFrames={120}>
        <FeatureSlide
          step="STEP 03"
          icon="🏆"
          title="COMPETE"
          subtitle="Track your stats and top the Abu Dhabi leaderboard."
          mockupContent={<LeaderboardMockup />}
        />
      </Sequence>

      {/* Scene 6: CTA (510–600) */}
      <Sequence from={510} durationInFrames={90}>
        <CTAScene />
      </Sequence>
    </AbsoluteFill>
  );
};
