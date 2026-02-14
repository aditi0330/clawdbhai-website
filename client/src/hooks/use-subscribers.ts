import { useMutation } from "@tanstack/react-query";
import { api, type InsertSubscriber } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";

export function useCreateSubscriber() {
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: InsertSubscriber) => {
      // Validate with Zod before sending if possible, or trust api wrapper
      // In this case, we send the raw data and let the backend/fetch handle it
      // but strictly we should use the schema to parse if we wanted client-side validation logic here
      
      const res = await fetch(api.subscribers.create.path, {
        method: api.subscribers.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        if (res.status === 409) {
          throw new Error("You are already subscribed to the newsletter!");
        }
        const errorData = await res.json();
        throw new Error(errorData.message || "Failed to subscribe");
      }

      return await res.json();
    },
    onSuccess: () => {
      toast({
        title: "Welcome aboard! 🚀",
        description: "You've successfully joined the list. Check your inbox specifically on Thursday.",
        className: "bg-green-50 border-green-200 text-green-900",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Something went wrong",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}
