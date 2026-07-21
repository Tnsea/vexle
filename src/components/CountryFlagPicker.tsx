"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";

type CountryFlagLink = Readonly<{
  code: string;
  country: string;
  href: string;
}>;

function normalizeSearchValue(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en-US");
}

export function CountryIntentLink({
  href,
  children,
  className,
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const prefetch = () => router.prefetch(href);
  return (
    <Link
      className={className}
      href={href}
      prefetch={false}
      onFocus={prefetch}
      onPointerEnter={prefetch}
      onTouchStart={prefetch}
    >
      {children}
    </Link>
  );
}

export function CountryFlagPicker({
  countries,
}: {
  countries: readonly CountryFlagLink[];
}) {
  const [query, setQuery] = useState("");
  const sortedCountries = useMemo(
    () => [...countries].sort((left, right) =>
      left.country.localeCompare(right.country, "en", { sensitivity: "base" })),
    [countries],
  );
  const normalizedQuery = normalizeSearchValue(query.trim());
  const visibleCountries = normalizedQuery
    ? sortedCountries.filter(({ country }) =>
      normalizeSearchValue(country).includes(normalizedQuery))
    : sortedCountries;

  return (
    <div className="grid gap-2 sm:gap-3">
      <span className="font-bold">Choose a country</span>
      <details className="dropdown w-full">
        <summary className="btn btn-primary w-full justify-between">
          Browse all {countries.length} countries
          <span aria-hidden="true">↓</span>
        </summary>
        <div className="dropdown-content z-20 mt-2 w-full border border-base-content/25 bg-base-100 shadow-lg">
          <div className="border-b border-base-content/15 p-2">
            <label className="input input-sm w-full">
              <span aria-hidden="true">⌕</span>
              <input
                aria-label="Search countries"
                autoComplete="off"
                onChange={(event) => setQuery(event.currentTarget.value)}
                placeholder="Search countries"
                type="search"
                value={query}
              />
            </label>
            <p className="mt-2 px-1 text-xs text-base-content/60" aria-live="polite">
              {visibleCountries.length} {visibleCountries.length === 1 ? "country" : "countries"}
            </p>
          </div>
          <ul className="menu menu-sm max-h-64 w-full flex-nowrap overflow-y-auto p-2">
            {visibleCountries.map((country) => (
              <li key={country.code}>
                <CountryIntentLink href={country.href}>{country.country}</CountryIntentLink>
              </li>
            ))}
            {visibleCountries.length === 0 ? (
              <li className="px-3 py-4 text-sm text-base-content/60">No countries found.</li>
            ) : null}
          </ul>
        </div>
      </details>
    </div>
  );
}
