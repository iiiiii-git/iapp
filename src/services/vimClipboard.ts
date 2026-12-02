import { Vim } from '@replit/codemirror-vim';

let clipboardSyncInitialized = false;

export async function syncSystemClipboardToVim(): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.readText) return;
  try {
    const raw = await navigator.clipboard.readText();
    if (!raw) return;

    const normalized = raw.replace(/\r\n/g, '\n');
    const rc = Vim.getRegisterController();
    const currentUnnamed = rc.unnamedRegister.toString().replace(/\r\n/g, '\n');

    if (normalized !== currentUnnamed) {
      rc.unnamedRegister.setText(normalized, false, false);
      rc.getRegister('+').setText(normalized, false, false);
    }
  } catch {
    /* Lecture presse-papier ignoree si la fenetre n'est pas focalisee */
  }
}

export function initVimSystemClipboard(): void {
  if (clipboardSyncInitialized) return;
  clipboardSyncInitialized = true;

  const rc = Vim.getRegisterController();
  const originalPushText = rc.pushText.bind(rc);

  rc.pushText = (
    registerName: string | null | undefined,
    operator: string,
    text: string,
    linewise?: boolean,
    blockwise?: boolean
  ) => {
    originalPushText(registerName, operator, text, linewise, blockwise);
    if (registerName === '_') return;

    const syncedText = rc.unnamedRegister.toString();
    if (registerName !== '+') {
      rc.getRegister('+').setText(
        syncedText,
        rc.unnamedRegister.linewise,
        rc.unnamedRegister.blockwise
      );
      if (syncedText && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(syncedText).catch(() => {});
      }
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => {
      void syncSystemClipboardToVim();
    });
  }

  if (typeof document !== 'undefined') {
    const scheduleSync = () => {
      setTimeout(() => {
        void syncSystemClipboardToVim();
      }, 30);
    };
    document.addEventListener('copy', scheduleSync);
    document.addEventListener('cut', scheduleSync);
  }
}
