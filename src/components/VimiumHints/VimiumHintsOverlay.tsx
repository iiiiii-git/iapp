import React, { useState, useEffect, useCallback } from 'react';
import { useShortcut } from '../../hooks/useShortcut';

interface HintTarget {
  key: string;
  element: HTMLElement;
  rect: DOMRect;
}

const HINT_CHARACTERS = [
  's', 'd', 'f', 'j', 'k', 'l', 'a', 'h', 'g', 'e', 'w', 'r', 'u', 'i', 'o', 'p',
  'q', 'z', 'x', 'c', 'v', 'b', 'n', 'm',
];

function generateHintKeys(count: number): string[] {
  if (count <= 0) return [];
  const chars = HINT_CHARACTERS;
  if (count <= chars.length) {
    return chars.slice(0, count);
  }

  const keys: string[] = [];
  for (let i = 0; i < chars.length; i++) {
    for (let j = 0; j < chars.length; j++) {
      keys.push(`${chars[i]}${chars[j]}`);
      if (keys.length >= count) return keys;
    }
  }
  return keys;
}

export const VimiumHintsOverlay: React.FC = () => {
  const [isActive, setIsActive] = useState<boolean>(false);
  const [hints, setHints] = useState<HintTarget[]>([]);
  const [typedSequence, setTypedSequence] = useState<string>('');

  const scanClickableElements = useCallback(() => {
    console.log("LOG_VIMIUM_HINTS_SCAN");

    const interactiveSelectors = [
      'button:not([disabled])',
      'a[href]',
      'input:not([type="hidden"]):not([disabled])',
      'textarea:not([disabled])',
      'select:not([disabled])',
      '[role="button"]',
      '[role="tab"]',
      '[role="link"]',
      '[role="checkbox"]',
      '[role="menuitem"]',
      '[role="switch"]',
      '[tabindex]:not([tabindex="-1"])',
      '[data-clickable="true"]',
    ];

    const explicitTargets = Array.from(
      document.querySelectorAll<HTMLElement>(interactiveSelectors.join(', '))
    );

    const candidates = explicitTargets.filter((el) => {
      if (el.closest('.vimium-hints-overlay')) return false;
      if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return false;

      const isNativeControl = ['BUTTON', 'INPUT', 'TEXTAREA', 'SELECT', 'A'].includes(el.tagName);
      if (!isNativeControl) {
        const parentControl = el.parentElement?.closest('button, a[href], [role="button"], input, textarea, select');
        if (parentControl) return false;
      }

      return true;
    });
    const visibleTargets: { element: HTMLElement; rect: DOMRect }[] = [];
    const seenRects = new Set<string>();

    for (const el of candidates) {
      if (el.closest('.vimium-hints-overlay')) continue;

      const rect = el.getBoundingClientRect();
      if (rect.width <= 4 || rect.height <= 4) continue;

      if (
        rect.bottom <= 0 ||
        rect.top >= window.innerHeight ||
        rect.right <= 0 ||
        rect.left >= window.innerWidth
      ) {
        continue;
      }

      const style = window.getComputedStyle(el);
      if (
        style.display === 'none' ||
        style.visibility === 'hidden' ||
        parseFloat(style.opacity) <= 0.05
      ) {
        continue;
      }

      const rectKey = `${Math.round(rect.top)}_${Math.round(rect.left)}_${Math.round(rect.width)}_${Math.round(rect.height)}`;
      if (seenRects.has(rectKey)) continue;
      seenRects.add(rectKey);

      visibleTargets.push({ element: el, rect });
    }

    const generatedKeys = generateHintKeys(visibleTargets.length);
    const hintsList: HintTarget[] = visibleTargets.map((target, idx) => ({
      key: generatedKeys[idx],
      element: target.element,
      rect: target.rect,
    }));

    setHints(hintsList);
    setTypedSequence('');
  }, []);

  const scanInputElements = useCallback((): { element: HTMLElement; rect: DOMRect }[] => {
    console.log("LOG_VIMIUM_SCAN_INPUTS");
    const inputSelectors = [
      'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([disabled]):not([readonly])',
      'textarea:not([disabled]):not([readonly])',
      '[contenteditable="true"]',
    ];

    const elements = Array.from(document.querySelectorAll<HTMLElement>(inputSelectors.join(', ')));
    const visibleTargets: { element: HTMLElement; rect: DOMRect }[] = [];
    const seenRects = new Set<string>();

    for (const el of elements) {
      if (el.closest('.vimium-hints-overlay')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 4 || rect.height <= 4) continue;
      if (
        rect.bottom <= 0 ||
        rect.top >= window.innerHeight ||
        rect.right <= 0 ||
        rect.left >= window.innerWidth
      ) {
        continue;
      }
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) <= 0.05) {
        continue;
      }
      const rectKey = `${Math.round(rect.top)}_${Math.round(rect.left)}_${Math.round(rect.width)}_${Math.round(rect.height)}`;
      if (seenRects.has(rectKey)) continue;
      seenRects.add(rectKey);

      visibleTargets.push({ element: el, rect });
    }

    return visibleTargets;
  }, []);

  const handleInsertOrFocusInput = useCallback(() => {
    console.log("LOG_VIM_INSERT_OR_FOCUS_INPUT");
    const visibleInputs = scanInputElements();

    if (visibleInputs.length === 0) {
      return;
    }

    if (visibleInputs.length === 1) {
      const el = visibleInputs[0].element;
      el.focus();
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        const len = el.value.length;
        try {
          el.setSelectionRange(len, len);
        } catch { }
      }
      return;
    }

    const generatedKeys = generateHintKeys(visibleInputs.length);
    const hintsList: HintTarget[] = visibleInputs.map((target, idx) => ({
      key: generatedKeys[idx],
      element: target.element,
      rect: target.rect,
    }));

    setHints(hintsList);
    setTypedSequence('');
    setIsActive(true);
  }, [scanInputElements]);

  useShortcut('vim.insertOrFocusInput', handleInsertOrFocusInput, [handleInsertOrFocusInput]);

  useShortcut('vimium.hints', () => {
    console.log("LOG_VIMIUM_HINTS_ACTIVATED");
    setIsActive((prev) => !prev);
  });

  useEffect(() => {
    if (isActive) {
      if (hints.length === 0) {
        scanClickableElements();
      }
    } else {
      setHints([]);
      setTypedSequence('');
    }
  }, [isActive, scanClickableElements, hints.length]);

  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        console.log("LOG_VIMIUM_HINTS_CANCEL");
        setIsActive(false);
        setTypedSequence('');
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
        setTypedSequence((prev) => prev.slice(0, -1));
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        e.stopPropagation();

        const typedChar = e.key.toLowerCase();
        const nextTyped = (typedSequence + typedChar).toLowerCase();
        setTypedSequence(nextTyped);

        const exactMatch = hints.find((h) => h.key.toLowerCase() === nextTyped);

        if (exactMatch) {
          console.log("LOG_VIMIUM_HINTS_CLICKED", exactMatch.key);
          setIsActive(false);
          setTypedSequence('');

          const el = exactMatch.element;

          const originalOutline = el.style.outline;
          const originalTransition = el.style.transition;
          el.style.transition = 'all 0.15s ease';
          el.style.outline = '3px solid #7aa2f7';
          el.style.boxShadow = '0 0 16px rgba(122, 162, 247, 0.8)';

          setTimeout(() => {
            el.style.outline = originalOutline;
            el.style.boxShadow = '';
            el.style.transition = originalTransition;
          }, 350);

          if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) {
            el.focus();
            if (el instanceof HTMLInputElement && (el.type === 'text' || el.type === 'search')) {
              el.select();
            }
          }

          el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
          el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
          el.click();

          return;
        }

        const partialMatches = hints.filter((h) => h.key.toLowerCase().startsWith(nextTyped));
        if (partialMatches.length === 0) {
          console.log("LOG_VIMIUM_HINTS_NO_MATCH");
          setIsActive(false);
          setTypedSequence('');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [isActive, hints, typedSequence]);

  if (!isActive) return null;

  const visibleHints = hints.filter((h) =>
    h.key.toLowerCase().startsWith(typedSequence.toLowerCase())
  );

  return (
    <div
      className="vimium-hints-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 999999,
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          position: 'fixed',
          bottom: '28px',
          right: '18px',
          background: '#e0af68',
          color: '#1a1b26',
          padding: '5px 14px',
          borderRadius: '4px',
          fontWeight: 800,
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: '12px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.8)',
          border: '1.5px solid #1a1b26',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          pointerEvents: 'auto',
          zIndex: 10000000,
        }}
      >
        <span>VIMIUM HINTS ({visibleHints.length} cibles)</span>
        {typedSequence && (
          <span
            style={{
              background: '#1a1b26',
              color: '#e0af68',
              padding: '2px 7px',
              borderRadius: '3px',
              fontWeight: 900,
            }}
          >
            {typedSequence.toUpperCase()}
          </span>
        )}
      </div>

      {visibleHints.map((hint) => {
        const keyUpper = hint.key.toUpperCase();
        const typedLen = typedSequence.length;
        const matchedPart = keyUpper.slice(0, typedLen);
        const remainingPart = keyUpper.slice(typedLen);

        const top = Math.max(2, Math.min(window.innerHeight - 24, hint.rect.top - 2));
        const left = Math.max(2, Math.min(window.innerWidth - 30, hint.rect.left - 2));

        return (
          <div
            key={hint.key}
            style={{
              position: 'fixed',
              top: `${top}px`,
              left: `${left}px`,
              background: '#e0af68',
              color: '#1a1b26',
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: '11px',
              fontWeight: 900,
              padding: '1px 5px',
              borderRadius: '3px',
              border: '1.5px solid #1a1b26',
              boxShadow: '0 3px 10px rgba(0, 0, 0, 0.85)',
              zIndex: 10000000,
              lineHeight: '1.2',
              display: 'inline-flex',
              alignItems: 'center',
              letterSpacing: '0.5px',
            }}
          >
            {matchedPart && (
              <span style={{ color: '#7aa2f7', textDecoration: 'underline' }}>
                {matchedPart}
              </span>
            )}
            <span>{remainingPart}</span>
          </div>
        );
      })}
    </div>
  );
};
