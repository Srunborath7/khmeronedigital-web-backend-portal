"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

export interface SearchFacet {
  id: string;
  category: string;
  label: string;
  group: "filter" | "groupby" | "search";
  onRemove: () => void;
}

export interface SearchFilterOption {
  id: string;
  label: string;
  active: boolean;
  onToggle: () => void;
}

export interface SearchFilterSection {
  title: string;
  options: SearchFilterOption[];
}

export interface SearchFieldSuggestion {
  key: string;
  label: string;
  onSelect: (query: string) => void;
}

interface OdooSearchBarProps {
  query: string;
  onQueryChange: (q: string) => void;
  facets: SearchFacet[];
  filterSections: SearchFilterSection[];
  groupByOptions?: SearchFilterOption[];
  fieldSuggestions?: SearchFieldSuggestion[];
  onClearAll?: () => void;
  placeholder?: string;
}

export function OdooSearchBar({
  query,
  onQueryChange,
  facets,
  filterSections,
  groupByOptions = [],
  fieldSuggestions = [],
  onClearAll,
  placeholder = "Search...",
}: OdooSearchBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
        setInputFocused(false);
      }
    }
    function handleEscape(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setInputFocused(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const trimmedQuery = query.trim();
  const showSuggestions =
    inputFocused && trimmedQuery.length > 0 && fieldSuggestions.length > 0;

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && query === "" && facets.length > 0) {
      e.preventDefault();
      facets[facets.length - 1].onRemove();
      return;
    }
    if (e.key === "Enter" && trimmedQuery.length > 0) {
      e.preventDefault();
      if (fieldSuggestions.length > 0) {
        fieldSuggestions[0].onSelect(trimmedQuery);
        onQueryChange("");
      }
    }
  }

  const hasAnythingActive = facets.length > 0 || trimmedQuery.length > 0;

  return (
    <div ref={containerRef} className="relative">
      {/* Main Odoo-style Search Box */}
      <div
        onClick={() => inputRef.current?.focus()}
        className={`flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-2xl border bg-white px-3 py-1.5 transition dark:bg-[#111C35] ${
          inputFocused || menuOpen
            ? "border-primary ring-2 ring-primary/15 dark:border-[#22D3EE]/60 dark:ring-[#22D3EE]/15"
            : "border-slate-200/90 dark:border-cyan-500/15"
        }`}
      >
        <svg
          className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m21 21-4.35-4.35" />
        </svg>

        {/* Active Facet Chips */}
        {facets.map((facet) => {
          const categoryBg =
            facet.group === "groupby"
              ? "bg-indigo-600 text-white dark:bg-indigo-500"
              : facet.group === "search"
                ? "bg-slate-600 text-white dark:bg-slate-600"
                : "bg-primary text-white dark:bg-[#0891B2]";

          return (
            <span
              key={facet.id}
              className="inline-flex items-center overflow-hidden rounded-lg border border-slate-200/80 bg-slate-100 text-xs font-medium text-slate-800 dark:border-white/[0.1] dark:bg-[#080F1F] dark:text-slate-200"
            >
              <span className={`px-1.5 py-0.5 text-[11px] font-semibold ${categoryBg}`}>
                {facet.category}
              </span>
              <span className="px-2 py-0.5">{facet.label}</span>
              <button
                type="button"
                aria-label={`Remove ${facet.category}: ${facet.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  facet.onRemove();
                }}
                className="px-1.5 py-0.5 text-slate-400 transition hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-white/[0.08] dark:hover:text-white"
              >
                ×
              </button>
            </span>
          );
        })}

        {/* Free-text input */}
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setInputFocused(true)}
          onChange={(e) => onQueryChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={facets.length === 0 ? placeholder : "Add filter or search..."}
          className="min-w-[160px] flex-1 bg-transparent py-1 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-[#F1F5F9] dark:placeholder:text-slate-500"
        />

        {/* Right Controls */}
        <div className="ml-auto flex items-center gap-1">
          {hasAnythingActive && onClearAll && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClearAll();
              }}
              title="Clear all filters"
              className="rounded-lg px-2 py-1 text-xs font-medium text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-label="Toggle filters and group by menu"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((v) => !v);
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition ${
              menuOpen
                ? "bg-primary/10 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]"
                : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
            }`}
          >
            <svg
              className="h-3.5 w-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            <svg
              className={`h-3 w-3 transition-transform ${menuOpen ? "rotate-180" : ""}`}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>

      {/* Odoo-style Field Search Suggestions Dropdown */}
      {showSuggestions && !menuOpen && (
        <div className="absolute left-0 right-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-200/90 bg-white py-1 shadow-xl dark:border-cyan-500/20 dark:bg-[#111C35]">
          {fieldSuggestions.map((s, idx) => (
            <button
              key={s.key}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                s.onSelect(trimmedQuery);
                onQueryChange("");
              }}
              className={`flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs transition hover:bg-primary/10 dark:hover:bg-[#22D3EE]/10 ${
                idx === 0 ? "bg-slate-50/70 dark:bg-white/[0.03]" : ""
              }`}
            >
              <svg
                className="h-3.5 w-3.5 shrink-0 text-slate-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.35-4.35" />
              </svg>
              <span className="text-slate-600 dark:text-slate-300">
                Search <span className="font-semibold text-slate-900 dark:text-white">{s.label}</span> for:
              </span>
              <span className="font-semibold text-primary dark:text-[#22D3EE]">
                &quot;{trimmedQuery}&quot;
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Odoo-style Two-Column Filters + Group By Popover */}
      {menuOpen && (
        <div className="absolute left-1/2 z-30 mt-1.5 w-[min(42rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xl dark:border-cyan-500/20 dark:bg-[#111C35]">
          <div className="grid gap-5 sm:grid-cols-2">
            {/* Filters Column */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.08] dark:text-slate-400">
                <svg
                  className="h-3.5 w-3.5 text-primary dark:text-[#22D3EE]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                </svg>
                Filters
              </div>

              <div className="space-y-3">
                {filterSections.map((section) => (
                  <div key={section.title} className="space-y-1">
                    <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                      {section.title}
                    </p>
                    <div className="max-h-40 space-y-0.5 overflow-y-auto">
                      {section.options.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={opt.onToggle}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                            opt.active
                              ? "bg-primary/10 font-semibold text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]"
                              : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.05]"
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          {opt.active && (
                            <svg
                              className="h-3.5 w-3.5 shrink-0"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={2.5}
                            >
                              <path d="M20 6 9 17l-5-5" />
                            </svg>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Group By Column */}
            <div className="space-y-4 border-t border-slate-100 pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0 dark:border-white/[0.08]">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-white/[0.08] dark:text-slate-400">
                <svg
                  className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path d="M12 2 2 7l10 5 10-5-10-5Z" />
                  <path d="m2 17 10 5 10-5" />
                  <path d="m2 12 10 5 10-5" />
                </svg>
                Group By
              </div>

              <div className="space-y-0.5">
                {groupByOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={opt.onToggle}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                      opt.active
                        ? "bg-indigo-50 font-semibold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300"
                        : "text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.05]"
                    }`}
                  >
                    <span>{opt.label}</span>
                    {opt.active && (
                      <svg
                        className="h-3.5 w-3.5 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.5}
                      >
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
