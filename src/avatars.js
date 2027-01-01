/* ============================================================
   PERSONNAGES : silhouettes plates, sans visage.
   Une couleur par famille d'héritiers (contrôlée pour les daltoniens).
   ============================================================ */
const FAMILY = {
  H: 'spouse', W: 'spouse', F: 'up', M: 'up', GF: 'up', GMp: 'up', GMm: 'up',
  S: 'down', D: 'down', SS: 'down', SD: 'down',
  FB: 'side', FS: 'side', PB: 'side', PS: 'side', MB: 'side', MS: 'side',
  FBS: 'far', PBS: 'far', FU: 'far', PU: 'far', FUS: 'far', PUS: 'far',
};
// [couleur, couleur claire, couleur foncée]
const TONES = { spouse: ['#F792B6', '#FFD3E1', '#B9406E'], up: ['#2A93E3', '#BFE1FB', '#0F5C9C'], down: ['#1BB08A', '#B9EBDC', '#0A6B53'], side: ['#E2652E', '#FBD0BC', '#97380F'], far: ['#9680EE', '#DDD5FC', '#5639B4'], icon: ['#8FA3C8', '#E3E9F5', '#46587F'] };
// nuance propre à chaque héritier dans la rosace : les femmes un ton plus clair
const mix = (a, b, t) => { const h = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); const x = h(a), y = h(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const SHADE = { W: 0, H: 0, F: 0, M: .38, GF: -.3, GMp: .55, GMm: .2, S: 0, D: .42, SS: -.3, SD: .2, FB: 0, FS: .42, PB: -.3, PS: .22, MB: .12, MS: .55, FBS: 0, PBS: .3, FU: -.3, PU: .45, FUS: .15, PUS: .55 };
const colorOf = id => {
  if (id[0] === '#') return { '#fun': '#7F93BD', '#debt': '#E2652E', '#will': '#9680EE', '#heirs': '#1BB08A', '#baby': '#53CFC4', '#lost': '#8FA3C8' }[id] || TONES.icon[0];
  if (id.includes('~')) {   // sous-groupe, nouvel héritier, branche, personne morte ou disparue : une nuance de la même couleur
    const [k, ...parts] = id.split('~'), light = { FB: .1, FS: .1, M: .1, F: .1, PB: .3, PS: .3, MB: .4, MS: .4, o: .5 };
    return parts.reduce((c, v) => /^n\d?$/.test(v) ? mix(c, '#12347C', .26 + .1 * (+v[1] || 1)) : v === 'x' || /^d\d/.test(v) ? mix(c, '#8FA3C8', .7) : +v ? mix(c, +v % 2 ? '#5639B4' : '#FFFFFF', .34 + .1 * (+v % 3)) : mix(c, '#FFFFFF', light[v] || .22), colorOf(k));
  }
  const t = TONES[FAMILY[id]], s = SHADE[id] || 0;
  return s >= 0 ? mix(t[0], '#FFFFFF', s) : mix(t[0], t[2], -s);
};
const Avatar = (() => {
  const SKIN = '#EDBE97', NECK = '#D9A27A', HAIR = '#2B2230', GREY = '#C9CEDA', WHITE = '#FFFFFF';
  const man = ({ cloth, hair = HAIR, beard = 0, cap = 0, young = 0 }) => `
    <path d="M6 66C6 49 19 43.5 32 43.5S58 49 58 66Z" fill="${cloth}"/>
    <path d="M25 44c2 5 12 5 14 0l-1-8H26Z" fill="${NECK}"/>
    ${young ? '' : `<path d="M26 45.500l6 9 6-9 3 1.500-9 14-9-14Z" fill="#fff" opacity=".55"/>`}
    <ellipse cx="32" cy="27" rx="11" ry="13" fill="${SKIN}"/>
    <path d="M20.600 27C19.500 15 25 10 32 10s12.500 5 11.400 17C42 21 39 19.500 32 19.500S22 21 20.600 27Z" fill="${hair}"/>
    ${beard ? `<path d="M20.800 27C20.500 39 25.500 43.500 32 43.500S43.500 39 43.200 27C42 33 39 34.500 32 34.500S22 33 20.800 27Z" fill="${hair}"/>` : ''}
    ${cap === 1 ? `<path d="M20.300 20.500C20.500 11.500 26 8 32 8s11.500 3.500 11.700 12.500C39 18.500 25 18.500 20.300 20.500Z" fill="${WHITE}"/><path d="M20.300 20.500C25 18.500 39 18.500 43.700 20.500" fill="none" stroke="#C6D0E6" stroke-width="1.600"/>` : ''}
    ${cap === 2 ? `<path d="M17.500 22C16 11.500 24 6 32.500 6S48 12 46.500 22C42 15.500 22 15.500 17.500 22Z" fill="${WHITE}"/><path d="M18.500 18.500C26 10 39 9 46 16M22 11.500C31 8 40 11 46.300 20" fill="none" stroke="#C6D0E6" stroke-width="1.500"/>` : ''}`;
  const woman = ({ cloth, scarf, fold }) => `
    <path d="M6 66C6 51 18 45 32 45S58 51 58 66Z" fill="${cloth}"/>
    <path d="M32 7C19 7 16 18 16 29c0 9-1.500 15-5 20.500C16 57 24 60 32 60s16-3 21-10.500C49.500 44 48 38 48 29 48 18 45 7 32 7Z" fill="${scarf}"/>
    <ellipse cx="32" cy="27.500" rx="9.300" ry="11.300" fill="${SKIN}"/>
    <path d="M16.500 41.500C23 50 37 51 48 42.500M15.500 50C24 57.500 38 57 47.500 50.500" fill="none" stroke="${fold}" stroke-width="2.600" stroke-linecap="round"/>`;
  const kid = inner => `<g transform="translate(6.400 13) scale(.8)">${inner}</g>`;
  const draw = {
    H: t => man({ cloth: t[2], beard: 1 }), W: t => woman({ cloth: t[2], scarf: t[0], fold: mix(t[0], t[2], .35) }),
    F: t => man({ cloth: t[2], beard: 1, hair: '#8C93A6', cap: 1 }), M: t => woman({ cloth: t[2], scarf: t[0], fold: mix(t[0], t[2], .35) }),
    GF: t => man({ cloth: t[2], beard: 1, hair: '#F1F3F8', cap: 2 }), GMp: t => woman({ cloth: t[2], scarf: '#F4F6FB', fold: '#CBD6EA' }), GMm: t => woman({ cloth: t[2], scarf: mix(t[0], '#ffffff', .6), fold: mix(t[0], '#ffffff', .25) }),
    S: t => man({ cloth: t[2], young: 1 }), D: t => woman({ cloth: t[2], scarf: t[0], fold: mix(t[0], t[2], .35) }),
    SS: t => kid(man({ cloth: t[2], young: 1 })), SD: t => kid(woman({ cloth: t[2], scarf: mix(t[0], '#ffffff', .4), fold: t[0] })),
    FB: t => man({ cloth: t[2], beard: 1 }), FS: t => woman({ cloth: t[2], scarf: t[0], fold: mix(t[0], t[2], .35) }),
    PB: t => man({ cloth: t[0], beard: 1, hair: '#5A3A28' }), PS: t => woman({ cloth: t[2], scarf: mix(t[0], '#ffffff', .45), fold: t[0] }),
    MB: t => man({ cloth: mix(t[0], '#ffffff', .35), hair: '#5A3A28' }), MS: t => woman({ cloth: t[0], scarf: mix(t[0], '#ffffff', .72), fold: mix(t[0], '#ffffff', .35) }),
    FBS: t => man({ cloth: t[2], young: 1 }), PBS: t => man({ cloth: t[0], young: 1, hair: '#5A3A28' }),
    FU: t => man({ cloth: t[2], beard: 1, cap: 1 }), PU: t => man({ cloth: t[0], beard: 1, cap: 1, hair: '#8C93A6' }),
    FUS: t => man({ cloth: t[2], beard: 1, hair: '#5A3A28' }), PUS: t => man({ cloth: t[0], hair: HAIR }),
  };
  const I = 'fill="none" stroke="#46587F" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  const icons = {
    '#fun': `<path d="M20 50V28a12 12 0 0 1 24 0v22M15 50h34" ${I}/><path d="M34.500 24.500a5.500 5.500 0 1 0 0 8 6.500 6.500 0 0 1 0-8Z" fill="#46587F"/>`,
    '#debt': `<path d="M19 15h26v35l-4.300-3-4.400 3-4.300-3-4.300 3-4.400-3-4.300 3Z" ${I}/><path d="M25.500 25h13M25.500 33h13" ${I}/>`,
    '#will': `<path d="M20 14h20l6 7v29H20Z" ${I}/><path d="M26 27h14M26 35h9" ${I}/><path d="M37 45c3-5 5-4 4 0 2-1 3-2 5-2" ${I}/>`,
    '#heirs': `<circle cx="32" cy="22" r="6" ${I}/><circle cx="18" cy="28" r="4.500" ${I}/><circle cx="46" cy="28" r="4.500" ${I}/><path d="M20 49c0-9 5-14 12-14s12 5 12 14M10 46c0-6 3-9 7.500-9.500M54 46c0-6-3-9-7.500-9.500" ${I}/>`,
    '#adopt': `<circle cx="25" cy="20" r="6" ${I}/><circle cx="42" cy="31" r="4.500" ${I}/><path d="M13 49c0-10 5-15 12-15 5 0 8 3 10 7M35 49c0-6 3-9 7-9s7 3 7 9" ${I} /><path d="M49 13l-6 6M43 13l6 6" ${I}/>`,
    '#step': `<circle cx="23" cy="24" r="5" ${I}/><circle cx="41" cy="24" r="5" ${I}/><path d="M13 47c0-8 4-13 10-13s10 5 10 13M33 41c1-4 4-7 8-7 6 0 10 5 10 13" ${I}/>`,
    '#inlaw': `<circle cx="25" cy="33" r="10" ${I}/><circle cx="39" cy="33" r="10" ${I}/><path d="M32 12v6M24 13l2 5M40 13l-2 5" ${I}/>`,
    '#ex': `<circle cx="22" cy="33" r="9.500" ${I}/><circle cx="43" cy="33" r="9.500" ${I}/><path d="M35 14l-5 11 5 5-6 14" ${I}/>`,
    '#harm': `<circle cx="32" cy="32" r="17" ${I}/><path d="M20 20l24 24" ${I}/><path d="M32 23v11M32 40.500v.5" ${I}/>`,
    '#faith': `<circle cx="21" cy="32" r="9" ${I}/><circle cx="44" cy="32" r="9" ${I}/><path d="M32.500 15v34" ${I} stroke-dasharray="1 6"/>`,
    '#baby': `<path d="M32 11c10 0 16 7.500 16 17 0 15-8.500 27-16 27S16 43 16 28c0-9.500 6-17 16-17Z" fill="#53CFC4"/><ellipse cx="32" cy="27" rx="9" ry="9.500" fill="#EDBE97"/><path d="M17.500 38c9 6 20 6 29 0M21 47c7 4 15 4 22 0" fill="none" stroke="#1F8F85" stroke-width="2.600" stroke-linecap="round"/>`,
    '#lost': `<circle cx="32" cy="32" r="18" ${I} stroke-dasharray="4 6"/><path d="M27 27.500a5 5 0 1 1 6.800 4.700c-1.300.6-1.800 1.500-1.800 3.300M32 40.500v.5" ${I}/>`,
    '#treasury': `<path d="M12 27L32 14l20 13ZM16 48h32M12 53h40M20 28v19M28 28v19M36 28v19M44 28v19" ${I}/>`,
  };
  let uid = 0;
  return id => {
    id = id.split('~')[0]; const t = id === '#baby' ? ['', '#D3F4F0'] : id[0] === '#' ? TONES.icon : TONES[FAMILY[id]], c = 'av' + (++uid);
    return `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><clipPath id="${c}"><circle cx="32" cy="32" r="32"/></clipPath></defs><circle cx="32" cy="32" r="32" fill="${t[1]}"/><g clip-path="url(#${c})">${id[0] === '#' ? icons[id] || '' : draw[id](t)}</g></svg>`;
  };
})();
