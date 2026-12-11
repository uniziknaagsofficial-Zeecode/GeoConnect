// A styled dropdown that replaces <select>, whose open list the browser draws
// itself and cannot be styled. It follows the WAI-ARIA "select-only combobox"
// pattern: focus stays on the button, and the arrow keys move through the list.
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from './Icon';

export interface SelectOption {
  value: string;
  /** Plain text: shown on the button and used for type-to-find. */
  text: string;
  /** Richer content for the list, if wanted. Defaults to `text`. */
  label?: ReactNode;
}

interface SelectProps {
  /** Give the button this id so a <label htmlFor> names it. */
  id?: string;
  /** Names the list for screen readers, e.g. "Filter by level". */
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  /** Extra classes for the button, e.g. "input input--sm". */
  className?: string;
  disabled?: boolean;
}

// The list opens in the top layer, so it is never clipped by an
// overflow:hidden section and always sits above open dialogs.
const supportsPopover = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;

export function Select({ id, label, value, options, onChange, className, disabled }: SelectProps) {
  const autoId = useId();
  const triggerId = id ?? `${autoId}-button`;
  const listId = `${autoId}-list`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typed = useRef({ text: '', at: 0 });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const found = options.findIndex((option) => option.value === value);
  const selectedIndex = found === -1 ? 0 : found;
  const last = options.length - 1;

  const show = (index = selectedIndex) => {
    if (disabled) return;
    setActive(index);
    setOpen(true);
  };
  const choose = (index: number) => {
    const option = options[index];
    if (option && option.value !== value) onChange(option.value);
    setOpen(false);
  };

  // Place the list under the button, or above it when there is no room below.
  useLayoutEffect(() => {
    const list = listRef.current;
    const trigger = triggerRef.current;
    if (!open || !list || !trigger) return;
    if (supportsPopover && !list.matches(':popover-open')) list.showPopover();

    const place = () => {
      const box = trigger.getBoundingClientRect();
      list.style.minWidth = `${Math.max(box.width, 176)}px`;
      const { offsetWidth: width, offsetHeight: height } = list;
      const gap = 6;
      const roomBelow = window.innerHeight - box.bottom - gap;
      const below = roomBelow >= height + 8 || roomBelow >= box.top;
      list.style.top = `${below ? box.bottom + gap : box.top - gap - height}px`;
      list.style.left = `${Math.min(Math.max(8, box.left), window.innerWidth - width - 8)}px`;
      list.dataset.placement = below ? 'below' : 'above';
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      if (supportsPopover && list.matches(':popover-open')) list.hidePopover();
    };
  }, [open]);

  // Close when someone clicks or taps anywhere else.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || listRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  // Typing letters jumps to the next option that starts with them.
  const findByText = (char: string) => {
    const now = Date.now();
    const state = typed.current;
    state.text = now - state.at > 600 ? char : state.text + char;
    state.at = now;
    const from = open ? active : selectedIndex;
    const query = state.text.toLowerCase();
    const step = state.text.length === 1 ? 1 : 0;
    for (let i = 0; i < options.length; i++) {
      const index = (from + step + i) % options.length;
      if (options[index]?.text.toLowerCase().startsWith(query)) return index;
    }
    return -1;
  };

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const { key } = event;
    const printable = key.length === 1 && key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey;
    const go = (index: number) => {
      event.preventDefault();
      setActive(Math.min(last, Math.max(0, index)));
    };

    if (!open) {
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
        event.preventDefault();
        show();
      } else if (key === 'Home' || key === 'End') {
        event.preventDefault();
        show(key === 'Home' ? 0 : last);
      } else if (printable) {
        const match = findByText(key);
        if (match !== -1) show(match);
      }
      return;
    }

    switch (key) {
      case 'ArrowDown':
        go(active + 1);
        break;
      case 'ArrowUp':
        if (event.altKey) {
          event.preventDefault();
          choose(active);
        } else go(active - 1);
        break;
      case 'Home':
        go(0);
        break;
      case 'End':
        go(last);
        break;
      case 'PageDown':
        go(active + 10);
        break;
      case 'PageUp':
        go(active - 10);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        choose(active);
        break;
      case 'Escape':
        // Close the list only, not a dialog it sits in.
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        break;
      case 'Tab':
        choose(active);
        break;
      default:
        if (printable) {
          const match = findByText(key);
          if (match !== -1) setActive(match);
        }
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        className={['select__trigger', className].filter(Boolean).join(' ')}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        // A button clicks on Space key-up; the keydown handler has already acted.
        onKeyUp={(event) => event.key === ' ' && event.preventDefault()}
        onBlur={(event) => {
          if (!listRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
        }}
      >
        <span className="select__value">{options[selectedIndex]?.text}</span>
        <Icon name="chevronDown" className="select__chevron" />
      </button>
      <ul
        ref={listRef}
        id={listId}
        role="listbox"
        aria-label={label}
        tabIndex={-1}
        popover={supportsPopover ? 'manual' : undefined}
        hidden={!supportsPopover && !open}
        className="select__list"
        // Keep focus on the button while choosing with the mouse.
        onPointerDown={(event) => event.preventDefault()}
      >
        {options.map((option, index) => (
          <li
            key={option.value}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === selectedIndex}
            data-active={(open && index === active) || undefined}
            className="select__option"
            onPointerMove={() => active !== index && setActive(index)}
            onClick={() => choose(index)}
          >
            <span className="select__option-label">{option.label ?? option.text}</span>
            <Icon name="check" className="select__check" />
          </li>
        ))}
      </ul>
    </>
  );
}
