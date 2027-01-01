// Dessine le logo : douze alvéoles d'or en relief autour d'un cœur de lapis.
// Le résultat (src/logo.svg.txt) est repris par build.py dans la page, la fiche, l'icône et la page 404.
//   node outils/logo.js
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const N = 12, W = Math.PI * 2 / N, LIGHT = -2.2, P = (r, t) => (20 + Math.cos(t) * r).toFixed(2).replace(/0+$/, '').replace(/\.$/, '') + ' ' + (20 + Math.sin(t) * r).toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
const TONES = ['#8A5B1B', '#A97A2C', '#C79A42', '#DDB65F', '#EFD189', '#FBE9B6'], out = TONES.map(() => '');
for (let i = 0; i < N; i++) for (const side of [-1, 1]) {
  const t = -Math.PI / 2 + i * W, e = t + side * W * .487, s = .76 * Math.cos(t + side * Math.PI / 2 - LIGHT) + .36 * Math.cos(t - LIGHT);
  out[Math.max(0, Math.min(5, Math.round(2.700 + s * 3.200)))] += `M${P(9, t)}L${P(9, e)} ${P(14.600, e)}C${P(17.200, t + side * W * .46)} ${P(17, t + side * W * .1)} ${P(19.700, t)}Z`;
}
// étoile à huit branches au centre (un point blanc sur du bleu ferait penser à un œil)
const star = (R, c) => `<path fill="${c}" d="M${Array.from({ length: 16 }, (_, k) => P(k % 2 ? R * .7654 : R, -Math.PI / 2 + k * Math.PI / 8)).join('L')}Z"/>`;
const svg = out.map((d, i) => d && `<path fill="${TONES[i]}" d="${d}"/>`).join('') + '<circle cx="20" cy="20" r="10" fill="#15225F"/><circle cx="20" cy="20" r="9.400" fill="none" stroke="#F6E5B2" stroke-width=".9"/>' + star(6.200, '#DCB55F') + star(4.300, '#FBF0CC') + '';
fs.writeFileSync(path.join(ROOT, 'src/logo.svg.txt'), svg + '\n'); fs.writeFileSync(path.join(ROOT, 'src/site/icone.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="f" cx=".4" cy=".32" r=".85"><stop offset="0" stop-color="#3552B8"/><stop offset=".55" stop-color="#1E3186"/><stop offset="1" stop-color="#101A55"/></radialGradient></defs><rect width="64" height="64" rx="14" fill="url(#f)"/><g transform="translate(7 7) scale(1.25)">${svg}</g></svg>\n`);
console.log('logo :', svg.length, 'caractères');
