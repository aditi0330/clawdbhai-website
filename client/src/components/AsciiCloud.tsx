export function AsciiBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-[-1]">
      {/* Top-left cloud cluster */}
      <pre className="absolute top-6 left-6 font-mono text-[11px] leading-tight text-gray-300 hidden lg:block whitespace-pre select-none">
{`    _   _
  (\` )_
 ( ) \`)
(_ (_. _) _)

     _
   ( )
 ( \` ) . )
(_, _( ,_)_)

  _ .
 ( _ )_
(_ _(_ ,)`}
      </pre>

      {/* Mid-left cloud */}
      <pre className="absolute top-[28%] left-[6%] font-mono text-[11px] leading-tight text-gray-300 hidden lg:block whitespace-pre select-none">
{`  _   _
(\` )_
( ) \`)

   _
 ( )
( \` ) . )`}
      </pre>

      {/* Top-right sun face */}
      <pre className="absolute top-4 right-[4%] font-mono text-[11px] leading-tight text-gray-300 hidden lg:block whitespace-pre select-none">
{`              o   o
               \` . '
            \`. | .'
          \`.  .---.  .'
           .~     ~.
          /  O   O  \\
   -- --  (    )    )  -- --
          \\  \`-'  /
           ~.   .~
         .'  ~---~  \`.
       .'     |      \`.
              |
              |`}
      </pre>

      {/* Bottom-right cloud */}
      <pre className="absolute top-[55%] right-[3%] font-mono text-[11px] leading-tight text-gray-300 hidden lg:block whitespace-pre select-none">
{`    _   _
  (\` )_
 ( ) \`)
(_ (_. _) _)

  _
( )
( \` ) . )`}
      </pre>

      {/* Airplane with banner - bottom left */}
      <pre className="absolute top-[62%] left-[2%] font-mono text-[10px] leading-tight text-gray-300 hidden lg:block whitespace-pre select-none">
{`                                           _-\\
                                          +---|\\____\\_\\__
|   SEE YOU IN YOUR INBOX   |=====-=\\c\`""""""" "\`)
+---------------------------+         ~~~~~/ /~~\`
                                       -==/ /
                                          '-'`}
      </pre>
    </div>
  );
}
