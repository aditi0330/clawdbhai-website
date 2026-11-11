import { useState } from "react";
import { useCreateSubscriber } from "@/hooks/use-subscribers";
import { Loader2 } from "lucide-react";
import { insertSubscriberSchema } from "@shared/schema";

interface SubscribeFormProps {
  className?: string;
  buttonText?: string;
  placeholder?: string;
  variant?: "minimal" | "card";
  source?: string;       // page/campaign tag stored with the email
  onSuccess?: () => void; // called after successful submission (e.g. redirect)
}

export function SubscribeForm({
  className = "",
  buttonText = "JOIN FREE",
  placeholder = "Enter your email",
  variant = "minimal",
  source,
  onSuccess,
}: SubscribeFormProps) {
  const [email, setEmail] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const { mutate, isPending } = useCreateSubscriber();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const result = insertSubscriberSchema.pick({ email: true }).safeParse({ email });

    if (!result.success) {
      setValidationError(result.error.errors[0].message);
      return;
    }

    mutate({ email, ...(source ? { source } : {}) }, {
      onSuccess: () => {
        setEmail("");
        onSuccess?.();
      },
    });
  };

  return (
    <form onSubmit={handleSubmit} className={`relative ${className}`}>
      <div className="flex flex-col sm:flex-row gap-0">
        <div className="relative flex-grow">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={placeholder}
            data-testid="input-email"
            className="w-full px-4 py-3 outline-none transition-all duration-200 bg-white text-black placeholder:text-gray-400 border border-gray-300 text-sm"
            style={{ fontFamily: "'Inter', sans-serif", borderRight: 'none' }}
            disabled={isPending}
          />
          {validationError && (
            <span className="absolute -bottom-5 left-0 text-xs text-red-500" style={{ fontFamily: "'Inter', sans-serif" }}>
              {validationError}
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={isPending}
          data-testid="button-subscribe"
          className="px-6 py-3 font-bold tracking-[0.15em] flex items-center justify-center gap-2 transition-all duration-200 bg-white text-black border border-gray-300 text-xs uppercase whitespace-nowrap"
          style={{ fontFamily: "'Space Mono', monospace", boxShadow: 'inset -2px -2px 0px 0px rgb(227,227,227)' }}
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            buttonText
          )}
        </button>
      </div>
    </form>
  );
}
