/**
 * What: "Delete <file>?" confirmation, explaining what deleting does.
 * Used by: FilesCard (open when a file is set, closed when null).
 * Uses: hooks/use-delete-file.
 *
 * Example: file = org01-energy-note.md, click Delete -> toast
 *   "Deleted. Retired v3; now on v4." and the dialog closes.
 */
import { Loader2 } from 'lucide-react';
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
import type { SourceFile } from '../data.types';
import { useDeleteFile } from '../hooks/use-delete-file';

export function DeleteFileDialog(props: {
  file: SourceFile | null;
  onClose: () => void;
}) {
  const del = useDeleteFile(props.onClose);
  return (
    <Dialog open={!!props.file} onOpenChange={(o) => !o && props.onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {props.file?.fileName}?</DialogTitle>
          <DialogDescription>
            Chat stops finding it at once, the stored file is removed, and every
            version that used it is retired. Models trained on those versions
            should be retrained. This is logged and cannot be undone (you can
            upload the file again).
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>
            Cancel
          </DialogClose>
          <Button
            variant="destructive"
            disabled={del.isPending}
            onClick={() => props.file && del.mutate(props.file.id)}
          >
            {del.isPending && <Loader2 className="animate-spin" />}
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
