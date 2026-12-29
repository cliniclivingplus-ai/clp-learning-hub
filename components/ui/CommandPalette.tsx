"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { navIcon, type NavItem } from "./SidebarNav";

/** Jump anywhere by typing. Opens from the rail or with Ctrl K / Cmd K. */
export default function CommandPalette({
  items, open, onClose,
}: { items: NavItem[]; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);

  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term ? items.filter((i) => i.label.toLowerCase().includes(term)) : items;
  }, [items, query]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) { setQuery(""); setIndex(0); dialog.showModal(); }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const visit = (item: NavItem | undefined) => {
    if (!item) return;
    onClose();
    router.push(item.href);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setIndex((i) => Math.min(i + 1, matches.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setIndex((i) => Math.max(i - 1, 0)); }
    if (e.key === "Enter") { e.preventDefault(); visit(matches[index]); }
  };

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      aria-label="Go to a page"
      className="card popover rise mx-auto mt-[14vh] w-[calc(100%-2rem)] max-w-lg backdrop:bg-black/45 backdrop:backdrop-blur-[4px]"
      style={{ color: "var(--foreground)" }}
    >
      <div onKeyDown={onKeyDown}>
        <div className="flex items-center gap-3 px-5 border-b" style={{ borderColor: "var(--border-light)" }}>
          <MagnifyingGlass size={20} weight="bold" style={{ color: "var(--foreground-muted)" }} />
          <input
            autoFocus value={query}
            onChange={(e) => { setQuery(e.target.value); setIndex(0); }}
            placeholder="Go to a page" aria-label="Search pages"
            role="combobox" aria-expanded="true" aria-controls="palette-list"
            aria-activedescendant={matches[index] ? `palette-${index}` : undefined}
            className="flex-1 h-16 bg-transparent text-lg !shadow-none !outline-none"
          />
        </div>
        <ul id="palette-list" role="listbox" aria-label="Pages" className="p-2.5 max-h-[46vh] overflow-y-auto">
          {matches.map((item, i) => {
            const IconComponent = navIcon(item);
            const active = i === index;
            return (
              <li
                key={item.href} id={`palette-${i}`} role="option" aria-selected={active}
                onMouseMove={() => setIndex(i)} onClick={() => visit(item)}
                className="flex items-center gap-3.5 h-12 px-3.5 rounded-xl text-[15px] font-semibold cursor-pointer"
                style={active ? { background: "var(--primary-light)", color: "var(--primary)" } : undefined}
              >
                <IconComponent size={20} weight={active ? "fill" : "bold"} />
                {item.label}
              </li>
            );
          })}
          {matches.length === 0 && (
            <li className="px-3.5 py-6 text-[15px] text-center" style={{ color: "var(--foreground-muted)" }}>No page is called that.</li>
          )}
        </ul>
      </div>
    </dialog>
  );
}
