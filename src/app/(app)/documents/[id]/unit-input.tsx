"use client";

import { useId, useState } from "react";
import { cellInputClass } from "@/components/v2/form";
import { UNIT_SUGGESTIONS } from "@/lib/documents/units";

// 明細の「単位」欄（チケット41）。候補から選べて、自由にも打てる。
//
// <datalist> を使わないのは、入力済みの文字で候補が絞り込まれるため。
// 初期値に「式」が入っているので、開いても「式」しか出てこない。

export function UnitInput({
  value,
  onType,
  onPick,
}: {
  value: string;
  /** 文字を打ったとき（未保存の変更は <form onChange> が拾う） */
  onType: (unit: string) => void;
  /** 候補を選んだとき（change が起きないので、呼び出し側で未保存の変更を数える） */
  onPick: (unit: string) => void;
}) {
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  function show() {
    setOpen(true);
    setActive(-1);
  }
  function pick(unit: string) {
    if (unit !== value) onPick(unit);
    setOpen(false);
  }

  return (
    <div className="relative flex flex-col gap-1">
      <label htmlFor={id} className="text-[14px] font-bold text-sub md:sr-only">
        単位
      </label>
      <input
        id={id}
        type="text"
        maxLength={10}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="none"
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        value={value}
        onFocus={show}
        onClick={show}
        onBlur={() => setOpen(false)}
        onChange={(ev) => {
          onType(ev.target.value);
          setOpen(false);
        }}
        onKeyDown={(ev) => {
          // 日本語変換中の矢印・Enter は変換の操作なので横取りしない
          if (ev.nativeEvent.isComposing) return;
          if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
            ev.preventDefault();
            if (!open) return show();
            const count = UNIT_SUGGESTIONS.length;
            const step = ev.key === "ArrowDown" ? 1 : -1;
            setActive((a) => (a < 0 ? (step > 0 ? 0 : count - 1) : (a + step + count) % count));
          } else if (ev.key === "Enter" && open && active >= 0) {
            ev.preventDefault(); // フォームを送信させない
            pick(UNIT_SUGGESTIONS[active]);
          } else if (ev.key === "Escape") {
            setOpen(false);
          }
        }}
        className={cellInputClass}
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="単位の候補"
          className="absolute left-0 top-full z-10 mt-1 w-[120px] rounded-12 border border-line bg-surface-2 p-1 shadow-elev-3"
        >
          {UNIT_SUGGESTIONS.map((unit, i) => (
            <li
              key={unit}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={unit === value}
              // 押した瞬間に入力欄がフォーカスを失うと、click の前に一覧が閉じて選べない
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => pick(unit)}
              className={`flex min-h-[44px] cursor-pointer items-center justify-between rounded-12 px-3 text-[17px] font-bold text-fg hover:bg-white/[0.06] ${
                i === active ? "bg-white/[0.06]" : ""
              }`}
            >
              {unit}
              {unit === value && (
                <span aria-hidden className="text-accent">
                  ✓
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
