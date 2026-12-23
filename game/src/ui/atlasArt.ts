/**
 * A small, offline paper atlas. Artwork and pin placement use the same equirectangular
 * projection, in degrees east and south. No image requests or map services are needed.
 */
export const coastlines = `
  M-168-65-159-70-151-72-130-69-116-70-98-66-87-69-79-62-91-61-95-56-86-51-80-54-77-61-69-59-62-54-56-46-64-47-68-44-73-41-77-37-81-32-80-25-83-27-85-30-92-29-96-27-98-22-96-18-92-19-91-22-87-21-88-16-84-15-83-10-78-8-78-6-86-9-94-14-102-17-109-23-112-29-115-31-111-23-121-33-125-42-124-49-130-55-139-59-145-61-152-59-166-54-158-59-165-60-162-63z
  M-85-69l-4-6 14-1 11 5 1 7-7 1-5-5z M-125-73l8-5 9 3-1 4z M-109-78l19-2 4 5-15 3z M-87-81l17-3 11 3-10 4-9 1z
  M-72-78l17-5 28 1 11 5-3 8-9 1-9 5-7 4-6-5-1-7-10-3z
  M-84-22l8-1 4 4-7-1z M-74-19l5-1 3 2-6 1z
  M-79-8l8-4 11 3 11 8 6 4 8 4-3 9-4 7-6 2-4 9-7 5-3 7-4 5 2 5-9-4 1-12-2-6 2-8-2-10-4-4-5-10 4-5z
  M-18-15l6-8 3-7 11-6 10-1 3 4 8 1 3-2 7 2 3 7 5 9 5 5 6-1-4 8-6 6-3 7 2 6-5 4-4 10-6 6-7 1-6-9-1-7-3-5 2-5-3-7 1-5-8-1-8 2-8-3-4-5z
  M49 12l1 5-4 10-3-3 1-7z
  M-9-36-9-44-1-43-4-48 2-50 5-54 10-53 9-56 16-55 22-58 25-62 21-64 15-57 9-56 5-61 10-67 19-71 31-72 40-69 36-65 51-69 60-73 68-70 85-72 101-77 117-70 132-69 146-65 167-69 179-63 170-59 163-59 159-51 155-55 158-60 149-60 138-54 141-49 132-43 129-36 126-35 124-40 120-40 122-31 119-26 112-21 106-21 109-12 105-9 103-13 100-14 100-8 104-2 102-1 98-7 95-15 91-21 86-21 81-16 78-8 76-8 72-19 67-24 58-25 55-29 49-30 52-25 58-23 56-18 45-13 42-15 36-25 34-31 36-36 29-36 26-39 32-42 39-41 40-44 31-46 28-42 25-40 23-36 19-40 15-44 13-45 17-40 16-38 12-41 9-44 5-43 3-41 0-39-4-36z
  M-7-50l2-8 3-2 3 5-1 4z M-11-51l1-4 3-1 1 4z M-24-64l3-3 7 2-3 3z
  M130-31l2-4 6-1 3-6 2 4-4 5-6 1z M141-43l3-2 2 3-4 1z
  M120-18l3 3-3 4-1-4z M124-10l3 4-4 2z M80-9l2 4-3-1z
  M95-5l7 4 5 7-6-2z M105 6l10 1 2 2-11-1z M109-1l7-5 3 5-4 6-5-2z M119-1l4-2-1 4 3 4-5-1z M124 9l5-1-2 2z M131-1l8 1 10 6 2 4-6-2-7-3-4 1z
  M113 22l6-3 5-5 5 1 2-4 6 1-2 4 4 2 4-8 2 6 3 3 3 6 3 3-4 7-5 4-6-1-5-4-2-3-8 1-7 3-4-3z
  M144 41l4 1-2 3z M166 46l5-5 3 1-3 4z M173 41l1-5 3 2-2 4z`;

/** Stacked paper coast, sunlit mountains, small waves and the compass rose. */
export function atlasArt(): string {
  const hills = [[-116, -47], [-108, -33], [-72, 21], [-68, 42], [80, -36], [91, -36], [12, -46], [28, -66], [69, -58], [108, -52], [37, 6], [146, 30]];
  const forests = [[-141, -67], [-119, -56], [-80, -46], [-64, 0], [-49, 10], [16, 1], [25, 8], [48, -57], [101, -57], [116, -42], [135, 24]];
  return `<svg class="atlas-art" viewBox="-180 -90 360 180" aria-hidden="true" preserveAspectRatio="none">
    <defs>
      <linearGradient id="ocean" x2=".25" y2="1"><stop stop-color="#5fcaca"/><stop offset=".55" stop-color="#34afb9"/><stop offset="1" stop-color="#167ea1"/></linearGradient>
      <linearGradient id="grass" x2=".2" y2="1"><stop stop-color="#c9df9e"/><stop offset=".5" stop-color="#9fd287"/><stop offset="1" stop-color="#68b583"/></linearGradient>
      <pattern id="waves" width="29" height="19" patternUnits="userSpaceOnUse">
        <path d="M1 5q1 1 2 0t2 0t2 0m10 10q1 1 2 0t2 0" fill="none" stroke="#fff" stroke-width=".55" stroke-linecap="round" opacity=".28"/>
      </pattern>
      <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M0 30V0h30" stroke="#effeff" stroke-width=".45" fill="none" opacity=".45"/></pattern>
      <path id="land" d="${coastlines}"/>
      <g id="peak">
        <path d="M-5 2 0-5 5 2z" fill="#427969"/><path d="M-5 2 0-5 1 2z" fill="#70a176"/><path d="M-2.5-1.5 0-5 2.5-1.5 1-2 0-1-1-2z" fill="#fffde7"/>
      </g>
      <g id="pines">
        <path d="M-4 0-2-4 0 0zM0 1 2-4 4 1z" fill="#338466"/>
        <path d="M-2 3 0-2 2 3z" fill="#45996c"/>
      </g>
      <g id="sailboat">
        <path d="M-4 1h8L2 3h-4z" fill="#124872"/>
        <path d="M0 0V-6l-4 6z" fill="#fffbd6"/>
        <path d="M1 0v-5l3 5z" fill="#ff9068"/>
        <path d="M-5 4q1 1 2 0t2 0t2 0t2 0t2 0" stroke="#cdf5ea" stroke-width=".5" fill="none"/>
      </g>
    </defs>
    <rect x="-180" y="-90" width="360" height="180" fill="url(#ocean)"/>
    <rect x="-180" y="-90" width="360" height="180" fill="url(#waves)"/>
    <rect x="-180" y="-90" width="360" height="180" fill="url(#grid)"/>
    <g stroke-linejoin="round">
      <use href="#land" fill="#0c8092" stroke="#158a9f" stroke-width="3" y="1.6"/>
      <use href="#land" fill="#e8bd7a" stroke="#88e1d1" stroke-width="3.6"/>
      <use href="#land" fill="url(#grass)" stroke="#ffebb3" stroke-width="1.5" y="-.6"/>
    </g>
    <path d="M-12-17-5-26 7-31 14-27 24-29 32-22 34-14 15-16 5-13zM119 24l10-5 11 4 5 9-15-4-9 1z" fill="#e7d28a" />
    <path d="M-7-20q6-6 12 0-6-3-12 0M8-24q6-6 12 0-6-3-12 0M15-19q6-6 12 0-6-3-12 0M124 25q5-5 10 0-5-3-10 0" fill="#c4ae63"/>
    <use href="#sailboat" x="-38" y="-17"/>
    <use href="#sailboat" x="-113" y="22"/>
    <use href="#sailboat" x="70" y="6"/>
    <use href="#sailboat" x="153" y="-18"/>
    ${hills.map(([x, y]) => `<use href="#peak" x="${x}" y="${y}"/>`).join('')}
    ${forests.map(([x, y]) => `<use href="#pines" x="${x}" y="${y}"/>`).join('')}
    <g fill="#eaffff" opacity=".76" font-size="3.4" text-anchor="middle" letter-spacing=".65">
      <text x="-132" y="4">PACIFIC</text><text x="-34" y="24">ATLANTIC</text><text x="79" y="22">INDIAN OCEAN</text>
    </g>
    <g transform="translate(-32 47)" fill="#fff4ce">
      <circle r="9" fill="none" stroke="#fff4ce" stroke-width=".5"/>
      <path d="M0-12 2-2 12 0 2 2 0 12-2 2-12 0-2-2z"/>
      <path d="M0-12 2-2 0 0 12 0 2 2 0 0 0 12-2 2 0 0-12 0-2-2 0 0z" fill="#0f6175"/>
      <text x="0" y="-14" font-size="4.2" text-anchor="middle">N</text>
    </g>
  </svg>`;
}
