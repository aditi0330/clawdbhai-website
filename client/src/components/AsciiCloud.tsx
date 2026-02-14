export function AsciiBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 1 }}>

      {/* Top-left cloud cluster 1 */}
      <pre className="absolute top-[20px] left-[40px] hidden lg:block whitespace-pre select-none" style={{ fontFamily: "'Space Mono', 'Courier New', monospace", fontSize: '11px', lineHeight: '1.1', color: 'rgba(180,180,180,0.7)' }}>
{`  {.   .}.
 {.  {  .}.}.
{.  .{  .}.}.`}
      </pre>

      {/* Top-left cloud cluster 2 - slightly lower and right */}
      <pre className="absolute top-[100px] left-[80px] hidden lg:block whitespace-pre select-none" style={{ fontFamily: "'Space Mono', 'Courier New', monospace", fontSize: '11px', lineHeight: '1.1', color: 'rgba(180,180,180,0.7)' }}>
{`     {.   .}.
   {.  {  .}.}.
  {. . {  .}.}.`}
      </pre>

      {/* Mid-left cloud cluster */}
      <pre className="absolute top-[320px] left-[50px] hidden lg:block whitespace-pre select-none" style={{ fontFamily: "'Space Mono', 'Courier New', monospace", fontSize: '11px', lineHeight: '1.1', color: 'rgba(180,180,180,0.7)' }}>
{`   {.   .}.
  {.  {  .}.}.
 {. . {  .}.}.`}
      </pre>

      {/* Lower-left cloud - small */}
      <pre className="absolute top-[400px] left-[70px] hidden lg:block whitespace-pre select-none" style={{ fontFamily: "'Space Mono', 'Courier New', monospace", fontSize: '11px', lineHeight: '1.1', color: 'rgba(180,180,180,0.7)' }}>
{`  {.   .}.
 {.  {  .}.}.`}
      </pre>

      {/* Top-right sun with dotted circle rays */}
      <pre className="absolute top-[10px] right-[40px] hidden lg:block whitespace-pre select-none" style={{ fontFamily: "'Space Mono', 'Courier New', monospace", fontSize: '10px', lineHeight: '1.15', color: 'rgba(180,180,180,0.7)' }}>
{`              o   o
               . .
          .  . | .  .
        .   .-------.   .
           .~       ~.
          /  O     O  \\
   -- -- (      )      ) -- --
          \\   \`-'   /
           ~.       .~
        .   '-------'   .
          .  . | .  .
               .
               |`}
      </pre>

      {/* Bottom-right cloud */}
      <pre className="absolute bottom-[340px] right-[30px] hidden lg:block whitespace-pre select-none" style={{ fontFamily: "'Space Mono', 'Courier New', monospace", fontSize: '11px', lineHeight: '1.1', color: 'rgba(180,180,180,0.7)' }}>
{`  {.   .}.
 {.  {  .}.}.
{. . {  .}.}.`}
      </pre>

      {/* Airplane with dashed banner - positioned at left near video section */}
      <pre className="absolute top-[560px] left-[10px] hidden lg:block whitespace-pre select-none" style={{ fontFamily: "'Space Mono', 'Courier New', monospace", fontSize: '9px', lineHeight: '1.2', color: 'rgba(180,180,180,0.7)' }}>
{`                                                          .-. \\
                                               |\\  ____\\_\\_\\__
|   SEE YOU IN YOUR INBOX  |--------.\\o ---------.  )
+---------------------------+        ------/ /--\`
                                      ----/ /
                                         '-'`}
      </pre>

    </div>
  );
}
