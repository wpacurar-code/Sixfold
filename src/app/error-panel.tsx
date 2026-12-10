import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { CircleAlertIcon, ClipboardCopyIcon, RotateCcwIcon } from 'lucide-react';

import { isDataLoadError } from '@/data/loaders';
import { Button, toast } from '@/ui';

import { errorDetails } from './error-details';

function describe(error: unknown): { title: string; body: string } {
  if (isDataLoadError(error)) {
    return error.kind === 'network'
      ? {
          title: "We couldn't reach the Pokémon data",
          body: 'Check your connection and try again. Your saved teams are safe in this browser.',
        }
      : {
          title: "The Pokémon data didn't load properly",
          body: 'This usually clears up after a refresh, especially right after an update. Your saved teams are safe.',
        };
  }
  return {
    title: 'Something went wrong on this page',
    body: "It's on our side, not yours. Your saved teams are stored separately and weren't affected.",
  };
}

/** Route error boundary: says what happened in plain words, offers retry and a bug report. */
export function ErrorPanel({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const { title, body } = describe(error);
  const details = errorDetails(error);

  const retry = () => {
    reset();
    void router.invalidate();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(details);
      toast.success('Error details copied');
    } catch {
      toast.error("Couldn't copy automatically", {
        description: 'Open "Technical details" below and copy the text from there.',
      });
    }
  };

  return (
    <div role="alert" className="mx-auto flex w-full max-w-xl flex-col gap-5 px-4 py-16">
      <div className="grid size-10 place-items-center rounded-md border border-subtle bg-danger-soft text-danger">
        <CircleAlertIcon aria-hidden className="size-5" />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold text-fg">{title}</h1>
        <p className="text-md text-muted">{body}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={retry}>
          <RotateCcwIcon aria-hidden />
          Try again
        </Button>
        <Button variant="outline" onClick={() => void copy()}>
          <ClipboardCopyIcon aria-hidden />
          Copy details
        </Button>
      </div>
      <details className="rounded-md border border-subtle bg-surface text-sm">
        <summary className="cursor-pointer px-3 py-2 text-muted select-none hover:text-fg">
          Technical details
        </summary>
        <pre className="max-h-64 overflow-auto border-t border-subtle px-3 py-2 numeric text-xs whitespace-pre-wrap text-muted">
          {details}
        </pre>
      </details>
    </div>
  );
}
