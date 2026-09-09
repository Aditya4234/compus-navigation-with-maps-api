import { aiAPI } from "@/lib/api";
export const aiService = {
  chat: async (message: string) => {
    const { data } = await aiAPI.chat({ query: message });
    return data as { answer?: string; response?: string; location?: any; suggestedActions?: string[] };
  },
};
