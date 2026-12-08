"use client";

import { FormEvent, useRef, useState } from "react";
import Link from "next/link";
import { Bot, LoaderCircle, MessageSquareText, Plus, Send, UserRound } from "lucide-react";
import { ApiError, apiFetchJson } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type ChatLanguage = "en" | "zh";
type ChatMessage = { role: "user" | "assistant"; content: string; invoiceIds?: string[]; invoiceCount?: number; hasMore?: boolean };
type SessionResponse = { session_id: string };
type ChatResponse = { message: string; session_id: string; invoice_ids: string[]; invoice_count: number; has_more: boolean };
const PROMPTS: Record<ChatLanguage, string[]> = {
  en: ["Which invoices need review?", "Show recent invoices", "Find invoices with missing totals"],
  zh: ["哪些发票需要复核？", "显示最近处理的发票", "查找缺少总额的发票"],
};

export default function ChatbotPage() {
  const [language, setLanguage] = useState<ChatLanguage>("en");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  async function submitMessage(event?: FormEvent, prompt?: string) {
    event?.preventDefault();
    const content = (prompt ?? draft).trim();
    if (!content || busy) return;
    setDraft(""); setError(null); setBusy(true);
    setMessages((current) => [...current, { role: "user", content }]);
    try {
      const session = sessionId ? { session_id: sessionId } : await apiFetchJson<SessionResponse>("/chatbot/sessions", { method: "POST" });
      setSessionId(session.session_id);
      const response = await apiFetchJson<ChatResponse>("/chatbot/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: content, session_id: session.session_id, language }) });
      setSessionId(response.session_id);
      setMessages((current) => [...current, { role: "assistant", content: response.message, invoiceIds: response.invoice_ids, invoiceCount: response.invoice_count, hasMore: response.has_more }]);
      requestAnimationFrame(() => bottomRef.current?.scrollIntoView({ behavior: "smooth" }));
    } catch (cause) {
      const message = cause instanceof ApiError && cause.status === 404 ? "This conversation expired. Start a new conversation and try again." : cause instanceof Error ? cause.message : "Could not send message.";
      setError(message);
    } finally { setBusy(false); }
  }

  async function newConversation() {
    if (sessionId) await apiFetchJson<void>(`/chatbot/sessions/${sessionId}`, { method: "DELETE" }).catch(() => undefined);
    setSessionId(null); setMessages([]); setError(null); setDraft("");
  }

  return <div className="mx-auto flex h-[calc(100dvh-9rem)] min-h-[520px] max-w-5xl flex-col gap-4">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Invoice assistant</p><h1 className="mt-1 text-2xl font-semibold tracking-tight">Ask about invoices</h1><p className="mt-1 text-sm text-muted-foreground">Ask questions about processed records. Answers can reference matching invoice records.</p></div><div className="flex gap-2"><div className="flex rounded-lg border p-1" role="group" aria-label="Response language"><button onClick={() => setLanguage("en")} className={`rounded-md px-3 py-1.5 text-xs ${language === "en" ? "bg-muted font-medium" : "text-muted-foreground"}`}>English</button><button onClick={() => setLanguage("zh")} className={`rounded-md px-3 py-1.5 text-xs ${language === "zh" ? "bg-muted font-medium" : "text-muted-foreground"}`}>中文</button></div><Button variant="outline" size="sm" onClick={() => void newConversation()}><Plus className="mr-1.5 size-4" />New chat</Button></div></div>
    <Card className="flex min-h-0 flex-1 flex-col shadow-none"><CardHeader className="border-b py-3"><CardTitle className="flex items-center gap-2 text-sm"><MessageSquareText className="size-4" />{language === "zh" ? "发票工作区" : "Invoice workspace"}</CardTitle></CardHeader><CardContent className="flex min-h-0 flex-1 flex-col p-0">
      <div className="flex-1 space-y-4 overflow-y-auto p-4 md:p-6" aria-live="polite">
        {!messages.length ? <div className="mx-auto flex min-h-64 max-w-xl flex-col items-center justify-center text-center"><div className="rounded-full bg-muted p-3"><Bot className="size-5" /></div><h2 className="mt-3 text-base font-medium">{language === "zh" ? "从发票数据开始提问" : "Start with a question about your invoices"}</h2><p className="mt-1 text-sm text-muted-foreground">{language === "zh" ? "回答基于当前已处理的发票记录。" : "Responses are grounded in invoices currently processed in this workspace."}</p><div className="mt-5 flex flex-wrap justify-center gap-2">{PROMPTS[language].map((item) => <button key={item} onClick={() => void submitMessage(undefined, item)} className="rounded-full border px-3 py-2 text-xs transition-colors hover:bg-muted">{item}</button>)}</div></div> : null}
        {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`flex gap-3 ${message.role === "user" ? "justify-end" : "justify-start"}`}><div className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-6 ${message.role === "user" ? "bg-primary text-primary-foreground" : "bg-muted/70"}`}>{message.role === "assistant" ? <Bot className="mb-1 size-4 text-muted-foreground" /> : <UserRound className="mb-1 size-4 opacity-75" />}<p className="whitespace-pre-wrap">{message.content}</p>{message.invoiceIds?.length ? <div className="mt-3 border-t border-foreground/10 pt-2 text-xs">{message.invoiceCount} matching invoice{message.invoiceCount === 1 ? "" : "s"}{message.hasMore ? " · showing a subset" : ""}<div className="mt-1 flex flex-wrap gap-2">{message.invoiceIds.map((id) => <Link key={id} href={`/invoices/${id}`} className="underline underline-offset-2">Open invoice</Link>)}</div></div> : null}</div></div>)}
        {busy ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" />{language === "zh" ? "正在查找发票…" : "Looking through invoices…"}</div> : null}
        {error ? <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive" role="alert">{error}</div> : null}<div ref={bottomRef} />
      </div>
      <form onSubmit={(event) => void submitMessage(event)} className="border-t p-3 md:p-4"><label htmlFor="chat-input" className="sr-only">Message</label><div className="flex items-end gap-2"><textarea id="chat-input" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void submitMessage(); } }} placeholder={language === "zh" ? "输入问题…（Enter 发送，Shift+Enter 换行）" : "Ask about your invoices… (Enter to send)"} rows={1} className="max-h-32 min-h-11 flex-1 resize-y rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" /><Button type="submit" size="icon" aria-label="Send message" disabled={busy || !draft.trim()}><Send className="size-4" /></Button></div><p className="mt-2 text-[11px] text-muted-foreground">{language === "zh" ? "请核对关键字段；AI 回复仅用于辅助检索。" : "Check key fields against the source document before acting on an answer."}</p></form>
    </CardContent></Card>
  </div>;
}
