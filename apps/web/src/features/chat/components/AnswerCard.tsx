/**
 * What: one answer: status badge, model + request id, the text, removed
 *   statements, sources, feedback.
 * Used by: ChatThread.
 * Uses: RemovedStatements, SourceList, FeedbackButtons.
 *
 * Example (real): [Answered] model base · req_b69c4e71
 *   41,500 litres [4]
 *   [4] org01-energy-note.md · page 1 … quote verified
 * The request id is the same one in the API log: quote it when reporting
 * a wrong answer.
 */
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { STATUS_LABEL } from '../chat.labels';
import type { ChatAnswer } from '../chat.types';
import { FeedbackButtons } from './FeedbackButtons';
import { RemovedStatements } from './RemovedStatements';
import { SourceList } from './SourceList';

export function AnswerCard({ a }: { a: ChatAnswer }) {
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
        <RemovedStatements items={a.removedStatements} />
        <SourceList sources={a.sources} />
        <FeedbackButtons messageId={a.messageId} />
      </CardContent>
    </Card>
  );
}
