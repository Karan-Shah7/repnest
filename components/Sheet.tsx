"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { Icon } from "./Icon";

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: (close: () => void) => ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  const close = () => ref.current?.close();
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="sheet-title" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="sheet-body">
        <header><h2 id="sheet-title" className="wide" tabIndex={-1}>{title}</h2><button type="button" className="round" aria-label="Close" onClick={close}><Icon name="close" /></button></header>
        {children(close)}
      </div>
    </dialog>
  );
}
