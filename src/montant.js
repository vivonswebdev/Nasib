/* ============================================================
   UNE SOMME ÉCRITE À LA MAIN -> UN NOMBRE
   « 250.000 », « 250 000 », « 250,000 », « 1.250.000,50 » et « ٢٥٠٠٠٠ » sont tous compris.
   Un séparateur suivi de trois chiffres marque les milliers ; suivi d'un ou deux chiffres, les centimes.
   ============================================================ */
const Montant = (() => {
  // chiffres arabes et persans -> 0 à 9 ; on garde les chiffres, le point, la virgule et l'espace
  const clean = s => String(s || '').replace(/[٠-٩]/g, c => c.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, c => c.charCodeAt(0) - 0x6F0).replace(/٫/g, ',').replace(/[٬'’]/g, ' ').replace(/[^\d.,\s]/g, '');
  function read(s) {
    s = clean(s).replace(/\s/g, '').replace(/^[.,]+(?=\d{3})|[.,]+$/g, ''); if (!/\d/.test(s)) return 0;
    const seps = s.match(/[.,]/g) || [], last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(',')), tail = s.length - last - 1; let dec = -1;
    if (new Set(seps).size > 1) dec = seps.filter(c => c === s[last]).length === 1 ? last : -1;                    // 1.250.000,50 : le dernier signe est celui des centimes
    else if (seps.length === 1) dec = tail === 3 && /^[1-9]\d{0,2}[.,]/.test(s) ? -1 : last;                         // 250.000 : des milliers ; 0,125 ou 12,50 : une virgule
    const v = parseFloat(dec < 0 ? s.replace(/[.,]/g, '') : s.slice(0, dec).replace(/[.,]/g, '') + '.' + s.slice(dec + 1));
    return isFinite(v) && v > 0 ? Math.min(v, 1e13) : 0;
  }
  // réécrit la somme avec les habitudes de la langue, pour que chacun voie ce que l'app a compris
  const write = (v, locale, digits = 2) => v ? new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: Number.isInteger(v) ? 0 : Math.min(2, digits) }).format(v) : '';
  return { clean, read, write };
})();
if (typeof module !== 'undefined') module.exports = Montant;
