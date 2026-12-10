import { CheckIcon, CopyIcon, ExternalLinkIcon, Link2Icon } from 'lucide-react';
import { useId, useMemo, useState } from 'react';

import type { SharedTeam } from '@/domain';
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
} from '@/ui';

import { writeClipboardText } from './clipboard';
import { shareUrlFor } from './url';

export interface ShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  team: SharedTeam;
}

/** The team's share link with a copy button. The whole team travels inside the link. */
export function ShareDialog({ open, onOpenChange, team }: ShareDialogProps) {
  const inputId = useId();
  const url = useMemo(() => shareUrlFor(team), [team]);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const ok = await writeClipboardText(url);
    setCopied(ok);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setCopied(false);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Link2Icon aria-hidden className="size-5 text-accent-text" />
            Share “{team.name}”
          </DialogTitle>
          <DialogDescription>
            Anyone with the link sees a read-only team card and can save a copy. Nothing is
            uploaded: the whole team lives inside the link.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2">
          <Label htmlFor={inputId}>Share link</Label>
          <div className="flex gap-2">
            <Input
              id={inputId}
              readOnly
              value={url}
              onFocus={(event) => {
                event.currentTarget.select();
              }}
              className="h-9 flex-1 px-3 numeric text-sm"
            />
            <Button variant="primary" onClick={() => void copy()} aria-live="polite">
              {copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />}
              {copied ? 'Copied' : 'Copy link'}
            </Button>
          </div>
          <p className="text-xs text-muted">
            {team.members.length} Pokémon · {url.length.toLocaleString()} characters
          </p>
        </div>

        <DialogFooter>
          <Button variant="ghost" asChild>
            <a href={url} target="_blank" rel="noreferrer">
              <ExternalLinkIcon aria-hidden />
              Preview link
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
