export function AsciiBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" style={{ zIndex: 1 }}>
      {/* Top-left dotted clouds - cluster of curly brace clouds */}
      <pre className="absolute top-4 left-4 font-mono text-[10px] leading-[1.3] text-gray-400/60 hidden lg:block whitespace-pre select-none">
{`  {.   .}.
 {.  {  .}.}. 
{.  .{  .}.}.`}
      </pre>

      <pre className="absolute top-[120px] left-[60px] font-mono text-[10px] leading-[1.3] text-gray-400/60 hidden lg:block whitespace-pre select-none">
{`     {.   .}.
   {.  {  .}.}.
  {. . {  .}.}.`}
      </pre>

      {/* Mid-left cloud */}
      <pre className="absolute top-[280px] left-[40px] font-mono text-[10px] leading-[1.3] text-gray-400/60 hidden lg:block whitespace-pre select-none">
{`  {.   .}.
 {.  {  .}.}. 
{.  .{  .}.}.`}
      </pre>

      {/* Top-right sun with dotted rays */}
      <pre className="absolute top-3 right-[30px] font-mono text-[10px] leading-[1.2] text-gray-400/60 hidden lg:block whitespace-pre select-none">
{`                  o   o
                   . .
              .  . | .  .
           .   .-------.   .
              .~       ~.
             /  O     O  \\
      -- -- (      .      ) -- --
             \\   \`-'   /
              ~.       .~
           .   '-------'   .
              .  . | .  .
                   .
                   |`}
      </pre>

      {/* Bottom-right dotted clouds */}
      <pre className="absolute top-[480px] right-[20px] font-mono text-[10px] leading-[1.3] text-gray-400/60 hidden lg:block whitespace-pre select-none">
{`       {.   .}.
      {.  {  .}.}.
     {. . {  .}.}.`}
      </pre>

      {/* Airplane with dotted banner trail - bottom left area */}
      <pre className="absolute top-[520px] left-[20px] font-mono text-[9px] leading-[1.3] text-gray-400/60 hidden lg:block whitespace-pre select-none">
{`                                                .-. \\
                                     |\\   ____\\_\\_\\__
|  SEE YOU IN YOUR INBOX  |--------.\\o --------.  )
+-------------------------+         ------/ /--'
                                     ---/ /
                                        '-'`}
      </pre>
    </div>
  );
}
