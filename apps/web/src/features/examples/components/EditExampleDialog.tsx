/**
 * What: edit an example's question and answer; saving also approves it.
 * Used by: ExampleItem.
 * Uses: hooks/use-update-example, ExampleTextFields.
 *
 * Example: change the answer to "Total electricity consumed across both
 *   plants in FY2025-26 was 12,480 MWh." and Save -> toast "Saved and
 *   approved"; the API rebuilds the training prompt + target.
 * The quote can't be edited: it must stay real text from the source.
 */
import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Example } from '../examples.types';
import { useUpdateExample } from '../hooks/use-update-example';
import { ExampleTextFields } from './ExampleTextFields';

export function EditExampleDialog(props: { e: Example; onClose: () => void }) {
  const { e, onClose } = props;
  const update = useUpdateExample();
  const [question, setQuestion] = useState(e.question);
  const [answer, setAnswer] = useState(e.answer);
  const save = () =>
    update.mutate(
      { id: e.id, question, answer, status: 'approved' },
      {
        onSuccess: () => {
          toast.success('Saved and approved');
          onClose();
        },
      },
    );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit example</DialogTitle>
          <DialogDescription>
            Saving approves it. The source and quote stay the same, so keep the
            answer to what the quote supports.
          </DialogDescription>
        </DialogHeader>
        <ExampleTextFields
          e={e}
          question={question}
          answer={answer}
          onQuestion={setQuestion}
          onAnswer={setAnswer}
        />
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            disabled={update.isPending || !question.trim() || !answer.trim()}
            onClick={save}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
