import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { Audio } from '@remotion/media';
import {
  COLORS,
  FONTS,
  SCENES,
  TOTAL_FRAMES,
  GITHUB_DISPLAY,
} from './theme.js';

const CLAMP = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

const reveal = (frame, start = 0, duration = 20, distance = 26) => {
  const progress = interpolate(frame, [start, start + duration], [0, 1], {
    ...CLAMP,
    easing: EASE_OUT,
  });
  return {
    opacity: progress,
    translate: `0px ${(1 - progress) * distance}px`,
  };
};

const PARTICLES = Array.from({ length: 32 }, (_, index) => {
  const a = (Math.sin((index + 1) * 12.9898) * 43758.5453) % 1;
  const b = (Math.sin((index + 1) * 78.233) * 24634.6345) % 1;
  const c = (Math.sin((index + 1) * 4.557) * 18293.417) % 1;
  return {
    x: ((a + 1) % 1) * 1920,
    y: ((b + 1) % 1) * 1120,
    size: 1.6 + ((c + 1) % 1) * 3.2,
    speed: 0.012 + ((b + 1) % 1) * 0.032,
    gold: index % 4 === 0,
    phase: ((c + 1) % 1) * Math.PI * 2,
    time: 0,
    frameSpeed: 1,
  };
});

const Background = () => {
  const frame = useCurrentFrame();
  const particles = PARTICLES.map((particle) => ({
    ...particle,
    time: frame / 30,
    frameSpeed: frame,
  }));
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          inset: '-120px',
          backgroundImage:
            'linear-gradient(rgba(111,232,207,0.065) 1px, transparent 1px), linear-gradient(90deg, rgba(111,232,207,0.065) 1px, transparent 1px)',
          backgroundSize: '96px 96px',
          translate: `${-(frame * 0.055) % 96}px ${(frame * 0.028) % 96}px`,
          maskImage: 'radial-gradient(ellipse at 50% 46%, black 0%, transparent 76%)',
          WebkitMaskImage: 'radial-gradient(ellipse at 50% 46%, black 0%, transparent 76%)',
          opacity: 0.9,
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 1100,
          height: 1100,
          left: -300,
          top: -370,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(38, 143, 123, 0.34), transparent 64%)',
          filter: 'blur(12px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: 1100,
          height: 1100,
          right: -320,
          bottom: -500,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(151, 108, 36, 0.26), transparent 64%)',
          filter: 'blur(14px)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: -250,
          top: 100,
          width: 940,
          height: 940,
          borderRadius: '50%',
          border: '1px solid rgba(111,232,207,0.1)',
          translate: `0px ${Math.sin(frame / 95) * 20}px`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          right: -150,
          top: 210,
          width: 680,
          height: 680,
          borderRadius: '50%',
          border: '1px dashed rgba(255,210,122,0.08)',
          rotate: `${frame * 0.015}deg`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'linear-gradient(180deg, rgba(2,10,9,0.44) 0%, transparent 23%, transparent 72%, rgba(2,8,7,0.56) 100%)',
        }}
      />
      <AbsoluteFill style={{ pointerEvents: 'none' }}>
        {particles.map((particle, index) => (
          <span
            key={index}
            style={{
              position: 'absolute',
              left: particle.x + Math.sin(particle.phase + particle.time * 1.2) * 16,
              top: ((particle.y - particle.frameSpeed * particle.speed + 1120) % 1120) - 20,
              width: particle.size,
              height: particle.size,
              borderRadius: '50%',
              background: particle.gold ? COLORS.gold : COLORS.mint,
              opacity: 0.12 + 0.18 * (0.5 + 0.5 * Math.sin(particle.phase + particle.time * 1.8)),
              boxShadow: `0 0 ${particle.size * 4}px ${particle.gold ? COLORS.gold : COLORS.mint}`,
            }}
          />
        ))}
      </AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.018) 0px, rgba(255,255,255,0.018) 1px, transparent 1px, transparent 4px)',
          opacity: 0.42,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(ellipse at center, transparent 46%, rgba(0,0,0,0.58) 100%)',
        }}
      />
    </AbsoluteFill>
  );
};

const BrandMark = ({ small = false }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: small ? 12 : 16 }}>
    <div
      style={{
        width: small ? 50 : 58,
        height: small ? 50 : 58,
        border: `1px solid ${COLORS.lineStrong}`,
        background: 'rgba(5, 26, 22, 0.64)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: COLORS.mint,
        fontFamily: FONTS.mono,
        lineHeight: 1,
        letterSpacing: '0.06em',
      }}
    >
      <span style={{ fontSize: small ? 16 : 18, fontWeight: 700 }}>SP</span>
      <span style={{ fontSize: small ? 10 : 11, marginTop: 4, color: COLORS.muted }}>REG</span>
    </div>
    <div>
      <div style={{ fontSize: small ? 20 : 24, fontWeight: 700, color: COLORS.inkSoft, letterSpacing: '0.08em' }}>
        卫戍协议 · 规程
      </div>
      <div style={{ marginTop: 5, fontSize: small ? 11 : 13, color: COLORS.mintDim, fontFamily: FONTS.mono, letterSpacing: '0.18em' }}>
        STRONGHOLD PROTOCOL
      </div>
    </div>
  </div>
);

const Hud = () => {
  const frame = useCurrentFrame();
  const brandOpacity = interpolate(frame, [120, 160], [0, 1], CLAMP);
  const progress = interpolate(frame, [0, TOTAL_FRAMES - 1], [0, 1], CLAMP);
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', fontFamily: FONTS.sans, color: COLORS.ink }}>
      <div style={{ position: 'absolute', left: 78, top: 48, opacity: brandOpacity }}>
        <BrandMark />
      </div>
      <div
        style={{
          position: 'absolute',
          right: 84,
          top: 68,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          opacity: 0.72,
          fontFamily: FONTS.mono,
          fontSize: 15,
          color: COLORS.muted,
          letterSpacing: '0.14em',
        }}
      >
        <span style={{ width: 7, height: 7, background: COLORS.mint, display: 'inline-block' }} />
        STRONGHOLD PROTOCOL / SEQUENCE I
      </div>
      <div
        style={{
          position: 'absolute',
          left: 82,
          right: 82,
          bottom: 30,
          display: 'flex',
          alignItems: 'center',
          gap: 17,
          fontFamily: FONTS.mono,
          fontSize: 13,
          color: COLORS.dim,
          letterSpacing: '0.12em',
        }}
      >
        <span>PROMO 2026</span>
        <div style={{ flex: 1, height: 2, background: 'rgba(111,232,207,0.14)' }}>
          <div
            style={{
              width: `${progress * 100}%`,
              height: '100%',
              background: `linear-gradient(90deg, ${COLORS.mintDim}, ${COLORS.mint}, ${COLORS.gold})`,
              boxShadow: `0 0 12px ${COLORS.mint}55`,
            }}
          />
        </div>
        <span>SINGLE-FILE OFFLINE</span>
      </div>
    </AbsoluteFill>
  );
};

const SceneShell = ({ children }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 14], [0, 1], CLAMP);
  const translate = interpolate(frame, [0, 22], ['0px 22px', '0px 0px'], {
    ...CLAMP,
    easing: EASE_OUT,
  });
  return <AbsoluteFill style={{ opacity, translate }}>{children}</AbsoluteFill>;
};

const Eyebrow = ({ number, label, color = COLORS.mint }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 22 }}>
    <span style={{ fontFamily: FONTS.mono, fontSize: 22, fontWeight: 700, color, letterSpacing: '0.18em' }}>
      {number}
    </span>
    <span style={{ width: 48, height: 1, background: color, opacity: 0.65 }} />
    <span style={{ fontFamily: FONTS.mono, fontSize: 20, color: COLORS.muted, letterSpacing: '0.17em' }}>
      {label}
    </span>
  </div>
);

const Pill = ({ children, tone = 'mint', style = {} }) => {
  const color = tone === 'gold' ? COLORS.gold : tone === 'muted' ? COLORS.muted : COLORS.mint;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '10px 18px',
        border: `1px solid ${tone === 'gold' ? 'rgba(255,210,122,0.3)' : 'rgba(111,232,207,0.24)'}`,
        background: tone === 'gold' ? 'rgba(255,210,122,0.06)' : 'rgba(5, 28, 23, 0.58)',
        color,
        fontSize: 25,
        lineHeight: 1,
        letterSpacing: '0.02em',
        ...style,
      }}
    >
      {children}
    </span>
  );
};

const BrowserFrame = ({
  src,
  title,
  style = {},
  imageStyle = {},
  imageScale = 1,
  imageTranslate = '0px 0px',
  glow = COLORS.mint,
  rotate = '-0.8deg',
}) => (
  <div
    style={{
      position: 'absolute',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden',
      border: `1px solid ${COLORS.line}`,
      borderRadius: 16,
      background: COLORS.panel,
      boxShadow: `0 34px 90px rgba(0,0,0,0.52), 0 0 80px ${glow}18`,
      rotate,
      ...style,
    }}
  >
    <div
      style={{
        height: 44,
        flex: '0 0 44px',
        display: 'flex',
        alignItems: 'center',
        gap: 9,
        padding: '0 16px',
        borderBottom: '1px solid rgba(111,232,207,0.12)',
        background: 'rgba(2, 15, 12, 0.94)',
      }}
    >
      {[COLORS.red, COLORS.gold, COLORS.mint].map((color, index) => (
        <span
          key={index}
          style={{ width: 9, height: 9, borderRadius: '50%', background: color, opacity: 0.76 }}
        />
      ))}
      <span
        style={{
          marginLeft: 10,
          fontFamily: FONTS.mono,
          fontSize: 17,
          color: COLORS.muted,
          letterSpacing: '0.06em',
        }}
      >
        {title}
      </span>
      <span
        style={{
          marginLeft: 'auto',
          fontFamily: FONTS.mono,
          fontSize: 12,
          color: COLORS.dim,
          letterSpacing: '0.1em',
        }}
      >
        OFFLINE
      </span>
    </div>
    <div style={{ position: 'relative', flex: 1, overflow: 'hidden', background: COLORS.bgDeep }}>
      <Img
        src={staticFile(src)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center top',
          scale: imageScale,
          translate: imageTranslate,
          ...imageStyle,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(4,18,15,0.02), rgba(2,9,8,0.18))',
        }}
      />
    </div>
  </div>
);

const StatBlock = ({ value, label, accent = COLORS.mint, delay = 0, frame }) => (
  <div style={{ ...reveal(frame, delay, 20, 16), minWidth: 230 }}>
    <div
      style={{
        fontFamily: FONTS.mono,
        fontSize: 64,
        fontWeight: 700,
        lineHeight: 1,
        color: accent,
        letterSpacing: '-0.04em',
      }}
    >
      {value}
    </div>
    <div style={{ marginTop: 12, fontSize: 26, color: COLORS.muted }}>{label}</div>
  </div>
);

const RuleLine = ({ children, accent = COLORS.mint, style = {} }) => (
  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, fontSize: 34, lineHeight: 1.38, color: COLORS.inkSoft, ...style }}>
    <span style={{ width: 10, height: 10, marginTop: 17, background: accent, boxShadow: `0 0 16px ${accent}66`, flex: '0 0 10px' }} />
    <span>{children}</span>
  </div>
);

const SceneTitle = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const titleSpring = spring({
    frame: frame - 16,
    fps,
    config: { damping: 18, mass: 0.9, stiffness: 90 },
  });
  const titleOpacity = interpolate(frame, [12, 28], [0, 1], CLAMP);
  const titleTranslate = interpolate(titleSpring, [0, 1], [70, 0]);
  const lineWidth = interpolate(frame, [45, 90], [0, 640], {
    ...CLAMP,
    easing: EASE_OUT,
  });
  const bigFiveOpacity = interpolate(frame, [0, 40], [0, 1], CLAMP);

  return (
    <SceneShell>
      <AbsoluteFill style={{ fontFamily: FONTS.sans, color: COLORS.ink }}>
        <div
          style={{
            position: 'absolute',
            right: 18,
            bottom: 70,
            fontFamily: FONTS.mono,
            fontSize: 620,
            fontWeight: 900,
            lineHeight: 0.78,
            letterSpacing: '-0.1em',
            color: 'rgba(111,232,207,0.035)',
            rotate: '-7deg',
            opacity: bigFiveOpacity,
            userSelect: 'none',
          }}
        >
          5+5
        </div>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            paddingTop: 30,
          }}
        >
          <div style={{ ...reveal(frame, 0, 20, 16), display: 'flex', alignItems: 'center', gap: 15, marginBottom: 28 }}>
            <span style={{ width: 44, height: 1, background: COLORS.mint, opacity: 0.7 }} />
            <span style={{ fontFamily: FONTS.mono, fontSize: 22, color: COLORS.mint, letterSpacing: '0.2em' }}>
              ARKNIGHTS · STRONGHOLD PROTOCOL
            </span>
            <span style={{ width: 44, height: 1, background: COLORS.mint, opacity: 0.7 }} />
          </div>
          <div style={{ ...reveal(frame, 7, 22, 20), fontFamily: FONTS.sans, fontSize: 68, color: COLORS.inkSoft, letterSpacing: '0.2em', fontWeight: 600 }}>
            卫戍协议 · 规程
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'center',
              gap: 24,
              marginTop: 14,
              opacity: titleOpacity,
              translate: `0px ${titleTranslate}px`,
              scale: interpolate(titleSpring, [0, 1], [0.92, 1]),
              transformOrigin: 'center center',
            }}
          >
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 160,
                fontWeight: 800,
                lineHeight: 1,
                color: COLORS.mint,
                letterSpacing: '-0.07em',
                textShadow: `0 0 45px rgba(111,232,207,0.26)`,
              }}
            >
              BAN
            </span>
            <span
              style={{
                fontSize: 144,
                fontWeight: 900,
                lineHeight: 1,
                color: COLORS.ink,
                letterSpacing: '0.015em',
                textShadow: '0 10px 40px rgba(0,0,0,0.45)',
              }}
            >
              位模拟器
            </span>
          </div>
          <div style={{ width: lineWidth, height: 3, marginTop: 34, background: `linear-gradient(90deg, transparent, ${COLORS.mint}, ${COLORS.gold}, transparent)`, boxShadow: `0 0 18px ${COLORS.mint}55` }} />
          <div style={{ ...reveal(frame, 58, 22, 22), marginTop: 27, fontSize: 44, color: COLORS.inkSoft, letterSpacing: '0.04em' }}>
            5 + 5 ban 位，求解最优阵容
          </div>
          <div style={{ ...reveal(frame, 76, 22, 20), display: 'flex', gap: 14, marginTop: 38 }}>
            <Pill>145 条记录</Pill>
            <Pill>机械队 / 人工队</Pill>
            <Pill tone="gold">离线单文件</Pill>
          </div>
        </div>
      </AbsoluteFill>
    </SceneShell>
  );
};

const SceneBan = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frameSpring = spring({ frame: frame - 12, fps, config: { damping: 19, mass: 0.9, stiffness: 80 } });
  const count = Math.round(interpolate(frame, [30, 90], [0, 116424], { ...CLAMP, easing: EASE_OUT }));

  return (
    <SceneShell>
      <AbsoluteFill style={{ fontFamily: FONTS.sans, color: COLORS.ink }}>
        <div style={{ position: 'absolute', left: 130, top: 226, width: 610 }}>
          <Eyebrow number="01" label="BAN PHASE" />
          <div style={{ ...reveal(frame, 8, 22, 24), fontSize: 112, lineHeight: 1.04, fontWeight: 900, letterSpacing: '-0.03em' }}>
            先禁，
            <br />
            再算。
          </div>
          <p style={{ ...reveal(frame, 31, 22, 20), margin: '28px 0 0', fontSize: 39, lineHeight: 1.55, color: COLORS.inkSoft }}>
            5 个核心 + 5 个附加。
            <br />
            勾选即反显可用与禁用干员。
          </p>
          <div style={{ display: 'flex', gap: 38, marginTop: 44 }}>
            <StatBlock frame={frame} value="145" label="条参战记录" delay={50} />
            <StatBlock frame={frame} value={count.toLocaleString('en-US')} label="个合法 5 + 5 组合" delay={58} accent={COLORS.gold} />
          </div>
        </div>
        <BrowserFrame
          src="overview.png"
          title="ban-simulator.html"
          style={{
            left: 760,
            top: 132,
            width: 1040,
            height: 790,
            opacity: interpolate(frameSpring, [0, 1], [0, 1]),
            translate: `${interpolate(frameSpring, [0, 1], [95, 0])}px 0px`,
            scale: interpolate(frameSpring, [0, 1], [0.96, 1]),
          }}
          imageScale={interpolate(frame, [0, 180], [1.12, 1.02])}
          imageTranslate={`${interpolate(frame, [0, 180], [-24, 0])}px 0px`}
        />
      </AbsoluteFill>
    </SceneShell>
  );
};

const SceneMechanical = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frameSpring = spring({ frame: frame - 14, fps, config: { damping: 20, mass: 0.95, stiffness: 78 } });

  return (
    <SceneShell>
      <AbsoluteFill style={{ fontFamily: FONTS.sans, color: COLORS.ink }}>
        <div style={{ position: 'absolute', left: 130, top: 222, width: 575 }}>
          <Eyebrow number="02" label="MECHANICAL TEAM" />
          <div style={{ ...reveal(frame, 8, 22, 24), fontSize: 130, fontWeight: 900, lineHeight: 0.98, letterSpacing: '-0.03em' }}>
            机械队
          </div>
          <div style={{ ...reveal(frame, 22, 20, 18), marginTop: 18, fontSize: 46, color: COLORS.gold, fontWeight: 700 }}>
            暴躁铁皮 · 6 装备槽
          </div>
          <p style={{ ...reveal(frame, 38, 20, 18), margin: '28px 0 0', fontSize: 35, lineHeight: 1.55, color: COLORS.inkSoft }}>
            魔王 + 暴躁铁皮 + 6 名自选干员。
            <br />
            转职球和暴躁装备，自动分配。
          </p>
          <div style={{ marginTop: 30, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ ...reveal(frame, 54, 18, 14) }}><Pill tone="gold">0–8 颗转职球</Pill></div>
            <div style={{ ...reveal(frame, 64, 18, 14) }}><Pill>30 金预算</Pill></div>
            <div style={{ ...reveal(frame, 74, 18, 14) }}><Pill>备选栏自动排</Pill></div>
          </div>
          <div style={{ ...reveal(frame, 92, 20, 16), marginTop: 30 }}>
            <RuleLine accent={COLORS.gold}>其余六人 + 转职球 ≤ 30 金</RuleLine>
          </div>
        </div>
        <BrowserFrame
          src="mechanical-results.png"
          title="机械队 / 求解结果"
          glow={COLORS.gold}
          style={{
            left: 735,
            top: 142,
            width: 1050,
            height: 770,
            opacity: interpolate(frameSpring, [0, 1], [0, 1]),
            translate: `${interpolate(frameSpring, [0, 1], [100, 0])}px 0px`,
            scale: interpolate(frameSpring, [0, 1], [0.96, 1]),
          }}
          imageScale={interpolate(frame, [0, 240], [1.1, 1.02])}
          imageTranslate={`0px ${interpolate(frame, [0, 240], [-10, 0])}px`}
        />
      </AbsoluteFill>
    </SceneShell>
  );
};

const SceneManual = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frameSpring = spring({ frame: frame - 14, fps, config: { damping: 20, mass: 0.95, stiffness: 78 } });
  const cardSpring = spring({ frame: frame - 55, fps, config: { damping: 17, mass: 0.8, stiffness: 100 } });

  return (
    <SceneShell>
      <AbsoluteFill style={{ fontFamily: FONTS.sans, color: COLORS.ink }}>
        <div style={{ position: 'absolute', left: 130, top: 176, width: 610 }}>
          <Eyebrow number="03" label="ARTIFICIAL TEAM" />
          <div style={{ ...reveal(frame, 8, 22, 24), fontSize: 91, fontWeight: 900, lineHeight: 1.06, letterSpacing: '-0.035em' }}>
            只差一个
            <br />
            盟约？
          </div>
          <div style={{ ...reveal(frame, 28, 20, 18), marginTop: 18, fontSize: 46, color: COLORS.mint, fontWeight: 700 }}>
            位置直接写「叙拉古」。
          </div>
          <div
            style={{
              marginTop: 28,
              display: 'flex',
              alignItems: 'center',
              gap: 18,
              padding: '17px 19px',
              width: 560,
              border: '1px solid rgba(255,210,122,0.28)',
              background: 'rgba(17, 25, 20, 0.72)',
              opacity: interpolate(cardSpring, [0, 1], [0, 1]),
              translate: `0px ${interpolate(cardSpring, [0, 1], [28, 0])}px`,
            }}
          >
            <div
              style={{
                width: 72,
                height: 72,
                flex: '0 0 72px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: COLORS.gold,
                border: '1px dashed rgba(255,210,122,0.48)',
                background: 'rgba(255,210,122,0.05)',
                fontSize: 37,
                fontWeight: 900,
              }}
            >
              叙
            </div>
            <div>
              <div style={{ fontSize: 32, fontWeight: 800, color: '#fff0cf', letterSpacing: '0.03em' }}>叙拉古</div>
              <div style={{ marginTop: 6, fontSize: 22, color: COLORS.gold }}>任意叙拉古人即可</div>
            </div>
            <div style={{ marginLeft: 'auto', textAlign: 'right', fontSize: 20, lineHeight: 1.45, color: COLORS.muted }}>
              按最低
              <br />
              2 金计入
            </div>
          </div>
          <p style={{ ...reveal(frame, 88, 20, 18), margin: '24px 0 0', fontSize: 32, lineHeight: 1.52, color: COLORS.inkSoft }}>
            不锁定具体干员，不为省 1 金反复刷新。
            <br />
            装备位仍保留具体干员。
            <br />
            预算按可用最低价计入。
          </p>
          <div style={{ ...reveal(frame, 113, 20, 16), marginTop: 26, fontSize: 27, color: COLORS.muted, letterSpacing: '0.03em' }}>
            魔王 + 7 人 · 0–8 球 · 每格 2 装备槽
          </div>
        </div>
        <BrowserFrame
          src="manual-results.png"
          title="人工队 / 求解结果"
          style={{
            left: 735,
            top: 142,
            width: 1050,
            height: 770,
            opacity: interpolate(frameSpring, [0, 1], [0, 1]),
            translate: `${interpolate(frameSpring, [0, 1], [100, 0])}px 0px`,
            scale: interpolate(frameSpring, [0, 1], [0.96, 1]),
          }}
          imageScale={interpolate(frame, [0, 240], [1.1, 1.02])}
          imageTranslate={`0px ${interpolate(frame, [0, 240], [-10, 0])}px`}
        />
      </AbsoluteFill>
    </SceneShell>
  );
};

const SceneRanking = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frameSpring = spring({ frame: frame - 12, fps, config: { damping: 20, mass: 0.95, stiffness: 78 } });

  return (
    <SceneShell>
      <AbsoluteFill style={{ fontFamily: FONTS.sans, color: COLORS.ink }}>
        <div style={{ position: 'absolute', left: 130, top: 198, width: 620 }}>
          <Eyebrow number="04" label="STAR-ANGRY INDEX" />
          <div style={{ ...reveal(frame, 8, 22, 24), display: 'flex', alignItems: 'center', gap: 14, whiteSpace: 'nowrap' }}>
            <span style={{ fontSize: 68, lineHeight: 1.1, whiteSpace: 'nowrap' }}>⭐😡</span>
            <span style={{ fontSize: 68, fontWeight: 900, letterSpacing: '-0.04em', lineHeight: 1.1, whiteSpace: 'nowrap' }}>指数排行榜</span>
          </div>
          <div style={{ ...reveal(frame, 28, 20, 18), marginTop: 20, fontSize: 42, color: COLORS.mint, fontWeight: 700 }}>
            机械队 / 人工队，双榜切换。
          </div>
          <div style={{ marginTop: 40, display: 'flex', flexDirection: 'column', gap: 19 }}>
            <div style={{ ...reveal(frame, 49, 20, 16) }}>
              <RuleLine>全量 116,424 个 ban 位等权统计</RuleLine>
            </div>
            <div style={{ ...reveal(frame, 61, 20, 16) }}>
              <RuleLine>人工队榜：0 球 · 无转职装备</RuleLine>
            </div>
            <div style={{ ...reveal(frame, 73, 20, 16) }}>
              <RuleLine accent={COLORS.gold}>任意盟约占位 → 按可用干员分摊</RuleLine>
            </div>
          </div>
          <div style={{ ...reveal(frame, 95, 20, 16), marginTop: 34, display: 'flex', gap: 12 }}>
            <Pill>机械队榜</Pill>
            <Pill tone="gold">人工队榜</Pill>
          </div>
        </div>
        <BrowserFrame
          src="ranking-manual.png"
          title="⭐😡指数排行榜"
          glow={COLORS.gold}
          style={{
            left: 900,
            top: 132,
            width: 820,
            height: 850,
            opacity: interpolate(frameSpring, [0, 1], [0, 1]),
            translate: `${interpolate(frameSpring, [0, 1], [95, 0])}px 0px`,
            scale: interpolate(frameSpring, [0, 1], [0.96, 1]),
          }}
          imageScale={interpolate(frame, [0, 180], [1.08, 1.01])}
          imageTranslate={`0px ${interpolate(frame, [0, 180], [-10, 0])}px`}
        />
      </AbsoluteFill>
    </SceneShell>
  );
};

const SceneCta = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const urlSpring = spring({ frame: frame - 58, fps, config: { damping: 20, mass: 0.8, stiffness: 90 } });

  return (
    <SceneShell>
      <AbsoluteFill style={{ fontFamily: FONTS.sans, color: COLORS.ink }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            paddingTop: 8,
          }}
        >
          <div style={{ ...reveal(frame, 0, 18, 18), marginBottom: 28, fontFamily: FONTS.mono, fontSize: 22, letterSpacing: '0.24em', color: COLORS.mint }}>
            OPEN SOURCE / 2026
          </div>
          <div
            style={{
              ...reveal(frame, 14, 23, 24),
              fontSize: 104,
              fontWeight: 900,
              letterSpacing: '-0.03em',
              lineHeight: 1.12,
              color: COLORS.ink,
            }}
          >
            把下一局，交给求解器。
          </div>
          <div style={{ ...reveal(frame, 34, 20, 18), marginTop: 26, fontSize: 45, color: COLORS.mint, letterSpacing: '0.05em' }}>
            单文件 · 离线 · 无需安装
          </div>
          <div
            style={{
              marginTop: 44,
              display: 'flex',
              alignItems: 'center',
              gap: 22,
              padding: '20px 30px',
              border: `1px solid ${COLORS.lineStrong}`,
              background: 'rgba(4, 23, 19, 0.82)',
              boxShadow: `0 0 58px ${COLORS.mint}14`,
              opacity: interpolate(urlSpring, [0, 1], [0, 1]),
              translate: `0px ${interpolate(urlSpring, [0, 1], [24, 0])}px`,
            }}
          >
            <span style={{ fontFamily: FONTS.mono, fontSize: 21, color: COLORS.muted, letterSpacing: '0.15em' }}>
              GITHUB
            </span>
            <span style={{ width: 1, height: 32, background: COLORS.lineStrong }} />
            <span style={{ fontFamily: FONTS.mono, fontSize: 31, color: COLORS.ink, letterSpacing: '-0.03em' }}>
              {GITHUB_DISPLAY}
            </span>
          </div>
          <div style={{ ...reveal(frame, 86, 20, 16), marginTop: 26, fontSize: 27, color: COLORS.muted, letterSpacing: '0.05em' }}>
            开源 · MIT · 欢迎 Star / Issue / PR
          </div>
        </div>
      </AbsoluteFill>
    </SceneShell>
  );
};

const EdgeFlash = () => {
  const frame = useCurrentFrame();
  const boundaries = [SCENES.ban.from, SCENES.mechanical.from, SCENES.manual.from, SCENES.ranking.from, SCENES.cta.from];
  let flash = 0;
  for (const boundary of boundaries) {
    const distance = Math.abs(frame - boundary);
    if (distance < 9) {
      flash = Math.max(flash, interpolate(distance, [0, 9], [0.42, 0], CLAMP));
    }
  }
  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#cffff4',
        opacity: flash,
        mixBlendMode: 'screen',
        pointerEvents: 'none',
      }}
    />
  );
};

const EndFade = () => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [TOTAL_FRAMES - 24, TOTAL_FRAMES - 1], [0, 1], CLAMP);
  return <AbsoluteFill style={{ backgroundColor: COLORS.bgDeep, opacity, pointerEvents: 'none' }} />;
};

export const Promo = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg, fontFamily: FONTS.sans, color: COLORS.ink }}>
      <Background />
      <Sequence from={SCENES.title.from} durationInFrames={SCENES.title.duration}>
        <SceneTitle />
      </Sequence>
      <Sequence from={SCENES.ban.from} durationInFrames={SCENES.ban.duration}>
        <SceneBan />
      </Sequence>
      <Sequence from={SCENES.mechanical.from} durationInFrames={SCENES.mechanical.duration}>
        <SceneMechanical />
      </Sequence>
      <Sequence from={SCENES.manual.from} durationInFrames={SCENES.manual.duration}>
        <SceneManual />
      </Sequence>
      <Sequence from={SCENES.ranking.from} durationInFrames={SCENES.ranking.duration}>
        <SceneRanking />
      </Sequence>
      <Sequence from={SCENES.cta.from} durationInFrames={SCENES.cta.duration}>
        <SceneCta />
      </Sequence>
      <EdgeFlash />
      <Hud />
      <EndFade />
      <Audio src={staticFile('promo-music.wav')} />
    </AbsoluteFill>
  );
};
