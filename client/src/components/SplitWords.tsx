import { Children, cloneElement, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from 'react';

/**
 * Splits heading text into words that rise out of a mask, after the reference
 * sites' split-text reveals. The split happens in React, so headings whose text
 * changes keep working, and the spaces stay real text for screen readers and copy.
 *
 * Inside an element with data-reveal the words rise when it scrolls into view;
 * in an h1 they rise on page load (see .split-w in base.css).
 */
export function SplitWords({ children }: { children: ReactNode }) {
  let index = 0;

  const walk = (node: ReactNode): ReactNode => {
    if (typeof node === 'string' || typeof node === 'number') {
      return String(node)
        .split(/(\s+)/)
        .filter(Boolean)
        .map((part) =>
          /^\s+$/.test(part) ? (
            part
          ) : (
            <span key={index} className="split-w" style={{ '--w': index++ } as CSSProperties}>
              <span className="split-w__i">{part}</span>
            </span>
          ),
        );
    }
    // A space before a line break is invisible, but keeps the words apart for screen readers.
    if (isValidElement(node) && node.type === 'br') return [' ', node];
    if (isValidElement<{ children?: ReactNode }>(node) && node.props.children !== undefined) {
      return cloneElement(node as ReactElement<{ children?: ReactNode }>, undefined, Children.map(node.props.children, walk));
    }
    return node;
  };

  return <>{Children.map(children, walk)}</>;
}
