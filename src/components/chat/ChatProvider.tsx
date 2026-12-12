import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";

import { answer, type ChatFilters, type Reply } from "@/lib/finance/assistant";

export const MAX_MESSAGE_LENGTH = 500;
/** Pausa curta para o estado de carregamento ficar visível; a resposta em si é local. */
const RESPONSE_DELAY_MS = 500;

export interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
  reply?: Reply;
  /** Presente quando a resposta falhou; guarda o que é preciso para tentar de novo. */
  failed?: { question: string; filters: ChatFilters };
}

interface ChatContextValue {
  messages: ChatMessage[];
  loading: boolean;
  send: (question: string, filters: ChatFilters) => void;
  retry: (messageId: number) => void;
  reset: () => void;
}

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const nextId = useRef(1);
  const generation = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const respond = useCallback((question: string, filters: ChatFilters) => {
    setLoading(true);
    const startedIn = generation.current;
    timer.current = setTimeout(() => {
      if (generation.current !== startedIn) return;
      let message: ChatMessage;
      try {
        const reply = answer(question, filters);
        message = { id: nextId.current++, role: "assistant", text: reply.text, reply };
      } catch (error) {
        console.error(error);
        message = {
          id: nextId.current++,
          role: "assistant",
          text: "Não consegui montar esta resposta por um erro interno. Nenhum valor foi estimado.",
          failed: { question, filters },
        };
      }
      setMessages((current) => [...current, message]);
      setLoading(false);
    }, RESPONSE_DELAY_MS);
  }, []);

  const send = useCallback(
    (question: string, filters: ChatFilters) => {
      const text = question.trim();
      if (text === "" || text.length > MAX_MESSAGE_LENGTH || loading) return;
      setMessages((current) => [...current, { id: nextId.current++, role: "user", text }]);
      respond(text, filters);
    },
    [loading, respond],
  );

  const retry = useCallback(
    (messageId: number) => {
      const failed = messages.find((m) => m.id === messageId)?.failed;
      if (!failed || loading) return;
      setMessages((current) => current.filter((m) => m.id !== messageId));
      respond(failed.question, failed.filters);
    },
    [loading, messages, respond],
  );

  const reset = useCallback(() => {
    generation.current += 1;
    if (timer.current) clearTimeout(timer.current);
    setMessages([]);
    setLoading(false);
  }, []);

  const value = useMemo(
    () => ({ messages, loading, send, retry, reset }),
    [messages, loading, send, retry, reset],
  );
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat(): ChatContextValue {
  const value = useContext(ChatContext);
  if (!value) throw new Error("useChat precisa estar dentro de ChatProvider.");
  return value;
}