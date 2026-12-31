// Le passage surligné dans chaque verset est-il bien celui de la règle affichée ?
const fs = require('fs'), path = require('path'), vm = require('vm');
const V = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/versets.json'))), { PASS, MARKS, PROOF, SRC } = require('../src/sources.js');
const key = { q7: '4:7', q11: '4:11', q12: '4:12', q176: '4:176', q875: '8:75' };
// squelette sans voyelles ni signes de lecture (l'alif suscrit est écrit, comme dans l'orthographe courante)
const bare = s => s.replace(/ـٰ/g, 'ا').replace(/ٰ/g, 'ا').replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED۟]/g, '').replace(/ٱ/g, 'ا').replace(/[آأإ]/g, 'ا').replace(/ى/g, 'ي').replace(/ءا/g, 'ا').replace(/ـ/g, '').replace(/ذالك/g, 'ذلك').replace(/امرؤا/g, 'امرؤ').replace(/\s+/g, ' ').trim();   // deux mots que le Coran écrit autrement
// ce que le passage doit dire, écrit à part en orthographe courante
const want = {
  womb: 'وأولوا الأرحام بعضهم أوليا ببعض في كتاب الله',   // orthographe du Coran : alif final, « awlâ » avec alif suscrit
  kids: 'للذكر مثل حظ الأنثيين', d23: 'فإن كن نساء فوق اثنتين فلهن ثلثا ما ترك', d12: 'وإن كانت واحدة فلها النصف', par16: 'ولأبويه لكل واحد منهما السدس مما ترك إن كان له ولد',
  m13: 'فإن لم يكن له ولد وورثه أبواه فلأمه الثلث', m16: 'فإن كان له إخوة فلأمه السدس', after: 'من بعد وصية يوصي بها أو دين',
  h12: 'ولكم نصف ما ترك أزواجكم إن لم يكن لهن ولد', h14: 'فإن كان لهن ولد فلكم الربع مما تركن', w14: 'ولهن الربع مما تركتم إن لم يكن لكم ولد', w18: 'فإن كان لكم ولد فلهن الثمن مما تركتم',
  mu16: 'وإن كان رجل يورث كلالة أو امرأة وله أخ أو أخت فلكل واحد منهما السدس', mu13: 'فإن كانوا أكثر من ذلك فهم شركاء في الثلث',
  fs12: 'إن امرؤ هلك ليس له ولد وله أخت فلها نصف ما ترك', fs23: 'فإن كانتا اثنتين فلهما الثلثان مما ترك', sibs: 'وإن كانوا إخوة رجالا ونساء فللذكر مثل حظ الأنثيين',
};
// mots attendus dans la phrase de la traduction
const sens = {
  fr: { womb: 'plus de droits les uns envers les autres', kids: 'au garçon', d23: 'deux tiers', d12: 'la moitié', par16: 'père et mère, le sixième', m13: 'à sa mère le tiers', m16: 'à sa mère le sixième', after: 'legs ou une dette', h12: 'À vous la moitié', h14: 'à vous le quart', w14: 'À elles le quart', w18: 'à elles le huitième', mu16: 'à chacun des deux le sixième', mu13: 'partagent le tiers', fs12: 'à elle la moitié', fs23: 'à elles les deux tiers', sibs: 'deux femmes' },
  nl: { womb: 'meer rechten tegenover elkaar', kids: 'voor de jongen', d23: 'twee derde', d12: 'de helft', par16: 'ouders een zesde', m13: 'een derde voor zijn moeder', m16: 'een zesde voor zijn moeder', after: 'legaat of een schuld', h12: 'Voor u is de helft', h14: 'een kwart voor u', w14: 'Voor hen is een kwart', w18: 'een achtste', mu16: 'een zesde', mu13: 'een derde', fs12: 'de helft', fs23: 'twee derde', sibs: 'twee vrouwen' },
  en: { womb: 'more rights towards each other', kids: 'for the boy', d23: 'two thirds', d12: 'half is hers', par16: 'parents a sixth', m13: 'a third is for his mother', m16: 'a sixth is for his mother', after: 'bequest or debt', h12: 'Yours is half', h14: 'a quarter is yours', w14: 'Theirs is a quarter', w18: 'an eighth', mu16: 'a sixth', mu13: 'share a third', fs12: 'half of what he leaves', fs23: 'two thirds', sibs: 'two women' },
};
let ok = 0; const bad = [], eq = (n, a, b) => a === b ? ok++ : bad.push(`${n}\n     lu      ${a}\n     attendu ${b}`);
for (const p in PASS) { const [k, a, b] = PASS[p], w = V[key[k]].trim().split(' ').slice(a, b + 1).join(' '); eq('arabe ' + p, bare(w).replace(/ [ۖۗۚ] /g, ' ').replace(/ء/g, ''), bare(want[p]).replace(/ء/g, '')); }
for (const l of ['fr', 'nl', 'en']) {
  const c = {}; vm.createContext(c); vm.runInContext('const I18N={};' + fs.readFileSync(path.join(__dirname, `../src/i18n/${l}.js`), 'utf8').replace(/\nif \(typeof module[^\n]*/, '') + `;globalThis.F=I18N.${l};`, c);
  for (const p in PASS) { const [k, , , i] = PASS[p], z = (c.F.src[k][1].match(/[^.]+\.\s*/g) || [])[i] || ''; z.includes(sens[l][p]) ? ok++ : bad.push(`${l} ${p} : « ${z} » sans « ${sens[l][p]} »`); }
}
// un passage n'est surligné que si son verset est bien cité comme preuve de cette règle
for (const r in MARKS) { if (!PROOF[r]) continue; for (const p of MARKS[r]) PROOF[r].includes(PASS[p][0]) ? ok++ : bad.push(`${r} surligne ${p} mais ne cite pas ${PASS[p][0]}`); }
// et toute règle qui cite un verset a son passage
for (const r in PROOF) if (r !== 'beforeAmt' && PROOF[r].some(k => /^q/.test(k))) (MARKS[r] || []).length ? ok++ : bad.push(`${r} cite un verset sans passage`);
for (const r in PROOF) for (const k of PROOF[r]) SRC[k] ? ok++ : bad.push(`${r} : source inconnue ${k}`);
console.log(`passages : ${ok} contrôles justes, ${bad.length} faux`); bad.forEach(x => console.log(' -', x)); process.exit(bad.length ? 1 : 0);
