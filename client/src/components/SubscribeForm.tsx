import { useState } from "react";
import { useCreateSubscriber } from "@/hooks/use-subscribers";
import { Loader2, ArrowRight } from "lucide-react";
import { insertSubscriberSchema } from "@shared/schema";
import { z } from "zod";

interface SubscribeFormProps {
  className?: string;
  buttonText?: string;
  placeholder?: string;
  variant?: "minimal" | "card";
}

export function SubscribeForm({ 
  className = "", 
  buttonText = "JOIN FREE",
  placeholder = "Enter your email",
  variant = "minimal"
}: SubscribeFormProps) {
  const [email, setEmail] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const { mutate, isPending } = useCreateSubscriber();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    // Client-side validation using the shared schema
    const result = insertSubscriberSchema.pick({ email: true }).safeParse({ email });

    if (!result.success) {
      setValidationError(result.error.errors[0].message);
      return;
    }

    mutate({ email }, {
      onSuccess: () => setEmail("")
    });
  };

  return (
    <form onSubmit={handleSubmit} className={`relative group ${className}`}>
      <div className={`flex flex-col sm:flex-row gap-2 ${variant === 'card' ? 'p-1' : ''}`}>
        <div className="relative flex-grow">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={placeholder}
            className={`
              w-full px-4 py-3 sm:py-4 outline-none transition-all duration-200
              bg-white text-black placeholder:text-gray-400
              border border-gray-200 focus:border-green-500 focus:ring-1 focus:ring-green-500
              ${variant === 'card' ? 'rounded-md shadow-sm' : 'rounded-none shadow-sm'}
              font-mono text-sm sm:text-base
            `}
            disabled={isPending}
          />
          {validationError && (
            <span className="absolute -bottom-6 left-0 text-xs text-red-500 font-mono animate-in fade-in slide-in-from-top-1">
              {validationError}
            </span>
          )}
        </div>
        
        <button
          type="submit"
          disabled={isPending}
          className={`
            px-6 py-3 sm:py-4 font-bold tracking-tight
            flex items-center justify-center gap-2
            transition-all duration-200
            ${isPending ? 'opacity-80 cursor-wait' : 'hover:-translate-y-0.5 hover:shadow-lg'}
            ${variant === 'card' 
              ? 'bg-black text-white rounded-md hover:bg-gray-900 border border-transparent' 
              : 'bg-white text-black border border-gray-200 hover:border-green-500 hover:text-green-600 shadow-sm rounded-none'}
          `}
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              {buttonText}
              {variant === 'card' && <ArrowRight className="w-4 h-4" />}
            </>
          )}
        </button>
      </div>
      <p className="mt-6 text-xs text-gray-400 font-mono text-center sm:text-left">
        No spam. Unsubscribe anytime.
      </p>
    </form>
  );
}
