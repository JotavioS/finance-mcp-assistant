import { AlertTriangle, Database, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Logo } from "@/components/layout/Logo";

import type { ChatMessage } from "./ChatProvider";
import { ReplyBlocks } from "./ReplyBlocks";

export function MessageItem({
  message,
  onRetry,
}: {
  message: ChatMessage;
  onRetry: (id: number) => void;
}) {
  if (message.role === "user") {
    return (
      <li className="flex justify-end">
        <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm text-primary-foreground shadow-sm">
          <span className="sr-only">Você: </span>
          {message.text}
        </p>
      </li>
    );
  }

  if (message.failed) {
    return (
      <li className="flex gap-2.5">
        <Logo className="mt-1 size-7" />
        <div role="alert" className="min-w-0 max-w-full rounded-2xl rounded-tl-md border border-destructive/40 bg-debt-soft px-4 py-3">
          <p className="flex items-start gap-2 text-sm font-medium text-destructive">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {message.text}
          </p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => onRetry(message.id)}>
            <RotateCcw aria-hidden="true" />
            Tentar novamente
          </Button>
        </div>
      </li>
    );
  }

  const reply = message.reply;
  return (
    <li className="flex gap-2.5">
      <Logo className="mt-1 hidden size-7 sm:block" />
      <article className="grid min-w-0 flex-1 gap-2.5 rounded-2xl rounded-tl-md border bg-secondary/50 px-3.5 py-3 sm:px-4">
        <p className="text-sm leading-relaxed">
          <span className="sr-only">Assistente: </span>
          {message.text}
        </p>
        {reply ? (
          <>
            <ReplyBlocks blocks={reply.blocks} />
            {reply.notes.length > 0 ? (
              <ul className="space-y-0.5 text-xs text-muted-foreground">
                {reply.notes.map((note) => (
                  <li key={note}>• {note}</li>
                ))}
              </ul>
            ) : null}
            <footer className="flex items-start gap-2 border-t pt-2 text-xs text-muted-foreground">
              <Database className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden="true" />
              <p className="min-w-0">
                <span className="font-semibold text-foreground">Fonte:</span> {reply.source}.{" "}
                <span className="font-semibold text-foreground">Período:</span> {reply.period}.
              </p>
            </footer>
          </>
        ) : null}
      </article>
    </li>
  );
}

export function LoadingMessage() {
  return (
    <li className="flex gap-2.5" role="status">
      <Logo className="mt-1 hidden size-7 sm:block" />
      <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border bg-secondary/50 px-4 py-3 text-sm text-muted-foreground">
        <span className="flex gap-1" aria-hidden="true">
          {[0, 150, 300].map((delay) => (
            <span
              key={delay}
              className="typing-dot size-1.5 rounded-full bg-primary"
              style={{ animationDelay: `${delay}ms` }}
            />
          ))}
        </span>
        Lendo o snapshot local…
      </div>
    </li>
  );
}