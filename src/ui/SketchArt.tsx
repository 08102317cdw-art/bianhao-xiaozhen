import type { ReactNode } from "react";
import "./sketch-art.css";

export function InkDrawing({ children, className, viewBox, weight }: {
  children: ReactNode;
  className?: string;
  viewBox: string;
  weight: number;
}) {
  return (
    <svg className={className} viewBox={viewBox} aria-hidden="true" focusable="false">
      <g fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </g>
    </svg>
  );
}

export function CitySketch({ className }: { className: string }) {
  return (
    <InkDrawing className={`city-sketch ${className}`} viewBox="0 0 400 228" weight={2.3}>
      <path className="ink-wash" d="m30 160 63-47 88 15 63 33 102-35 35 35-91 46-162 8zM91 62l58 1 1 78-57-10zM211 27l65 3-2 113-61 13z" />
      <path className="ink-faint" d="M32 158 146 208l95-8 130-51M13 169l125 53 104-10M31 191l45 19m-27-21 45 21m-27-20 42 20m190-28 47-21m-37 27 52-25M51 136V97l21-9 18 5m61 16 26-14v-9l23-6 12 6m64 2 14-8 20 9v28m35-3V90l21-7 22 8v48" />
      <path d="m78 132 2-62 17-10 53 1 2 83m-56-82-1 69m3-71v-8l26 1v8m2-10V39m-7 3h16m-47 69v-8m0-9v-9M199 150l-1-107 15-16 61 2 2 117m-63-117 1 121m-11-99v10m0 10v10m0 10v10m42-74V17h12v11m-6-13V9m-29 35h41m-41 18h41m-41 19h41m-41 18h41m-41 19h41m-36-73v7m13-7v7m14-7v7m-27 11v7m13-7v7m14-7v7m-27 12v7m13-7v7m14-7v7m-27 11v7m13-7v7m14-7v7M106 77h34m-34 16h34m-34 16h34m-29-30v7m12-7v7m12-7v7m-24 9v7m12-7v7m12-7v7m-24 9v7m12-7v7m12-7v7" />
      <path d="M10 155c44-23 82-27 121-15 41 12 65 45 112 47 35 2 66-12 147-48m-379 3c46-21 85-25 124-13 47 14 68 43 109 45 36 1 82-19 146-48m-216 35v26l9 3v-24m110 13v21l8-3v-21m-62 11v22l8 1v-22" />
      <path className="ink-mark" d="M15 149c13-6 24-10 36-13m12-3 20-3m13 0 20 4m12 3 20 7m12 6 16 9m11 6 18 8m15 5 17 3m12 0 19-2m14-3 21-7m13-5 19-8m14-6 18-8m13-6 10-4M227 105l7-9m6 9 7-9m6 9 7-9" />
      <path d="M311 143v-30q0-14 14-14h9m-13 0 14 1-4 5h-10m34 24v-20m0 0 15-6 3 7-16 6m8-9 5-2m-316 54v-27q0-12 12-12h5m-9 0h12l-3 4h-9" />
      <path className="ink-faint" d="m120 111 10 1v8l-10-1zm-13 3 7 1m128 8 13-1v9l-13 1zm4 4 4-1M56 145l8-10m4 8 8-11m4 10 9-12m218 43 9-11m3 7 10-13m3 8 10-13m3 7 10-13" />
      <path className="ink-mark" d="m322 101 10 1m-5 13 6-4" />
      <path className="ink-faint" d="m316 109-5 8m14-8-8 11m-264 5-4 7m14-7-6 8M15 155l21-8m89-14 18 6m62-97 8-8m58 108 1-19m1 62 26-7" />
    </InkDrawing>
  );
}

const caseMotifs = [
  <>
    <path className="ink-wash" d="m45 20 44-4 5 57-48 5z" />
    <path d="m38 22 43-5 6 57-45 4zM49 32l22-2m-19 13 21-2m-20 13 12-1m-9 12 6-1m-11-42-1-5q0-6 5-6l12-1q5 0 6 5v4" />
    <path className="ink-mark" d="m70 57 7 6 14-16m-1 29 4-3" />
  </>,
  <>
    <path className="ink-wash" d="m42 24 49 3-2 39-52-5z" />
    <path d="m31 25 46-5 3 29m-48 0-1-24m8 9 23-3m-22 9 12-1m-13 15 49 5-3 27-50-5z" transform="translate(1 -7)" />
    <path d="M45 57a4 4 0 1 0 8 0 4 4 0 0 0-8 0zm-2 13q6-9 12 1m7-12 16 2m-16 4 12 1" />
    <path className="ink-mark" d="M74 45q15-7 22 5m-1-5 1 6-7-1" />
  </>,
  <>
    <path className="ink-wash" d="m33 33 25 4-3 30-25-4zM70 38l25-5 7 31-25 5z" />
    <path d="m33 33 25 4-3 30-25-4zm37 5 25-5 7 31-25 5zM45 35l4-17 12 1m21 17-2-17-12-1" />
    <path className="ink-mark" d="m44 43-1 13m-6-7 13 2m34-7 3 13m-8-5 13-2m-25 20 5 6m-11-4 2 7" />
  </>,
  <>
    <path className="ink-wash" d="M47 66V20l42 2-1 45z" />
    <path d="m46 18 43 2-1 52-44-3zM52 62q4-8 12-10l2-5-6-2-1-8q0-10 9-10 8 0 11 10l-5 1-2 9 5 5q6 4 8 10" />
    <path className="ink-mark" d="m32 30 8-2m-9 10 8-2m-9 10 8-2m38-4q20-7 21 5 0 8-21 5" />
  </>,
  <>
    <path className="ink-wash" d="m32 29 21-1 5 6 34-1 1 35-61 1z" />
    <path d="m32 29 21-1 5 6 34-1 1 35-61 1zm9 28 36-1m-36 6 24-1m-27-25V20l37-1 9 8v6" />
    <path className="ink-mark" strokeWidth="5" d="m42 47 37-1m-33 2 29-1" />
  </>,
  <>
    <path className="ink-wash" d="m45 24 10-4 8 13 8-12 12 4 2 16 6 8-1 22-54 1 1-24 7-8z" />
    <path d="m45 24 10-4 8 13 8-12 12 4 2 16 6 8-1 22-54 1 1-24 7-8zM63 34v37M42 52l15 1m13 0 14-1m-41 9 13 1m14 0 13-1" />
    <path className="ink-mark" d="m87 27 5-7m0 13 10-2m-8 8 6 4" />
  </>,
  <>
    <path className="ink-wash" d="m33 29 60 1v15l-60-2z" />
    <path d="M36 71V25l7-5 7 5v10m31-1V24l7-5 7 5v46M34 34l63 2-1 13-62-2zm16 15v22m31-21v21m-50 0 24 1m21-1h23" />
    <path className="ink-mark" d="m45 45 7-9m8 10 7-9m8 9 7-9" />
  </>,
  <>
    <path className="ink-wash" d="m54 22 28-2-4 53-23-8z" />
    <path d="M38 66V17l44 2v53M38 65l16-1 1-43 22 5v55l-23-16m15-16v6m10 17 13 1" />
    <path className="ink-mark" d="m38 71-5 4m-6 0-3 3m16 2-4 5m14-7-3 5m36-45 11-13m-8 21 13-2" />
  </>,
  <>
    <path className="ink-wash" d="m42 26 42 2-2 46-43-1z" />
    <path d="m42 26 42 2-2 46-43-1zm7 9 28 2-1 15-28-1zm0 24 13 1m-13 5 12 1m9-5a3 3 0 1 0 6 0 3 3 0 0 0-6 0zM51 26V18m6 8v-6m6 7v-6m6 6v-7" />
    <path className="ink-mark" d="m51 44 4 0 3-5 4 9 4-6 3 3 4 0" />
  </>,
  <><path className="ink-wash" d="m40 21 43-3 4 53-44 3z" /><path d="m40 21 43-3 4 53-44 3zM48 17v9m9-10v9m11-9v8m-17 13 24-2m-24 11 14-1" /><path className="ink-mark" d="m64 54 5 5 10-13" /></>,
  <><path className="ink-wash" d="m34 46 25-23 30 23m-48-5v27h40V41m-29 26V49h13v18" /><path d="m34 46 25-23 30 23m-48-5v27h40V41m-29 26V49h13v18" /><path className="ink-mark" d="M82 17q-6 12 8 14-9 5-14-3-2-7 6-11z" /></>,
  <><path className="ink-wash" d="m36 62 7-15 7 3-6 15zm11-23 7-13 5 4-5 13zm19 17 7-15 7 4-7 14zm12-21 6-12 6 4-6 12z" /><path d="m36 62 7-15 7 3-6 15zm11-23 7-13 5 4-5 13zm19 17 7-15 7 4-7 14zm12-21 6-12 6 4-6 12z" /><path className="ink-mark" d="m32 75 48-9" /></>,
  <><path className="ink-wash" d="m35 30 41-9 14 17-4 21-42 12z" /><path d="m35 30 41-9 14 17-4 21-42 12zM44 37l7-2m6 10 20-5m-18 12 12-3" /><path className="ink-mark" d="m73 25 7-10 9 3" /></>,
  <><path className="ink-wash" d="m32 68 2-43 23-2 1 43zm33-1 1-44 22 2 1 44zm-15-22 2 1m18 0 2 0" /><path d="m32 68 2-43 23-2 1 43zm33-1 1-44 22 2 1 44zm-15-22 2 1m18 0 2 0" /><path className="ink-mark" d="M40 17q20-10 39 0m-6-8 7 8-10 1" /></>,
  <><path className="ink-wash" d="m38 70 16-39 14 39zm8-19 15 10m-17 3 16-11m-6-23V17m14 15q9-7 0-15m7 20q15-13 0-25" /><path d="m38 70 16-39 14 39zm8-19 15 10m-17 3 16-11m-6-23V17m14 15q9-7 0-15m7 20q15-13 0-25" /><path className="ink-mark" d="m39 73 41-1" /></>,
  <><path className="ink-wash" d="m32 49 11-13 13 12m-20-4v17h16V44m12 5 13-13 14 12m-23-4v17h17V44" /><path d="m32 49 11-13 13 12m-20-4v17h16V44m12 5 13-13 14 12m-23-4v17h17V44" /><path className="ink-mark" d="M44 24v-6m-11 8-4-4m24 3 4-4m17-6q-4 10 8 12-8 3-11-3-2-5 3-9z" /></>,
  <><path className="ink-wash" d="m24 30 77-14m-41 7 2 10m-10 0 23-4 13 13-3 22-33 6-9-12zm-6 11 36-7m-26 7 2 13m12-16 2 13" /><path d="m24 30 77-14m-41 7 2 10m-10 0 23-4 13 13-3 22-33 6-9-12zm-6 11 36-7m-26 7 2 13m12-16 2 13" /><path className="ink-mark" d="m53 59 25-4" /></>,
];

const transitionMotifs = {
  free: <>
    <path className="ink-wash" d="m29 54 29-31 8 13 25-14-3 39-38 13z" />
    <path d="m30 31 19-10 20 10 26-9-2 40-25 11-19-9-19 8zm19-10v43m20-33-1 42" />
    <path className="ink-mark" d="m36 59 9-11 13 4 14-10 14 1m-6-6 7 6-8 5" />
  </>,
  night: <>
    <path className="ink-wash ink-moon" d="M69 10c-10 9-11 24 0 33 5 4 12 5 18 2-5 10-17 16-29 12-12-4-19-16-15-28 3-11 13-18 26-19z" />
    <path className="ink-moon" d="M69 10c-10 9-11 24 0 33 5 4 12 5 18 2-5 10-17 16-29 12-12-4-19-16-15-28 3-11 13-18 26-19z" />
    <path d="m21 78 84-2m-83 1V64l17-2v15m0-7 17-1v8m31-1V63l14 2v11M28 67v4m6-4v3m65-1v3" />
    <path className="ink-mark ink-animated" d="m93 15 .3 9m-5-4 10-.2M29 32v7m-4-4 8 .2m48-8 0 .1" />
  </>,
  attack: <>
    <path className="ink-wash" d="m34 27 57 1 1 43-58-2z" />
    <path d="m32 26 61 2-1 43-59-2zM41 36l10-1m-10 1v7m43-7v8m0-8h-7M42 60l9 1m-9-1v-7m41 8v-8m0 8h-7" />
    <path className="ink-mark ink-animated" pathLength="1" d="m34 64 21-19 7 8 9-15 21-11M56 46l-8-8m14 16 6 10m2-26 2-10" />
  </>,
};

export function CaseSketch({ motif, className = "" }: {
  motif: number | keyof typeof transitionMotifs;
  className?: string;
}) {
  return (
    <InkDrawing className={`case-sketch ${className}`} viewBox="0 0 128 90" weight={2.35}>
      <path className="ink-faint" strokeWidth="1.45" d="m12 37 9-8m-8 13 10-9m82 30 10-8m-11 14 11-8M18 77l12-1m69-54 10-1m-6-5 7-1" />
      {typeof motif === "number" ? caseMotifs[motif] ?? transitionMotifs.free : transitionMotifs[motif]}
    </InkDrawing>
  );
}
