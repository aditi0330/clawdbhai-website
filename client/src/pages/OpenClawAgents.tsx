export default function OpenClawAgents() {
  return (
    <div className="min-h-screen bg-white text-foreground flex flex-col items-center justify-center px-4">
      <h1 className="font-pixel text-4xl sm:text-5xl tracking-wider text-indigo-500 mb-6" data-testid="text-page-title">
        OPEN CLAW AGENTS
      </h1>
      <p className="font-mono text-sm sm:text-base text-gray-600 max-w-lg text-center leading-relaxed" data-testid="text-page-description">
        Coming soon. Stay tuned for our open-source AI agents.
      </p>
      <a
        href="/"
        className="mt-8 font-mono text-sm text-indigo-500 hover:underline"
        data-testid="link-back-home"
      >
        &larr; Back to home
      </a>
    </div>
  );
}
