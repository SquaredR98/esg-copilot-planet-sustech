/**
 * What: the dashed "drop files here, or click to choose" box.
 * Used by: UploadCard.
 *
 * Example: drop org01-energy-note.md on it -> onPick([that File]); the box
 *   then shows "org01-energy-note.md".
 */
import { FileUp } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';
import { ACCEPTED_FILE_TYPES } from '../data.labels';

export function DropZone(props: {
  files: File[];
  onPick: (f: File[]) => void;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const pick = (list: FileList | null) => props.onPick(Array.from(list ?? []));
  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        pick(e.dataTransfer.files);
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center gap-2 rounded-lg',
        'border-2 border-dashed p-8 text-center transition-colors',
        isDragging ? 'border-primary bg-accent' : 'hover:bg-muted/50',
      )}
    >
      <FileUp className="size-8 text-muted-foreground" />
      <span className="text-sm">
        {props.files.length
          ? props.files.map((f) => f.name).join(', ')
          : 'Drop files here, or click to choose'}
      </span>
      <input
        type="file"
        multiple
        accept={ACCEPTED_FILE_TYPES}
        className="sr-only"
        onChange={(e) => pick(e.target.files)}
      />
    </label>
  );
}
