import { CheckIcon, CopyIcon, FileTextIcon } from 'lucide-react';
import { useId, useMemo, useState } from 'react';

import { serializeShowdown, type GameContext, type TeamMember } from '@/domain';
import { writeClipboardText } from '@/features/share';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Label,
  Textarea,
} from '@/ui';

export interface ShowdownExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  team: { readonly name: string; readonly members: readonly TeamMember[] };
  ctx: GameContext;
}

/** Canonical Showdown export text, read-only, with a copy button. */
export function ShowdownExportDialog({ open, onOpenChange, team, ctx }: ShowdownExportDialogProps) {
  const textId = useId();
  const text = useMemo(() => serializeShowdown(team.members, ctx.data, ctx), [team.members, ctx]);
  const [copied, setCopied] = useState(false);
  const empty = text.trim() === '';

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setCopied(false);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileTextIcon aria-hidden className="size-5 text-accent-text" />
            Export to Showdown
          </DialogTitle>
          <DialogDescription>
            Paste this into Pokémon Showdown: Teambuilder → New team → Import from text.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor={textId}>{team.name}</Label>
          <Textarea
            id={textId}
            readOnly
            value={empty ? '' : text}
            placeholder="This team has no Pokémon yet."
            rows={14}
            spellCheck={false}
            onFocus={(event) => {
              event.currentTarget.select();
            }}
            className="[field-sizing:fixed] max-h-[50dvh] min-h-64 resize-none numeric text-sm leading-relaxed"
          />
        </div>
        <DialogFooter>
          <Button
            variant="primary"
            disabled={empty}
            onClick={() => {
              void writeClipboardText(text).then(setCopied);
            }}
          >
            {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
            {copied ? 'Copied' : 'Copy text'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
