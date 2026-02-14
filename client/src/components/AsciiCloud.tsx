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
|   SEE YOU IN YOUR INBOX   |=====-=\\c\`&quot;&quot;&quot;&quot;&quot;&quot;&quot; &quot;\`)
+---------------------------+        \`~~~~~/ /~~\`
                                      -==/ /
                                        &#39;-&#39;`;

export function AsciiBackground() {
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

      {/* Airplane with banner - bottom left */}
      <Art html={plane} className="hidden lg:block" style={{ top: 560, left: 20, fontSize: '11px' }} />
    </div>
  );
}
