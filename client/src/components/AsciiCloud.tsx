import { useEffect, useRef, useState } from "react";

const artStyle: React.CSSProperties = {
  fontFamily: "'Space Mono', 'Courier New', Courier, monospace",
  fontSize: '13px',
  lineHeight: '1.2',
  color: 'rgba(160,160,160,0.55)',
  whiteSpace: 'pre',
  pointerEvents: 'none',
  userSelect: 'none',
  position: 'absolute',
};

function Art({ html, style, className }: { html: string; style?: React.CSSProperties; className?: string }) {
  return (
    <div
      className={className}
      style={{ ...artStyle, ...style }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

const sun = `            |
            |
  \`.        |        .&#39;
    \`.    .---.    .&#39;
       .~       ~.
      /   O   O   \\
-- -- (             ) -- --
      \\    \`-&#39;    /
       ~.       .~
    .&#39;    ~---~    \`.
  .&#39;        |        \`.
            |
            |`;

const cloud1 = `      _  _
     ( \`   )_
    (    )    \`)
  (_   (_ .  _) _)`;

const cloud2 = `    _
   (  )
 ( \`  ) . )
(_, _(  ,_)_)`;

const cloud3 = `  _ .
(  _ )_
(_  _(_ ,)`;

const cloud4 = `     _  _
    ( \`   )_
   (    )    \`)`;

const cloud5 = `  _
 (  )
( \`  ) . )`;

const plane = `                                          _
                                        -=\\\`\\
+---------------------------+      |\\ ____\\_\\__
|     <span class="neon-glow" style="font-weight: bold">STEAL MY AGENTS</span>       |=====-=\\c\`&quot;&quot;&quot;&quot;&quot;&quot;&quot; &quot;\`)
+---------------------------+        \`~~~~~/ /~~\`
                                      -==/ /
                                        &#39;-&#39;`;

function FlyingPlane({ top = 520 }: { top?: number }) {
  const [position, setPosition] = useState(-500);
  const [hovered, setHovered] = useState(false);
  const hoveredRef = useRef(false);

  useEffect(() => {
    hoveredRef.current = hovered;
  }, [hovered]);

  useEffect(() => {
    let animationFrame: number;
    let start: number | null = null;
    let pausedAt: number | null = null;
    let totalPaused = 0;
    const duration = 20000;
    const startX = -500;

    const animate = (timestamp: number) => {
      if (!start) start = timestamp;

      if (hoveredRef.current) {
        if (!pausedAt) pausedAt = timestamp;
        animationFrame = requestAnimationFrame(animate);
        return;
      }

      if (pausedAt) {
        totalPaused += timestamp - pausedAt;
        pausedAt = null;
      }

      const elapsed = (timestamp - start - totalPaused) % duration;
      const progress = elapsed / duration;

      const screenWidth = window.innerWidth + 600;
      const x = startX + progress * screenWidth;

      setPosition(x);

      animationFrame = requestAnimationFrame(animate);
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, []);

  return (
    <a
      href="/openclawagents"
      className="hidden lg:block cursor-pointer"
      style={{
        ...artStyle,
        top,
        left: 0,
        fontSize: '22px',
        transform: `translateX(${position}px) translateY(${Math.sin(position / 200) * 8}px)`,
        willChange: 'transform',
        pointerEvents: 'auto',
        textDecoration: 'none',
      }}
      data-testid="link-plane-banner"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      dangerouslySetInnerHTML={{ __html: plane }}
    />
  );
}

export function AsciiBackground({ noPlane = false, planeTop }: { noPlane?: boolean; planeTop?: number }) {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 1 }}>
      {/* Cloud 1 - top left */}
      <Art html={cloud1} className="hidden lg:block" style={{ top: 24, left: 50 }} />

      {/* Cloud 2 - below cloud 1 */}
      <Art html={cloud2} className="hidden lg:block" style={{ top: 120, left: 80 }} />

      {/* Cloud 3 - small, mid-left */}
      <Art html={cloud3} className="hidden lg:block" style={{ top: 200, left: 60 }} />

      {/* Cloud 4 - left side lower */}
      <Art html={cloud4} className="hidden lg:block" style={{ top: 340, left: 45 }} />

      {/* Cloud 5 - small, further down left */}
      <Art html={cloud5} className="hidden lg:block" style={{ top: 420, left: 70 }} />

      {/* Sun - top right */}
      <Art html={sun} className="hidden lg:block" style={{ top: 12, right: 40 }} />

      {/* Bottom-right cloud */}
      <Art html={cloud1} className="hidden lg:block" style={{ top: 540, right: 30 }} />

      {/* Airplane flying across screen */}
      {!noPlane && <FlyingPlane top={planeTop} />}
    </div>
  );
}
