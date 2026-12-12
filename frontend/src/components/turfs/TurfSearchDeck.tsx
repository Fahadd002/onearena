"use client";

import type { Ref } from "react";

import StarBorder from "@/components/ui/StarBorder";
import { SearchBar } from "./SearchBar";
import { SearchField } from "./SearchField";
import { TimeBuckets } from "./TimeBuckets";
import { TurfDateColumn } from "./TurfDateColumn";
import { useTurfExplorer } from "./TurfExplorerProvider";

export function TurfSearchDeck({
  deckRef,
  atTop = false,
}: {
  deckRef?: Ref<HTMLDivElement>;
  atTop?: boolean;
}) {
  const {
    area,
    setArea,
    location,
    setLocation,
    bucket,
    setBucket,
    filters,
    setFilters,
    geo,
    locating,
    findNearby,
    radius,
    setRadius,
    today,
    date,
    setDate,
    range,
    dateOptionKey,
    selectDateOption,
    resetAll,
  } = useTurfExplorer();

  /* When the deck pins it stands in for the navbar. The deck box itself stays
     exactly as wide as the page column, so the controls line up with the rows;
     the background layer and bottom rule extend across the viewport. `top` is
     transitioned with the navbar's hide duration so the handoff does not jump;
     the surface, padding and rule crossfade. */
  return (
    <div ref={deckRef}
      className={`sticky z-[55] border border-transparent py-2 px-2 transition-[top,background-color,border-color,padding] duration-500 ease-[cubic-bezier(0.4,0,0.2,1)]
        ${atTop ? "top-0" : "top-16"} 
        ${atTop ? "rounded-none border-x-0 border-y-0 bg-transparent" : "rounded-xl border-white/20 bg-card/5 backdrop-blur-md"}`
      }
    >
      {/* Premium animated border — a non-interactive overlay that traces the
          deck's perimeter. Pointer-events stay off so the sticky deck and its
          controls behave exactly as before. */}
      <StarBorder
        as="div"
        aria-hidden
        color="#f59e0b"
        trailColor="#b45309"
        theme="light"
        duration={5}
        thickness={2.5}
        radius={12}
        glow={1}
        trailLength={0.5}
        stars={2}
        sparkle
        hover="none"
        clickPulse={false}
        backgroundColor="transparent"
        borderColor="transparent"
        className={`pointer-events-none !absolute inset-0 z-30 !block !rounded-xl !p-0 ${
          atTop ? "!rounded-none" : ""
        }`}
      />

      <span
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 left-1/2 -z-10 w-screen -translate-x-1/2 bg-background transition-opacity duration-[400ms] ease-out ${atTop ? "opacity-100" : "opacity-0"
          }`}
      />
      <span
        aria-hidden
        className={`pointer-events-none absolute bottom-0 left-1/2 h-px w-screen -translate-x-1/2 bg-border transition-opacity duration-[400ms] ease-out ${atTop ? "opacity-100" : "opacity-0"
          }`}
      />

      <div className="mx-auto w-full max-w-screen-2xl">
        <div className="grid grid-cols-1 items-start gap-2 lg:grid-cols-2">
          {/* Left: date presets + date strip (shared with the admin book-slot deck) */}
          <TurfDateColumn
            today={today}
            optionKey={dateOptionKey}
            onOption={selectDateOption}
            range={range}
            value={date}
            onDateChange={setDate}
          />

          {/* Right: controls, time buckets, and search */}
          <div className="flex min-w-0 flex-col gap-1.5 lg:border-l lg:border-border/50 lg:pl-3">
            <SearchBar
              location={location}
              onLocation={setLocation}
              geo={geo}
              locating={locating}
              onNearby={findNearby}
              radius={radius}
              onRadius={setRadius}
              filters={filters}
              onFilters={setFilters}
            />
            <TimeBuckets value={bucket} onChange={setBucket} />
            <SearchField area={area} onArea={setArea} onReset={resetAll} />
          </div>
        </div>
      </div>

      {/* Rows pass behind the pinned deck: a short fade under it keeps a row from looking sliced off as it disappears. */}
      {atTop && (
        <span
          aria-hidden
          className="pointer-events-none absolute -bottom-6 left-1/2 h-6 w-screen -translate-x-1/2 bg-gradient-to-b from-background to-transparent"
        />
      )}
    </div>
  );
}
