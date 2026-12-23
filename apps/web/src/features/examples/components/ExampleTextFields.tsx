/**
 * What: the Question and Answer boxes of the edit dialog, and the quote
 *   (shown, not editable).
 * Used by: EditExampleDialog.
 */
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { Example } from '../examples.types';

export function ExampleTextFields(props: {
  e: Example;
  question: string;
  answer: string;
  onQuestion: (v: string) => void;
  onAnswer: (v: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor="q">Question</Label>
        <Textarea
          id="q"
          value={props.question}
          onChange={(ev) => props.onQuestion(ev.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="a">Answer</Label>
        <Textarea
          id="a"
          rows={4}
          value={props.answer}
          onChange={(ev) => props.onAnswer(ev.target.value)}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Quote [{props.e.sourceNo}]: “{props.e.quote}”
      </p>
    </div>
  );
}
