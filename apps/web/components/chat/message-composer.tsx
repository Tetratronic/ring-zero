"use client";

import { useRef, useState } from "react";
import { LoaderCircle, Lock, Send } from "lucide-react";
import { toast } from "sonner";
import { sendChatMessage, type ChatMessage } from "@/lib/chat-api";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { getErrorMessage } from "./chat-utils";

const MAX_MESSAGE_LENGTH = 5000;

export function MessageComposer({
  conversationId,
  disabled = false,
  disabledMessage = null,
  onSent,
  onSendFailed,
}: {
  conversationId: string;
  disabled?: boolean;
  disabledMessage?: string | null;
  onSent: (message: ChatMessage) => void;
  onSendFailed?: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const trimmed = draft.trim();
  const canSend =
    !disabled && !sending && trimmed.length > 0 && trimmed.length <= MAX_MESSAGE_LENGTH;

  async function submitMessage() {
    if (!canSend) return;

    setSending(true);
    try {
      const message = await sendChatMessage(conversationId, trimmed);
      setDraft("");
      onSent(message);
    } catch (error) {
      toast.error(getErrorMessage(error));
      onSendFailed?.();
    } finally {
      setSending(false);
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submitMessage();
      }}
      className="border-t border-border/60 px-3 pt-2.5 pb-3 sm:px-4 sm:pt-3 sm:pb-3.5"
    >
      {disabled && disabledMessage && (
        <div
          role="status"
          className="mb-2.5 flex items-center gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
        >
          <Lock className="size-3.5 shrink-0" aria-hidden="true" />
          <span>{disabledMessage}</span>
        </div>
      )}
      <InputGroup data-disabled={disabled ? "true" : undefined} className="min-h-20 max-h-40">
        <InputGroupTextarea
          ref={textareaRef}
          aria-label="Write a message"
          placeholder={disabled ? "Messaging is unavailable" : "Write a message…"}
          value={draft}
          maxLength={MAX_MESSAGE_LENGTH}
          rows={2}
          disabled={disabled || sending}
          aria-describedby="chat-composer-count"
          onChange={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void submitMessage();
            }
          }}
        />
        <InputGroupAddon align="block-end" className="justify-between border-t border-border/60">
          <InputGroupText id="chat-composer-count">
            {draft.length}/{MAX_MESSAGE_LENGTH}
          </InputGroupText>
          <InputGroupButton
            type="submit"
            size="icon-sm"
            aria-label="Send message"
            disabled={!canSend}
          >
            {sending
              ? <LoaderCircle className="animate-spin" aria-hidden="true" />
              : <Send aria-hidden="true" />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {!disabled && (
        <p className="mt-2 px-1 text-[11px] text-muted-foreground">
          Enter to send · Shift+Enter for a new line
        </p>
      )}
    </form>
  );
}
