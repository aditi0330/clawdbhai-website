const asciiStyle: React.CSSProperties = {
  fontFamily: "'Space Mono', 'Courier New', Courier, monospace",
  fontSize: '12px',
  lineHeight: '1.15',
  color: 'rgba(170,170,170,0.65)',
  whiteSpace: 'pre',
  pointerEvents: 'none',
  userSelect: 'none',
};

function AsciiArt({ art, style, className }: { art: string; style?: React.CSSProperties; className?: string }) {
  return (
    <div
      className={className}
      style={{ ...asciiStyle, ...style, position: 'absolute' }}
      dangerouslySetInnerHTML={{ __html: art }}
    />
  );
}

const sunArt = `              o   o
               \` . &#39;
            \`. | .&#39;
          \`.  .---.  .&#39;
           .~       ~.
          /  O     O  \\
   -- --  (    )    )  -- --
          \\  \`-&#39;  /
           ~.     .~
         .&#39;  ~---~  \`.
       .&#39;      |      \`.
               |
               |`;

const cloud1 = `  {.   .}.
 {.  {  .}.}.
{.  .{  .}.}.`;

const cloud2 = `     {.   .}.
   {.  {  .}.}.
  {. . {  .}.}.`;

const cloud3 = `  {.   .}.
 {.  {  .}.}.
{. . {  .}.}.`;

const cloud4 = `   {.   .}.
  {.  {  .}.}.`;

const cloudSmall = `  {.   .}.
 {.  {  .}.}.
{. . {  .}.}.`;

const airplane = `                                             _
                                          -=\\\`\\
+---------------------------+ |\\  ____\\_\\_\\__
| SEE YOU IN YOUR INBOX  |=====-=\\c\`&quot;&quot;&quot;&quot;&quot;&quot;&quot; &quot;\`)
+---------------------------+  \`~~~~~/ /~~\`
                                -==/ /
                                   &#39;-&#39;`;

export function AsciiBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 1 }}>
      {/* Top-left cloud 1 */}
      <AsciiArt art={cloud1} className="hidden lg:block" style={{ top: 20, left: 40 }} />

      {/* Top-left cloud 2 */}
      <AsciiArt art={cloud2} className="hidden lg:block" style={{ top: 110, left: 70 }} />

      {/* Mid-left cloud */}
      <AsciiArt art={cloud3} className="hidden lg:block" style={{ top: 310, left: 45 }} />

      {/* Lower-left cloud */}
      <AsciiArt art={cloud4} className="hidden lg:block" style={{ top: 410, left: 60 }} />

      {/* Top-right sun */}
      <AsciiArt art={sunArt} className="hidden lg:block" style={{ top: 10, right: 30 }} />

      {/* Bottom-right cloud */}
      <AsciiArt art={cloudSmall} className="hidden lg:block" style={{ top: 520, right: 25 }} />

      {/* Airplane with banner */}
      <AsciiArt art={airplane} className="hidden lg:block" style={{ top: 550, left: 15, fontSize: '10px' }} />
    </div>
  );
}
