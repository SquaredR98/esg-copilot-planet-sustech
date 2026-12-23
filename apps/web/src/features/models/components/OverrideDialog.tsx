/**
 * What: "Publish anyway?" when the quality gate blocks a version (it scores
 *   worse than the live one, or leaked). The admin must write a reason
 *   (5+ characters); the API stores it on the model and in the activity
 *   log.
 * Used by: ModelsCard (open while usePublishModel().blocked is set).
 *
 * Example: blocked 'org01-esg-v3', reason 'Fixes the number errors; the
 *   drop is in off-topic questions only' -> Publish anyway -> Published.
 */
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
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
import { Textarea } from '@/components/ui/textarea';

export function OverrideDialog(props: {
  modelId: string | null;
  busy: boolean;
  onClose: () => void;
  onPublish: (overrideReason: string) => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <Dialog open={!!props.modelId} onOpenChange={(o) => !o && props.onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Blocked by the quality gate</DialogTitle>
          <DialogDescription>
            {props.modelId} scores worse than the live version, or showed data
            it must not. Publish it anyway only with a reason; the reason is
            kept and logged.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          placeholder="Why publish this version anyway?"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            disabled={reason.trim().length < 5 || props.busy}
            onClick={() => props.onPublish(reason.trim())}
          >
            {props.busy && <Loader2 className="animate-spin" />}
            Publish anyway
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
