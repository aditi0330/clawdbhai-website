import { motion } from "framer-motion";
import { SubscribeForm } from "@/components/SubscribeForm";
import { AsciiBackground } from "@/components/AsciiCloud";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Check, X } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-white text-foreground font-sans">
      <AsciiBackground />
      {/* HEADER - no border, just clean */}
      <header className="w-full py-6 sm:py-8 px-4 sm:px-6 sticky top-0 bg-white/80 backdrop-blur-md z-50">
        <div className="max-w-4xl mx-auto flex justify-center">
          <span className="font-pixel text-2xl sm:text-3xl tracking-wider text-indigo-500">CLAWDBHAI</span>
        </div>
      </header>
      {/* HERO SECTION */}
      <section className="relative pt-12 pb-16 sm:pt-20 sm:pb-28 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            {/* Badge pill */}
            <div className="inline-flex items-center gap-2 mb-8 px-4 py-1.5 border border-indigo-300 rounded-full">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
              </span>
              <span className="font-pixel text-sm sm:text-base tracking-widest text-indigo-500">AI WITH CLAWDBHAI</span>
            </div>

            <h1 className="font-pixel text-[40px] sm:text-[52px] md:text-[64px] tracking-tight text-black mb-6 leading-[1.08]">
              The practical AI newsletter
              <br />
              for solopreneurs &amp; builders
            </h1>

            <p className="font-mono text-base sm:text-lg text-gray-500 mb-10 max-w-xl mx-auto leading-relaxed">
              Weekly workflows, playbooks, and tools that help you build
              faster, stay lean, and turn AI into real business leverage.
            </p>

            <div className="max-w-md mx-auto">
              <SubscribeForm variant="card" />
            </div>

            <div className="flex items-center justify-center gap-2 mt-5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
              <span className="font-mono text-[11px] text-gray-500 tracking-[0.2em] uppercase">
                Actively publishing every Thursday
              </span>
            </div>
          </motion.div>
        </div>
      </section>
      {/* VIDEO / REEL SECTION */}
      <section className="px-4 sm:px-6 pb-24">
        <div className="flex justify-center">
          <div className="w-[320px] sm:w-[360px] rounded-lg overflow-hidden bg-black border border-slate-200 shadow-2xl shadow-slate-200/50 relative group" style={{ aspectRatio: '9/16' }}>
            <video
              className="w-full h-full object-cover"
              playsInline
              preload="metadata"
              data-testid="video-reel-player"
              ref={(el) => { if (el && !el.dataset.initialized) { el.currentTime = 44.78; el.dataset.initialized = 'true'; } }}
              onClick={(e) => {
                const v = e.currentTarget;
                if (v.paused) { v.currentTime = 0; v.play().catch(() => {}); v.setAttribute('controls', ''); }
              }}
            >
              <source src="/videos/reel.mp4" type="video/mp4" />
              Your browser does not support the video tag.
            </video>
            <div
              className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none group-[:has(video[controls])]:hidden"
              data-testid="video-play-overlay"
            >
              <button
                className="w-16 h-16 bg-indigo-500 rounded-full flex items-center justify-center shadow-lg pointer-events-auto hover:scale-105 transition-transform"
                data-testid="button-play-video"
                onClick={(e) => {
                  e.stopPropagation();
                  const video = (e.currentTarget.closest('.group') as HTMLElement)?.querySelector('video');
                  if (video) { video.currentTime = 0; video.play().catch(() => {}); video.setAttribute('controls', ''); (e.currentTarget.closest('[data-testid="video-play-overlay"]') as HTMLElement).style.display = 'none'; }
                }}
              >
                <div className="w-0 h-0 border-t-[10px] border-t-transparent border-l-[18px] border-l-white border-b-[10px] border-b-transparent ml-1"></div>
              </button>
            </div>
          </div>
        </div>
      </section>
      {/* COMPARISON SECTION */}
      <section className="bg-white py-20 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto">
          <div className="font-mono text-xs text-slate-400 mb-3 tracking-[0.2em] text-center">[02] // COMPARISON</div>
          <h2 className="font-pixel text-2xl sm:text-3xl md:text-4xl tracking-tight text-black mb-12 text-center">Most AI newsletters are sh*t</h2>

          <div className="grid md:grid-cols-2 gap-6 sm:gap-8 max-w-3xl mx-auto">
            {/* AI Slop card */}
            <div className="border border-slate-200 rounded-md p-6">
              <div className="inline-flex items-center px-3 py-1 border border-slate-200 rounded-full mb-6">
                <span className="font-mono text-[10px] tracking-[0.15em] text-slate-400 uppercase">AI Slop</span>
              </div>
              <ul className="space-y-4 font-mono">
                {[
                  "Written by content farms, not builders",
                  "Broad news that doesn't apply to your work",
                  "Rehashed announcements you've already seen",
                  "Walls of text you skim and delete",
                  "Built for clicks, not for you"
                ].map((item, i) => (
                  <li key={i} className="flex gap-3 text-slate-500 text-sm">
                    <X className="w-4 h-4 text-slate-300 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* clawdbhai card */}
            <div className="border border-slate-200 rounded-md p-6">
              <div className="inline-flex items-center px-3 py-1 border border-indigo-300 rounded-full mb-6">
                <span className="font-mono text-[10px] tracking-[0.15em] text-indigo-500 uppercase">AI With Clawdbhai</span>
              </div>
              <ul className="space-y-4 font-mono">
                {[
                  "Written by someone who actually builds with AI",
                  "Workflows you can use this week",
                  "Tools worth your time\u2014vetted, not just trending",
                  "Strategies for solopreneurs, not enterprises",
                  "One email, every Thursday, no filler"
                ].map((item, i) => (
                  <li key={i} className="flex gap-3 text-slate-700 text-sm">
                    <Check className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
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
          <div className="font-mono text-xs text-slate-400 mb-8 tracking-[0.2em] text-center">[03] // LETTER <span className="animate-pulse">_</span></div>

          <div className="bg-white rounded-md border border-slate-200 overflow-hidden">
            {/* Window bar: 3 gray dots + "New Message" */}
            <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-3">
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full border border-slate-300"></div>
                <div className="w-2.5 h-2.5 rounded-full border border-slate-300"></div>
                <div className="w-2.5 h-2.5 rounded-full border border-slate-300"></div>
              </div>
              <span className="font-pixel text-xs text-slate-400 tracking-wider uppercase">New Message</span>
            </div>

            {/* TO / FROM / SUBJECT */}
            <div className="px-8 pt-5 pb-4 border-b border-slate-100 space-y-2 text-sm">
              <div className="flex items-baseline gap-4">
                <span className="font-mono text-[10px] text-slate-400 tracking-[0.15em] uppercase w-16 shrink-0">To:</span>
                <span className="text-slate-900 font-mono">You</span>
              </div>
              <div className="flex items-baseline gap-4">
                <span className="font-mono text-[10px] text-slate-400 tracking-[0.15em] uppercase w-16 shrink-0">From:</span>
                <span className="text-slate-900 font-medium font-mono uppercase">clawdbhai</span>
              </div>
              <div className="flex items-baseline gap-4">
                <span className="font-mono text-[10px] text-slate-400 tracking-[0.15em] uppercase w-16 shrink-0">Subject:</span>
                <span className="text-slate-900 font-medium font-mono">Why I started this newsletter</span>
              </div>
            </div>

            {/* Email body */}
            <div className="px-8 py-8 space-y-6 text-[15px] text-slate-500 leading-[1.8] font-mono">
              <p>We're living through a special time right now. Thanks to AI, you can do <span className="bg-indigo-50 border-b border-indigo-300 px-0.5">more as one person with less time, work, and money,</span> than an entire business could do in the past.</p>

              <p>The problem is... AI moves fast. Really fast. New tools every day, constant updates, endless &ldquo;hype&rdquo;.</p>

              <p>You don't have time to live on X, read every OpenAI release, or watch hours of YouTube just to keep up.</p>

              <p>You're trusting me to cut through all of it - to test the tools, read the releases, watch the demos, and bring you only what matters.</p>

              <p>That means the world to me. I don't take that lightly.</p>

              <p>Every Thursday, you'll get one email from me with everything you need to stay up to date and <span className="bg-indigo-50 border-b border-indigo-300 px-0.5">actually use AI to grow your business</span>.</p>

              <p className="text-slate-900 italic mt-8">- clawdbhai</p>
            </div>
          </div>
        </div>
      </section>
      {/* BENEFITS GRID */}
      <section className="bg-white py-20 px-4 sm:px-6 border-t border-slate-100">
        <div className="max-w-3xl mx-auto text-center">
          <div className="font-mono text-xs text-slate-400 mb-3 tracking-[0.2em]">[04] // BENEFITS</div>
          <h2 className="font-pixel text-3xl sm:text-4xl text-black mb-12">Designed to earn its place in your inbox</h2>

          <div className="grid sm:grid-cols-2 gap-5 font-mono">
            {[
              { id: "01", title: "CONTENT", subtitle: "Practical workflows", desc: "Workflows you can actually use this week, so you can spend less time experimenting and more time shipping." },
              { id: "02", title: "SIGNAL", subtitle: "Filtered, not flooded", desc: "I cut through the noise so you don't have to. Only the news, tools, and updates worth your attention." },
              { id: "03", title: "SOURCE", subtitle: "Written by a builder", desc: "I build with AI every day. This is what's actually working, from someone in the trenches." },
              { id: "04", title: "TIME", subtitle: "5 minutes, every Thursday", desc: "That's it. Stay sharp without adding another thing to your plate." }
            ].map((item) => (
              <div key={item.id} className="bg-slate-50 rounded-md p-6 text-left">
                <div className="font-mono text-xs text-slate-400 mb-3 tracking-[0.15em]">{item.id}  {item.title}</div>
                <h4 className="font-bold text-base mb-2 text-slate-900">{item.subtitle}</h4>
                <p className="text-slate-500 text-sm leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      {/* SUBSCRIBE BOTTOM */}
      <section className="py-24 px-4 sm:px-6 bg-slate-50 border-y border-slate-200">
        <div className="max-w-3xl mx-auto text-center">
          <div className="font-mono text-xs text-slate-400 mb-6 tracking-[0.2em]">[05] // SUBSCRIBE</div>
          <div className="bg-white border border-slate-200 rounded-md px-8 py-16">
            <div className="font-mono text-xs text-slate-400 mb-8 tracking-[0.2em]">&gt; READY_TO_BUILD_SMARTER</div>
            <h2 className="font-pixel text-3xl sm:text-4xl md:text-5xl mb-4 text-black">
              Ready to build smarter?
            </h2>
            <p className="text-slate-500 text-sm mb-10 max-w-lg mx-auto font-mono">
              Join hundreds of solopreneurs getting actionable AI workflows every week. Free forever.
            </p>

            <div className="max-w-md mx-auto">
              <SubscribeForm variant="card" buttonText="Join Free" />
            </div>
          </div>
        </div>
      </section>
      {/* FAQ */}
      <section className="py-24 px-4 sm:px-6 max-w-3xl mx-auto text-center">
        <div className="font-mono text-xs text-slate-400 mb-3 tracking-[0.2em]">[06] // FAQ</div>
        <h2 className="font-pixel text-3xl sm:text-4xl text-black mb-10">Frequently asked questions</h2>

        <Accordion type="single" collapsible className="w-full space-y-3">
          {[
            { q: "Is this newsletter really free?", a: "Yes, completely free. I share my best workflows without a paywall because I believe solopreneurs deserve real leverage, not locked content. No catch, no upsells hiding behind the signup." },
            { q: "How often will I receive emails?", a: "Once a week, typically on Thursday mornings. No spam, no daily \"tips,\" just one actionable newsletter you can implement that day. Your inbox will thank you." },
            { q: "Do I need to be technical to use these workflows?", a: "Not at all. I write for tech-curious non-technical people. If you can use ChatGPT and Notion, you can implement everything I share. No coding required \u2014 ever." },
            { q: "Can I unsubscribe anytime?", a: "Absolutely. One click at the bottom of any email and you're out. No hard feelings, no guilt trips, no \"are you sure?\" popups. Your inbox, your rules." }
          ].map((item, i) => (
            <AccordionItem key={i} value={`item-${i}`} className="border border-slate-200 rounded-md px-6 transition-colors text-left">
              <AccordionTrigger className="hover:no-underline py-4 font-medium text-left text-sm font-mono" data-testid={`button-faq-${i}`}>
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="text-slate-500 pb-4 leading-relaxed text-sm text-left">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
      {/* FOOTER */}
      <footer className="py-16 border-t border-slate-100 px-6 bg-slate-50">
        <div className="max-w-3xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start gap-8">
            <div>
              <span className="font-pixel text-2xl tracking-wider text-indigo-500 block mb-6">CLAWDBHAI</span>
              <div className="font-mono text-[10px] text-slate-400 tracking-[0.15em] uppercase leading-relaxed">
                <p>&copy; {new Date().getFullYear()} clawdbhai. All rights reserved.</p>
                <p>Vibe coded by yours truly with <span className="text-slate-900 font-bold">Claude Code</span></p>
              </div>
            </div>

            <div className="flex flex-col items-end gap-4">
              <div className="flex gap-2">
                <a href="#" className="w-8 h-8 border border-slate-200 rounded-md flex items-center justify-center text-slate-400 hover:text-black transition-colors" data-testid="link-twitter">
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                </a>
                <a href="#" className="w-8 h-8 border border-slate-200 rounded-md flex items-center justify-center text-slate-400 hover:text-black transition-colors" data-testid="link-instagram">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="5"/><circle cx="17.5" cy="6.5" r="1.5"/></svg>
                </a>
                <a href="#" className="w-8 h-8 border border-slate-200 rounded-md flex items-center justify-center text-slate-400 hover:text-black transition-colors" data-testid="link-threads">
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24"><path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.59 12c.025 3.086.718 5.496 2.057 7.164 1.432 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.96-.065-1.187.408-2.26 1.33-3.017.88-.724 2.104-1.126 3.449-1.13h.202c1.06.034 2.016.28 2.849.734.159-.468.272-.989.332-1.567h-2.255V8.59h4.455c.005.078.005.156.005.234 0 .95-.154 1.812-.458 2.572.94.758 1.634 1.71 2.048 2.847.593 1.626.676 4.27-1.44 6.39-1.81 1.815-4.07 2.636-7.313 2.658zm-.886-6.428c-.863.048-1.542.312-2.018.786-.382.38-.574.826-.544 1.257.045.642.482 1.442 1.96 1.4.956-.053 1.705-.413 2.285-1.135.476-.593.82-1.39 1.026-2.368-.712-.328-1.535-.504-2.458-.504-.084 0-.168.002-.25.006z"/></svg>
                </a>
              </div>
              <div className="font-mono text-[10px] text-slate-400 tracking-[0.15em] uppercase text-right leading-loose">
                <a href="#" className="hover:text-black transition-colors block" data-testid="link-archive">Post Archive</a>
                <a href="#" className="hover:text-black transition-colors block" data-testid="link-manifesto">Manifesto</a>
                <a href="#" className="hover:text-black transition-colors block" data-testid="link-contact">Contact</a>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
