import { toast } from '@/ui';

/**
 * Write text to the clipboard. Falls back to a hidden textarea + `execCommand('copy')` where the
 * async Clipboard API is missing or refused (insecure origins, some embedded browsers).
 */
export async function writeClipboardText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return legacyCopy(text);
  }
}

function legacyCopy(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.append(area);
  area.select();
  try {
    // Deprecated, but still the only synchronous fallback.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    area.remove();
  }
}

/** Copy and report the outcome as a toast. */
export async function copyWithToast(text: string, success: string): Promise<boolean> {
  const ok = await writeClipboardText(text);
  if (ok) toast.success(success);
  else toast.error('Could not copy. Select the text and copy it manually.');
  return ok;
}
