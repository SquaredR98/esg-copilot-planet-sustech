/**
 * Chat: every answer shows its status and verified sources (file, page/row,
 * quote, link). TODO: streaming (SSE), model-version picker, feedback reason
 * dialog.
 */
import { useMutation } from '@tanstack/react-query';
import {
  ExternalLink,
  SendHorizontal,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { ChatAnswer } from '@esg/shared/schemas';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { api, getToken } from '@/lib/api';
import { cn } from '@/lib/utils';

type Turn =
  { role: 'user'; text: string } | { role: 'assistant'; answer: ChatAnswer };

const STATUS_LABEL: Record<ChatAnswer['status'], string> = {
  answered: 'Answered',
  partial: 'Partly supported',
  not_found: 'Not found',
  needs_clarification: 'Needs clarification',
  refused: 'Off topic',
};

export default function ChatPage() {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [question, setQuestion] = useState('');
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(
    // Braces: return nothing. Newer browsers return a Promise from
    // scrollIntoView, and React would take that for a clean-up function.
    () => {
      bottom.current?.scrollIntoView({ behavior: 'smooth' });
    },
    // Not read inside: the effect must RUN whenever a new turn arrives.
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
    [turns],
  );

  // Creates the conversation on the server. Does NOT clear the screen: on
  // the first question it runs after the question is already shown.
  const startConversation = async () => {
    const r = await api<{ conversationId: string }>('/api/conversations', {
      method: 'POST',
      json: {},
    });
    setConversationId(r.conversationId);
    return r.conversationId;
  };
  const newConversation = () => {
    setConversationId(null);
    setTurns([]);
  };

  const ask = useMutation({
    mutationFn: async (q: string) => {
      const id = conversationId ?? (await startConversation());
      return api<ChatAnswer>(`/api/conversations/${id}/messages`, {
        method: 'POST',
        json: { question: q },
      });
    },
    onMutate: (q) => setTurns((t) => [...t, { role: 'user', text: q }]),
    onSuccess: (answer) =>
      setTurns((t) => [...t, { role: 'assistant', answer }]),
    onError: (e) => toast.error((e as Error).message),
  });

  const submit = () => {
    const q = question.trim();
    if (!q || ask.isPending) return;
    setQuestion('');
    ask.mutate(q);
  };

  return (
    <div className="mx-auto flex h-[calc(100svh-57px)] max-w-3xl flex-col px-4">
      <div className="flex items-center justify-between py-3">
        <p className="text-sm text-muted-foreground">
          Answers come only from your documents and the shared ESG library, with
          sources.
        </p>
        <Button variant="outline" size="sm" onClick={newConversation}>
          New conversation
        </Button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto pb-4">
        {turns.map((t, i) =>
          t.role === 'user' ? (
            <div
              key={i}
              className={cn(
                'ml-auto w-fit max-w-[80%] rounded-lg px-4 py-2',
                'bg-primary text-primary-foreground',
              )}
            >
              {t.text}
            </div>
          ) : (
            <AnswerCard key={i} a={t.answer} />
          ),
        )}
        {ask.isPending && (
          <p className="text-sm text-muted-foreground">
            Searching sources and writing an answer…
          </p>
        )}
        <div ref={bottom} />
      </div>

      <div className="flex gap-2 border-t py-3">
        <Textarea
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about ESG or your documents…"
          rows={2}
          maxLength={2000}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <Button
          onClick={submit}
          disabled={ask.isPending || !question.trim()}
          aria-label="Send"
        >
          <SendHorizontal />
        </Button>
      </div>
    </div>
  );
}

function AnswerCard({ a }: { a: ChatAnswer }) {
  const [rated, setRated] = useState<1 | -1 | null>(null);

  // Opening a file needs the auth header, so fetch it and open the blob (a
  // plain link can't send the token).
  const openSource = async (url: string) => {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    if (!res.ok) return toast.error('Could not open the file');
    const page = new URL(url, location.origin).searchParams.get('page');
    window.open(
      URL.createObjectURL(await res.blob()) + (page ? `#page=${page}` : ''),
      '_blank',
    );
  };

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2">
          <Badge variant={a.status === 'answered' ? 'default' : 'secondary'}>
            {STATUS_LABEL[a.status]}
          </Badge>
          <span className="text-xs text-muted-foreground">
            model {a.modelVersion} · {a.requestId}
          </span>
        </div>
        <p className="whitespace-pre-wrap">{a.answer}</p>
        {!!a.removedStatements?.length && (
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">
              {a.removedStatements.length} statement(s) removed: the sources did
              not back them
            </summary>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {a.removedStatements.map((s, i) => (
                <li key={i} className="line-through">
                  {s}
                </li>
              ))}
            </ul>
          </details>
        )}

        {a.sources.length > 0 && (
          <ol className="space-y-2 border-t pt-3 text-sm">
            {a.sources.map((s) => (
              <li
                key={s.id}
                className={cn(
                  'flex gap-2 rounded-md p-2',
                  'border-l-4 border-citation bg-citation-muted',
                )}
              >
                <span className="font-semibold text-citation">[{s.id}]</span>
                <div className="flex-1">
                  <button
                    type="button"
                    onClick={() => openSource(s.openUrl)}
                    className={cn(
                      'inline-flex items-center gap-1',
                      'font-medium hover:underline',
                    )}
                  >
                    {s.file} ·{' '}
                    {s.page != null
                      ? `page ${s.page}`
                      : `${s.sheet} row ${s.rows}`}{' '}
                    <ExternalLink className="size-3" />
                  </button>
                  <blockquote
                    className={cn(
                      'mt-1 border-l-2 pl-2',
                      'text-muted-foreground',
                    )}
                  >
                    “{s.quote}”
                  </blockquote>
                  <span className="text-xs text-muted-foreground">
                    sha256 {s.fileSha256}… ·{' '}
                    {s.checked ? 'quote verified' : 'not verified'}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        )}

        <div className="flex gap-1">
          {([1, -1] as const).map((r) => (
            <Button
              key={r}
              variant={rated === r ? 'secondary' : 'ghost'}
              size="icon-sm"
              disabled={rated !== null}
              aria-label={r === 1 ? 'Helpful' : 'Not helpful'}
              onClick={() => {
                setRated(r);
                toast.success(
                  'Thanks for the feedback',
                ); /* TODO: needs message id from API */
              }}
            >
              {r === 1 ? <ThumbsUp /> : <ThumbsDown />}
            </Button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
