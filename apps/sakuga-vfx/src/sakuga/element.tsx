import { useLayoutEffect, useRef } from "react";

/**
 * Renders a vendored <sakuga-*> custom element without ever letting React
 * assign properties on it. React only owns a `display: contents` host span;
 * the element itself is created, given its attributes (and text) and then
 * connected imperatively, so the vendored setters run after setup().
 */
export function SakugaElement({
  tag,
  attrs,
  text,
  elRef,
  className,
}: {
  tag: string;
  attrs?: Record<string, string>;
  text?: string;
  elRef?: (el: HTMLElement | null) => void;
  className?: string;
}) {
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const elRefHolder = useRef(elRef);
  const attrsHolder = useRef<Record<string, string>>(attrs ?? {});
  const textHolder = useRef<string | undefined>(text);
  const prevAttrsRef = useRef<Record<string, string>>({});

  elRefHolder.current = elRef;
  attrsHolder.current = attrs ?? {};
  textHolder.current = text;

  const attrsKey = JSON.stringify(attrs ?? {});

  // Create + connect the element (only when the tag changes).
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const el = document.createElement(tag);
    const initial = attrsHolder.current;

    for (const [name, value] of Object.entries(initial)) {
      el.setAttribute(name, value);
    }
    if (textHolder.current !== undefined) {
      el.textContent = textHolder.current;
    }

    host.appendChild(el);
    prevAttrsRef.current = { ...initial };

    elRefHolder.current?.(el);

    return () => {
      el.remove();
      elRefHolder.current?.(null);
    };
  }, [tag]);

  // Update only changed attributes, always with setAttribute (never properties).
  useLayoutEffect(() => {
    const el = hostRef.current?.firstElementChild as HTMLElement | null | undefined;
    if (!el) return;

    const next = attrsHolder.current;
    const prev = prevAttrsRef.current;

    for (const [name, value] of Object.entries(next)) {
      if (prev[name] !== value) el.setAttribute(name, value);
    }
    for (const name of Object.keys(prev)) {
      if (!(name in next)) el.removeAttribute(name);
    }

    prevAttrsRef.current = { ...next };
  }, [attrsKey]);

  return <span ref={hostRef} className={className} style={{ display: "contents" }} />;
}
