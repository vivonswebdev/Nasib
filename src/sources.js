/* ============================================================
   SOURCES. Le texte des versets est inséré par build.py depuis
   le jeu de données du Coran (jamais recopié à la main).
   Livres : [nom latin, nom arabe, page, école ou '', lien de la page]
   ============================================================ */
const T = (b, p) => `https://app.turath.io/book/${b}?print_page=${encodeURIComponent(p)}`;
const SRC = {
  q7: { k: 'q', ar: '/*Q4:7*/', url: 'https://quran.com/4/7' },
  q11: { k: 'q', ar: '/*Q4:11*/', url: 'https://quran.com/4/11' },
  q12: { k: 'q', ar: '/*Q4:12*/', url: 'https://quran.com/4/12' },
  q176: { k: 'q', ar: '/*Q4:176*/', url: 'https://quran.com/4/176' },
  h_rest: { k: 'h', ar: 'أَلْحِقُوا الْفَرَائِضَ بِأَهْلِهَا، فَمَا بَقِيَ فَهْوَ لِأَوْلَى رَجُلٍ ذَكَرٍ', b: [['Sahih al-Bukhari', 'صحيح البخاري', '8/151', '', T(1681, '8,151')]] },
  h_masud: { k: 'h', ar: 'أَقْضِي فِيهَا بِمَا قَضَى النَّبِيُّ ﷺ: لِلْابْنَةِ النِّصْفُ، وَلِابْنَةِ ابْنٍ السُّدُسُ تَكْمِلَةَ الثُّلُثَيْنِ، وَمَا بَقِيَ فَلِلْأُخْتِ', b: [['Sahih al-Bukhari', 'صحيح البخاري', '8/151', '', T(1681, '8,151')]] },
  h_saad: { k: 'h', ar: 'أَعْطِ ابْنَتَيْ سَعْدٍ الثُّلُثَيْنِ، وَأَعْطِ أُمَّهُمَا الثُّمُنَ، وَمَا بَقِيَ فَهُوَ لَكَ', b: [['al-Jami al-Kamil', 'الجامع الكامل', '10/200', '', T(47, '10,200')]] },
  h_third: { k: 'h', ar: 'الثُّلُثُ وَالثُّلُثُ كَثِيرٌ، إِنَّكَ أَنْ تَدَعَ وَرَثَتَكَ أَغْنِيَاءَ خَيْرٌ مِنْ أَنْ تَدَعَهُمْ عَالَةً يَتَكَفَّفُونَ النَّاسَ', b: [['al-Jami al-Kamil', 'الجامع الكامل', '10/114', '', T(47, '10,114')]] },
  h_will: { k: 'h', ar: 'إِنَّ اللَّهَ قَدْ أَعْطَى كُلَّ ذِي حَقٍّ حَقَّهُ، فَلَا وَصِيَّةَ لِوَارِثٍ', b: [['al-Jami al-Kamil', 'الجامع الكامل', '6/7', '', T(47, '6,7')]] },
  h_gm: { k: 'h', ar: 'حَضَرْتُ رَسُولَ اللَّهِ ﷺ أَعْطَاهَا السُّدُسَ … فَإِنِ اجْتَمَعْتُمَا فَهُوَ بَيْنَكُمَا', b: [['al-Musnad al-Musannaf al-Muallal', 'المسند المصنف المعلل', '24/235', '', T(16953, '24,235')]] },
  h_faith: { k: 'h', ar: 'لَا يَرِثُ الْمُسْلِمُ الْكَافِرَ، وَلَا الْكَافِرُ الْمُسْلِمَ', b: [['al-Jami al-Kamil', 'الجامع الكامل', '5/764', '', T(47, '5,764')]] },
  h_zayd: { k: 'h', ar: 'وَلَدُ الْأَبْنَاءِ بِمَنْزِلَةِ الْوَلَدِ إِذَا لَمْ يَكُنْ دُونَهُمْ وَلَدٌ ذَكَرُهُمْ كَذَكَرِهِمْ وَأُنْثَاهُمْ كَأُنْثَاهُمْ يَرِثُونَ كَمَا يَرِثُونَ وَيَحْجُبُونَ كَمَا يَحْجُبُونَ وَلَا يَرِثُ وَلَدُ الِابْنِ مَعَ الِابْنِ', b: [['Sahih al-Bukhari', 'صحيح البخاري', '8/151', '', T(1681, '8,151')]] },

  b_order: { k: 'b', b: [['al-Ikhtiyar', 'الاختيار لتعليل المختار', '5/85', 'hanafi', T(1066, '5,85')], ['Kashshaf al-Qina', 'كشاف القناع', '4/403', 'hanbali', T(21642, '4,403')]] },
  b_furud: { k: 'b', b: [['ar-Rahbiyya', 'متن الرحبية', '3', 'shafii', T(11372, '1,3')], ['ad-Durra as-Saniyya', 'الدرة السنية', '28', 'maliki', T(95865, '1,28')]] },
  b_hajb: { k: 'b', b: [['ar-Rahbiyya', 'متن الرحبية', '8', 'shafii', T(11372, '1,8')], ['Ianat at-Talib', 'إعانة الطالب في بداية علم الفرائض', '64', '', T(96958, '1,64')], ['al-Fawaid al-Mardiyya', 'الفوائد المرضية', '122', 'hanbali', T(147660, '1,122')]] },
  b_six: { k: 'b', b: [['al-Fawaid al-Mardiyya', 'الفوائد المرضية', '121', 'hanbali', T(147660, '1,121')]] },
  b_omar: { k: 'b', b: [['al-Bahja', 'البهجة في شرح التحفة', '2/684', 'maliki', T(1544, '2,684')], ['al-Masbuk', 'المسبوك على منحة السلوك', '4/203', 'hanafi', T(46, '4,203')], ['al-Mawsua al-Fiqhiyya', 'الموسوعة الفقهية الكويتية', '3/77', '', T(11430, '3,77')]] },
  b_sib: { k: 'b', b: [['Tafsir ar-Razi', 'تفسير الرازي', '9/518', 'shafii', T(23635, '9,518')], ['Jami al-Ulum wal-Hikam', 'جامع العلوم والحكم', '2/428', 'hanbali', T(4268, '2,428')]] },
  b_awl: { k: 'b', b: [['al-Kafi', 'الكافي في فقه الإمام أحمد', '2/303', 'hanbali', T(21731, '2,303')], ['Radd al-Muhtar', 'حاشية ابن عابدين', '6/786', 'hanafi', T(21613, '6,786')], ['Fiqh as-Sunna', 'فقه السنة', '3/632', '', T(9486, '3,632')]] },
  b_radd: { k: 'b', b: [['al-Fiqh al-Islami wa Adillatuhu', 'الفقه الإسلامي وأدلته', '10/7825', '', T(384, '10,7825')], ['al-Mawsua al-Fiqhiyya', 'الموسوعة الفقهية الكويتية', '8/261', '', T(11430, '8,261')], ['al-Muqni', 'المقنع', '271', 'hanbali', T(19233, '1,271')]] },
  b_code: { k: 'b', b: [['Moudawana, art. 349', 'مدونة الأسرة، المادة 349', '', '', 'https://www.fiscamaroc.com/ar/famille/la-succession-870/lheritage-par-voie-de-taasib-924.htm']] },
  b_gf: { k: 'b', b: [['Tashil al-Faraid', 'تسهيل الفرائض', '42', 'hanbali', T(11095, '1,42')], ['Manar as-Sabil', 'منار السبيل', '2/62', 'hanbali', T(5463, '2,62')], ['ad-Durr al-Mukhtar', 'الدر المختار', '1/764', 'hanafi', T(14250, '1,764')]] },
  b_gfplace: { k: 'b', b: [['Matalib Uli an-Nuha', 'مطالب أولي النهى', '4/570', 'hanbali', T(21677, '4,570')]] },
  b_akd: { k: 'b', b: [['Tashil al-Faraid', 'تسهيل الفرائض', '43', 'hanbali', T(11095, '1,43')], ['ar-Rahiq al-Makhtum', 'الرحيق المختوم', '2/222', 'hanafi', T(1635, '2,222')], ['ad-Durr al-Mukhtar', 'الدر المختار', '1/766', 'hanafi', T(14250, '1,766')]] },
  b_mush: { k: 'b', b: [['al-Fiqh al-Islami wa Adillatuhu', 'الفقه الإسلامي وأدلته', '10/7807', '', T(384, '10,7807')], ['al-Fawaid al-Jaliyya', 'الفوائد الجلية', '30', 'hanbali', T(31241, '1,30')]] },
  b_malik: { k: 'b', b: [['al-Bahja', 'البهجة في شرح التحفة', '2/671', 'maliki', T(1544, '2,671')], ['Minah al-Jalil', 'منح الجليل', '9/625', 'maliki', T(21614, '9,625')]] },
  b_gm: { k: 'b', b: [['al-Istidhkar', 'الاستذكار', '5/351', 'maliki', T(1722, '5,351')], ['Bughyat al-Muqtasid', 'بغية المقتصد', '15/8795', '', T(1149, '15,8795')]] },
  b_imped: { k: 'b', b: [['Ikhtilaf al-Aimma', 'اختلاف الأئمة العلماء', '2/98', 'hanbali', T(6228, '2,98')], ['al-Qawanin al-Fiqhiyya', 'القوانين الفقهية', '259', 'maliki', T(6193, '1,259')]] },
  b_far: { k: 'b', b: [['al-Mughni', 'المغني', '6/317', 'hanbali', T(8463, '6,317')], ['Tashil al-Faraid', 'تسهيل الفرائض', '72', 'hanbali', T(11095, '1,72')]] },
  b_dinar: { k: 'b', b: [['Asna al-Matalib', 'أسنى المطالب', '3/27', 'shafii', T(11468, '3,27')]] },
  b_baby: { k: 'b', b: [['al-Ihkam', 'الإحكام شرح أصول الأحكام', '3/449', 'hanbali', T(96231, '3,449')]] },
  b_div: { k: 'b', b: [['Manar as-Sabil', 'منار السبيل', '2/97', 'hanbali', T(5463, '2,97')], ['Tabyin al-Haqaiq', 'تبيين الحقائق', '2/246', 'hanafi', T(23023, '2,246')]] },
  b_adopt: { k: 'b', b: [['IslamQA, Munajjid', 'الإسلام سؤال وجواب', '5/5704', '', T(26332, '5,5704')]] },
  b_women: { k: 'b', b: [['IslamQA, Munajjid', 'الإسلام سؤال وجواب', '5/5714', '', T(26332, '5,5714')]] },
};
// règle affichée -> preuves
const PROOF = {
  before: ['b_order', 'q11'], beforeAmt: ['b_order', 'h_third'],
  block_closer: ['b_hajb'], block_gf: ['b_gf'], block_mother: ['b_hajb'], block_link: ['b_gm'], block_stronger: ['b_hajb'], block_sisterresid: ['h_masud', 'b_hajb'],
  block_kalala: ['q12', 'b_hajb'], block_two_D: ['b_hajb'], block_two_FS: ['b_hajb'], block_muadda: ['b_gf'], block_SS: ['h_zayd', 'b_hajb'],
  H_half: ['q12'], H_quarter: ['q12'], W_quarter: ['q12'], W_eighth: ['q12'],
  M_third: ['q11'], M_sixth_desc: ['q11'], M_sixth_sib: ['q11', 'b_sib'], M_third_rest: ['b_omar', 'q11'],
  GM_sixth: ['h_gm'], GM_shared: ['h_gm'], F_sixth: ['q11'], F_sixth_rest: ['q11', 'h_rest'],
  GF_sixth: ['b_gfplace'], GF_sixth_rest: ['b_gfplace', 'h_rest'],
  D_half: ['q11'], D_twothirds: ['q11', 'h_saad'], SD_half: ['h_zayd'], SD_twothirds: ['h_zayd'], SD_sixth: ['h_masud'],
  FS_half: ['q176'], FS_twothirds: ['q176'], PS_half: ['q176', 'b_furud'], PS_twothirds: ['q176', 'b_furud'], PS_sixth: ['b_furud'],
  MU_sixth: ['q12'], MU_third: ['q12'], mushtaraka: ['b_mush'],
  rest_one: ['h_rest'], rest_son: ['h_rest', 'q11'], rest_kids: ['q11'], rest_grandkids: ['h_zayd'], rest_sibs: ['q176'],
  rest_F: ['q11', 'h_rest'], rest_F2: ['h_rest'], rest_GF: ['b_gfplace', 'h_rest'], rest_GF2: ['h_rest'], rest_sisD: ['h_masud'],
  nothing: ['h_rest'], awl: ['b_awl'], radd: ['b_radd'], raddAll: ['b_code'], treasury: ['b_radd'], residue: ['b_far', 'b_radd'],
  gf: ['b_gf'], gf_min: ['b_gf'], sib_gf: ['b_gf', 'q176'], fs_muadda: ['b_gf'], pat_muadda: ['b_gf'], gf_malik: ['b_malik'], akd1: ['b_akd'], akd3: ['b_akd'],
};
// passage exact du verset : [verset, premier mot, dernier mot, phrase de la traduction]
// (contrôlé mot à mot par test/passages.js)
const PASS = {
  kids: ['q11', 5, 8, 0], d23: ['q11', 10, 18, 1], d12: ['q11', 20, 24, 2], par16: ['q11', 26, 36, 3], m13: ['q11', 38, 46, 4], m16: ['q11', 48, 53, 5], after: ['q11', 55, 61, 6],
  h12: ['q12', 1, 10, 0], h14: ['q12', 12, 19, 1], w14: ['q12', 29, 37, 2], w18: ['q12', 39, 46, 3], mu16: ['q12', 56, 70, 4], mu13: ['q12', 72, 80, 5],
  fs12: ['q176', 7, 18, 2], fs23: ['q176', 28, 34, 4], sibs: ['q176', 36, 44, 5],
};
// règle affichée (ou étape de leçon) -> passages à surligner
const MARKS = {
  before: ['after'], H_half: ['h12'], H_quarter: ['h14'], W_quarter: ['w14'], W_eighth: ['w18'],
  M_third: ['m13'], M_third_rest: ['m13'], M_sixth_desc: ['par16'], M_sixth_sib: ['m16'], F_sixth: ['par16'], F_sixth_rest: ['par16'], rest_F: ['m13'],
  D_half: ['d12'], D_twothirds: ['d23'], rest_kids: ['kids'], rest_son: ['kids'],
  FS_half: ['fs12'], FS_twothirds: ['fs23'], PS_half: ['fs12'], PS_twothirds: ['fs23'], rest_sibs: ['sibs'], sib_gf: ['sibs'],
  MU_sixth: ['mu16'], MU_third: ['mu13'], block_kalala: ['mu16'],
  avant2: ['after'], avant4: ['after'], six1: ['h12', 'd12', 'fs12'], six2: ['h14', 'w14'], six3: ['w18'], six4: ['d23', 'fs23'], six5: ['m13', 'mu13'], six6: ['par16', 'mu16'],
  voile5: ['h12'], voile6: ['h14'], reste0: ['w18'], reste1: ['kids'], reste2: ['kids', 'w18'], femme0: ['kids'], femme1: ['par16'], femme2: ['mu16'], femme4: ['kids', 'sibs'], awl0: ['h12'], awl1: ['fs23'], radd0: ['d12', 'par16'],
};
if (typeof module !== 'undefined') module.exports = { SRC, PROOF, PASS, MARKS };
