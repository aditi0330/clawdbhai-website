import { motion } from "framer-motion";

export function AsciiCloud() {
  const cloudArt = `
           _  _
          ( \/ )
   .---.   \  /   .-"-.
  /   6_6   \/   / 4 4 \
  \_  (__\       \_ v _/
  //   \\        //   \\
 ((     ))      ((     ))
  =======""      =======
  `;

  return (
    <div className="absolute top-20 right-[10%] opacity-5 text-[10px] sm:text-xs font-mono whitespace-pre pointer-events-none select-none hidden lg:block text-black">
      <motion.div
        initial={{ y: 0 }}
        animate={{ y: [0, -10, 0] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
      >
        {cloudArt}
      </motion.div>
    </div>
  );
}

export function AsciiBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none z-[-1]">
      <AsciiCloud />
      <div className="absolute top-[40%] left-[5%] opacity-[0.03] rotate-12 hidden md:block">
        <pre className="font-mono text-xs">
{`
    .--.
   |o_o |
   |:_/ |
  //   \\ 
 (|     |)
/'\_   _/
\___)=(___/
`}
        </pre>
      </div>
    </div>
  );
}
