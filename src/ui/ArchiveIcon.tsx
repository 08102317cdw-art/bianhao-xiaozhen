const symbols = {
  book: "M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14M5 9l4 .5M5 13l4 .5M15 9.5l4-.5m-4 4.5 4-.5",
  folder: "M2 8V5h7l3 3h9v3M2 8v11h18l2-8H5l-3 8",
  bell: "M12 3v1M5 12a7 7 0 0 1 14 0q0 4 2 5H3q2-1 2-5m5 8q2 2.5 4 0",
  right: "m9 5 7 7-7 7",
  back: "M21 12H3l7-7m-7 7 7 7",
  arrow: "M3 12h18l-7-7m7 7-7 7",
  play: "M6 3v18l14-9z",
  check: "m4 12 5 5 11-11",
  place: "M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0m-5 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
};
export function ArchiveIcon({name}: {name: keyof typeof symbols}) {
  return <svg className="archive-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={symbols[name]} /></svg>;
}

export function DetectiveMark() {
  return <svg viewBox="0 0 64 64" aria-hidden="true" fill="currentColor">
    <circle cx="27" cy="26" r="21.5" stroke="currentColor" strokeWidth="3" fill="none"/>
    <path d="m41 43 4-4 5 5-4 4zm5 7 6-6 10 10q3 3-1 6t-6-1zM12 26l4-2 4-11q1-4 7-1 7-3 8 2l3 10 5 2q-14 4-31 0m6 3q8 2 18 0l-2 5 6 2-7 5-3 1-3-4-3 4-3-1-7-5 6-2z" fillRule="evenodd"/>
    <path fill="#102023" d="M18 20q8 2 18 0l1 3q-9 2-20 0zm2 10 6 2-3 1zm14 0-3 3-3-1z"/>
  </svg>;
}
