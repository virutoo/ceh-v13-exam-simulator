const paths={
Dashboard:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
Modules:'M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1z M12 6v15',
Practice:'M14 2 4 14h7l-1 8 10-13h-7z',
Exam:'M9 5H5v17h14V5h-4 M9 3h6v4H9z M9 12h6 M9 16h5',
Analytics:'M4 20V10m8 10V4m8 16v-7',
Bookmarks:'M5 3h14v18l-7-5-7 5z',
Revision:'M3 5v6h6 M3 11a9 9 0 1 1 2 7 M12 7v6l3 2',
Search:'M17 17l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
Settings:'M3 7h4m4 0h10M3 17h10m4 0h4 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
shield:'M12 2 3 6v6q0 6 9 10 9-4 9-10V6z M8 12l3 3 5-6',
sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 6v6l4 2',
target:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 12h.1',
fire:'M11 2Q12 8 7 11L6 8Q-1 22 12 22Q27 21 16 6L15 11Q15 5 11 2Z',
menu:'M3 6h18M3 12h18M3 18h18',arrow:'M5 12h14m-6-6 6 6-6 6',flag:'M4 22V3q4-2 8 0t8 0v11q-4 2-8 0t-8 0'}
export const icon=name=>`<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`
export function art(){
const shield='M280 30L351 57V106Q351 155 280 190Q209 155 209 106V57Z'
return `<svg class="art" aria-hidden="true" viewBox="0 0 480 240">
<defs><linearGradient id="glass" x2=".9" y2="1"><stop stop-color="#49e8ff"/><stop offset=".44" stop-color="#1466b9"/><stop offset="1" stop-color="#112d62"/></linearGradient>
<pattern id="mesh" width="60" height="30" patternUnits="userSpaceOnUse"><path d="M0 0L60 30M0 30L60 0" stroke="#56caff" opacity=".22"/></pattern></defs>
<rect width="480" height="240" fill="url(#mesh)"/>
${[15,7,0].map((y,i)=>`<path transform="translate(0 ${y})" d="M280 124L405 175L280 227L155 175Z" fill="#0d3261" stroke="#38cfff" opacity="${.35+i*.26}"/>`).join('')}
${[0,1,2,3,4,5].map((n)=>`<g transform="translate(${n%2?490-n*12:55+n*24} ${33+n*28})"><path d="M0 0v46" stroke="#2cb7fc"/><circle r="3" fill="#77edff"/></g>`).join('')}
<path d="${shield}" transform="translate(10 -4)" fill="#135fa1" stroke="#63dfff" stroke-width="3"/>
<path d="${shield}" stroke="#90f6ff" fill="url(#glass)" stroke-width="3"/>
<path d="${shield}" transform="translate(33.6 13)scale(.88)" fill="#092856" stroke="#32dbff" stroke-width="2"/>
<path d="M280 44V174Q218 144 218 106V64Z" fill="#1594cb" opacity=".42"/>
<path d="M251 108l20 20 39-44" stroke="#74faff" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`
}
