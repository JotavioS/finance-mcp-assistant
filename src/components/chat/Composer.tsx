import { SendHorizontal } from "lucide-react";
import { useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

import { MAX_MESSAGE_LENGTH } from "./ChatProvider";

export function Composer({
  disabled,
  onSend,
}: {
  disabled: boolean;
  onSend: (text: string) => void;
}) {
  const [text, setText] = useState("");
  const tooLong = text.length > MAX_MESSAGE_LENGTH;
  const canSend = !disabled && !tooLong && text.trim() !== "";

  const submit = () => {
    if (!canSend) return;
    onSend(text);
    setText("");
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    submit();
  };

  // Enter envia; Shift+Enter quebra linha. Ignora Enter durante composição de IME.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={onSubmit} className="border-t bg-card px-3 py-3 sm:px-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <div className="min-w-0">
          <label htmlFor="chat-message" className="sr-only">
            Mensagem
          </label>
          <Textarea
            id="chat-message"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
            placeholder="Pergunte sobre contas, saldos, transações ou gastos…"
            aria-invalid={tooLong}
            aria-describedby="chat-message-help"
            className="max-h-40 min-h-[3.25rem] resize-none bg-background text-base sm:text-sm"
          />
        </div>
        <Button type="submit" size="lg" disabled={!canSend} className="h-[3.25rem] px-4">
          <SendHorizontal aria-hidden="true" />
          <span className="hidden sm:inline">Enviar</span>
          <span className="sr-only sm:hidden">Enviar</span>
        </Button>
      </div>
      <p
        id="chat-message-help"
        className={`mt-1.5 text-xs ${tooLong ? "font-medium text-destructive" : "text-muted-foreground"}`}
      >
        {tooLong
          ? `Mensagem longa demais: ${text.length} de ${MAX_MESSAGE_LENGTH} caracteres. Encurte para enviar.`
          : "Enter envia • Shift+Enter quebra linha • Somente consulta: nenhuma operação é executada"}
      </p>
    </form>
  );
}