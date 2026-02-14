import { motion } from "framer-motion";
import { SubscribeForm } from "@/components/SubscribeForm";
import { AsciiBackground } from "@/components/AsciiCloud";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import logoImg from "@assets/logo.gif";
import { Check, X, Terminal, ExternalLink, Info } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-white text-foreground selection:bg-green-100 font-sans">
      <AsciiBackground />

      {/* HEADER */}
      <header className="w-full py-6 sm:py-8 px-4 sm:px-6 border-b border-border/40 sticky top-0 bg-white/80 backdrop-blur-md z-50">
        <div className="max-w-4xl mx-auto flex justify-center">
          <img src={logoImg} alt="AI with Remy" className="h-8 sm:h-10 object-contain" />
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="relative pt-16 pb-20 sm:pt-24 sm:pb-32 px-4 sm:px-6 overflow-hidden">
        <div className="max-w-3xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex items-center gap-2 mb-8 px-3 py-1 bg-green-50 border border-green-100 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
              <span className="text-[10px] sm:text-xs font-mono font-medium text-green-700 tracking-wider">
                ACTIVELY PUBLISHING EVERY THURSDAY
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-slate-900 mb-6 leading-[1.1]">
              The practical AI newsletter for solopreneurs & builders
            </h1>
            
            <p className="text-lg sm:text-xl text-slate-500 mb-10 max-w-2xl mx-auto leading-relaxed">
              Weekly workflows, playbooks, and tools that help you build faster, stay lean, and turn AI into real business leverage.
            </p>

            <div className="max-w-md mx-auto">
              <SubscribeForm variant="card" />
            </div>
          </motion.div>
        </div>
      </section>

      {/* VIDEO / THUMBNAIL SECTION */}
      <section className="px-4 sm:px-6 pb-24">
        <div className="max-w-4xl mx-auto">
          <div className="aspect-video w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shadow-2xl shadow-slate-200/50 relative group">
            <div className="absolute inset-0 flex items-center justify-center bg-black/5 group-hover:bg-black/10 transition-colors z-10">
              <a 
                href="https://fast.wistia.com/embed/medias/wmo1p6rddg/swatch" 
                target="_blank" 
                rel="noreferrer"
                className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
              >
                <div className="w-0 h-0 border-t-[10px] border-t-transparent border-l-[18px] border-l-black border-b-[10px] border-b-transparent ml-1"></div>
              </a>
            </div>
            <img 
              src="https://embed-ssl.wistia.com/deliveries/9ef47aff224ed235044e0892ffc3447aab2809ca.webp?image_crop_resized=3840x2160"
              alt="Introduction to AI with Remy"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* COMPARISON SECTION */}
      <section className="bg-slate-50 py-20 px-4 sm:px-6 border-y border-slate-200">
        <div className="max-w-5xl mx-auto">
          <div className="font-mono text-xs text-slate-400 mb-8 tracking-widest">[02] // COMPARISON</div>
          
          <div className="grid md:grid-cols-2 gap-8 sm:gap-12">
            {/* The "Bad" Side */}
            <div className="opacity-70 grayscale-[0.5]">
              <h3 className="font-bold text-xl mb-6 flex items-center gap-2 line-through decoration-slate-400 decoration-2">
                Most AI newsletters are sh*t
              </h3>
              <ul className="space-y-4">
                {[
                  "Written by content farms who don't actually use AI",
                  "Broad 'news' that doesn't impact your business",
                  "Vague 'prompts' that hallucinate half the time",
                  "Feels like homework, not leverage"
                ].map((item, i) => (
                  <li key={i} className="flex gap-3 text-slate-600">
                    <X className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* The "Good" Side */}
            <div className="bg-white p-6 sm:p-8 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-1 h-full bg-green-500"></div>
              <h3 className="font-bold text-xl mb-6 flex items-center gap-2 text-slate-900">
                AI with Remy
              </h3>
              <ul className="space-y-4">
                {[
                  "Written by a builder (I built this site using AI)",
                  "Actionable workflows you can copy/paste",
                  "Focused on leverage: Save time, make money",
                  "Tested tools only, no vaporware hype"
                ].map((item, i) => (
                  <li key={i} className="flex gap-3 text-slate-900 font-medium">
                    <Check className="w-5 h-5 text-green-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* LETTER / TERMINAL SECTION */}
      <section className="py-24 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto">
          <div className="font-mono text-xs text-slate-400 mb-8 tracking-widest">[03] // LETTER</div>
          
          <div className="bg-slate-900 rounded-lg shadow-2xl overflow-hidden border border-slate-800 text-slate-200 font-mono text-sm leading-relaxed">
            {/* Terminal Header */}
            <div className="bg-slate-950 px-4 py-3 flex items-center justify-between border-b border-slate-800">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-500/80"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-500/80"></div>
                <div className="w-3 h-3 rounded-full bg-green-500/80"></div>
              </div>
              <div className="text-slate-500 text-xs">message.txt</div>
              <div></div>
            </div>

            {/* Terminal Body */}
            <div className="p-6 sm:p-10 space-y-6 scanlines">
              <div className="border-b border-slate-800 pb-4 mb-6 text-xs text-slate-400 grid gap-2">
                <div className="grid grid-cols-[60px_1fr]">
                  <span>FROM:</span> <span className="text-green-400">Remy</span>
                </div>
                <div className="grid grid-cols-[60px_1fr]">
                  <span>TO:</span> <span className="text-slate-300">Future Builder</span>
                </div>
                <div className="grid grid-cols-[60px_1fr]">
                  <span>SUBJ:</span> <span className="text-white font-bold">Why I started this newsletter</span>
                </div>
              </div>

              <p>We're living through a special time right now.</p>
              
              <p>
                Usually, "leverage" is expensive. It requires hiring employees, raising capital, 
                or spending years learning to code.
              </p>
              
              <p>
                But AI has dropped the cost of leverage to almost zero. 
                <span className="bg-green-900/30 text-green-300 px-1">One person can now do the work of a five-person agency.</span>
              </p>
              
              <p>
                I started this newsletter because most people are still using ChatGPT like a generic search engine. 
                They're missing the real power: <strong>Systems.</strong>
              </p>
              
              <p>
                Every Thursday, I share one system I'm using to build my own business. 
                No fluff. Just the raw playbook.
              </p>
              
              <div className="pt-4 flex items-center gap-2">
                <span>- Remy</span>
                <span className="w-2 h-4 bg-green-500 animate-pulse block"></span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BENEFITS GRID */}
      <section className="bg-white py-20 px-4 sm:px-6 border-t border-slate-100">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <div className="font-mono text-xs text-slate-400 mb-2 tracking-widest">[04] // BENEFITS</div>
              <h2 className="text-3xl font-bold tracking-tight">Designed to earn its place in your inbox.</h2>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { id: "01", title: "Content", desc: "Practical workflows, not generic news. Everything is actionable." },
              { id: "02", title: "Signal", desc: "Filtered, not flooded. I read the papers so you don't have to." },
              { id: "03", title: "Source", desc: "Written by a builder who ships products, not a content marketer." },
              { id: "04", title: "Time", desc: "5 minutes or less. Respects your time, every single Thursday." }
            ].map((item) => (
              <div key={item.id} className="group hover:bg-slate-50 p-6 rounded-lg transition-colors border border-transparent hover:border-slate-100">
                <div className="font-mono text-xs text-green-600 mb-4">{item.id} // {item.title.toUpperCase()}</div>
                <h4 className="font-bold text-lg mb-2">{item.title}</h4>
                <p className="text-slate-500 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SUBSCRIBE BOTTOM */}
      <section className="py-24 px-4 sm:px-6 bg-slate-50 border-y border-slate-200">
        <div className="max-w-4xl mx-auto text-center">
           <div className="font-mono text-xs text-green-600 mb-6 tracking-widest inline-block border border-green-200 bg-green-50 px-3 py-1 rounded-full">
            &gt; READY_TO_BUILD_SMARTER?
          </div>
          <h2 className="text-3xl sm:text-4xl font-bold mb-6 text-slate-900">
            Join hundreds of solopreneurs getting actionable AI workflows every week.
          </h2>
          <p className="text-slate-500 mb-10">Free forever. Unsubscribe anytime.</p>
          
          <div className="max-w-md mx-auto">
            <SubscribeForm variant="card" buttonText="Start Reading Free" />
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-24 px-4 sm:px-6 max-w-2xl mx-auto">
        <div className="font-mono text-xs text-slate-400 mb-8 tracking-widest">[06] // FAQ</div>
        
        <Accordion type="single" collapsible className="w-full space-y-4">
          {[
            { q: "Is this newsletter really free?", a: "Yes, 100% free. I may launch a paid course or community later, but the weekly newsletter will always be free." },
            { q: "How often will I receive emails?", a: "Once a week, every Thursday morning (EST). Occasionally a special edition if something huge happens in AI." },
            { q: "Do I need to be technical?", a: "No. While I do share some code snippets occasionally, most workflows use no-code tools or plain English prompting." },
            { q: "Can I unsubscribe anytime?", a: "Yes. Every email has a one-click unsubscribe link at the bottom." }
          ].map((item, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="border border-slate-200 rounded-lg px-4 data-[state=open]:bg-slate-50 transition-colors">
              <AccordionTrigger className="hover:no-underline py-4 font-medium text-left">
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="text-slate-500 pb-4 leading-relaxed">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* FOOTER */}
      <footer className="py-12 border-t border-slate-100 px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2 opacity-50 grayscale hover:grayscale-0 transition-all">
             <img src={logoImg} alt="AI with Remy" className="h-6" />
          </div>
          
          <div className="flex gap-6 text-sm text-slate-500 font-mono">
            <a href="#" className="hover:text-black transition-colors">Twitter</a>
            <a href="#" className="hover:text-black transition-colors">LinkedIn</a>
            <a href="#" className="hover:text-black transition-colors">RSS</a>
          </div>
          
          <div className="text-xs text-slate-400">
            © {new Date().getFullYear()} AI with Remy. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}
