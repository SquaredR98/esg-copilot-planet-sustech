/**
 * What: the question box and Send button at the bottom. Enter sends,
 *   Shift+Enter makes a new line; empty questions are not sent.
 * Used by: ChatPage.
 *
 * Example: type "How much diesel was used in backup generators?" + Enter
 *   -> onAsk('How much diesel was used in backup generators?'), box cleared.
 */
import { SendHorizontal } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

const MAX_CHARS = 2000; // same limit as the API (AskRequest)

export function QuestionBox(props: {
  isAsking: boolean;
  onAsk: (q: string) => void;
}) {
  const [question, setQuestion] = useState('');
  const submit = () => {
    const q = question.trim();
    if (!q || props.isAsking) return;
    setQuestion('');
    props.onAsk(q);
  };
  return (
    <div className="flex gap-2 border-t py-3">
      <Textarea
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
        placeholder="Ask about ESG or your documents…"
        rows={2}
        maxLength={MAX_CHARS}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <Button
        onClick={submit}
        disabled={props.isAsking || !question.trim()}
        aria-label="Send"
      >
        <SendHorizontal />
      </Button>
    </div>
  );
}
