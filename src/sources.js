/* ============================================================
   SOURCES. Le texte des versets est inséré par build.py depuis
   le jeu de données du Coran (jamais recopié à la main).
   Livres : [nom latin, nom arabe, page, école ou '', lien de la page]
   Consensus : src/ijma.js
   ============================================================ */
const T = (b, p) => `https://app.turath.io/book/${b}?print_page=${encodeURIComponent(p)}`;
// les livres : nom latin, nom arabe, école, numéro dans la bibliothèque turath
const LIV = {
  muwatta: ['al-Muwatta', 'موطأ مالك', 'maliki', 1699], talqin: ['at-Talqin', 'التلقين في الفقه المالكي', 'maliki', 7262], qawanin: ['al-Qawanin al-Fiqhiyya', 'القوانين الفقهية', 'maliki', 6193],
  mawahib: ['Mawahib al-Jalil', 'مواهب الجليل', 'maliki', 569], tahbir: ['Tahbir al-Mukhtasar', 'تحبير المختصر', 'maliki', 147313], khurashi: ['al-Khurashi', 'شرح الخرشي على مختصر خليل', 'maliki', 91],
  durra: ['ad-Durra as-Saniyya', 'الدرة السنية', 'maliki', 95865], bahja: ['al-Bahja', 'البهجة في شرح التحفة', 'maliki', 1544], minah: ['Minah al-Jalil', 'منح الجليل', 'maliki', 21614], dasuqi: ['ash-Sharh al-Kabir', 'الشرح الكبير وحاشية الدسوقي', 'maliki', 21604], istidhkar: ['al-Istidhkar', 'الاستذكار', 'maliki', 1722],
  mabsut: ['al-Mabsut', 'المبسوط للسرخسي', 'hanafi', 5423], ikhtiyar: ['al-Ikhtiyar', 'الاختيار لتعليل المختار', 'hanafi', 1066], durr: ['ad-Durr al-Mukhtar', 'الدر المختار', 'hanafi', 14250], lubab: ['al-Lubab', 'اللباب في شرح الكتاب', 'hanafi', 21496],
  masbuk: ['al-Masbuk', 'المسبوك على منحة السلوك', 'hanafi', 46], tabyin: ['Tabyin al-Haqaiq', 'تبيين الحقائق', 'hanafi', 23023],
  rawda: ['Rawdat at-Talibin', 'روضة الطالبين', 'shafii', 499], umm: ['al-Umm', 'الأم للشافعي', 'shafii', 1655], hawi: ['al-Hawi al-Kabir', 'الحاوي الكبير', 'shafii', 6157], rahbiyya: ['ar-Rahbiyya', 'متن الرحبية', 'shafii', 11372],
  razi: ['Tafsir ar-Razi', 'تفسير الرازي', 'shafii', 23635], asna: ['Asna al-Matalib', 'أسنى المطالب', 'shafii', 11468], jamal: ['Hashiyat al-Jamal', 'حاشية الجمل', 'shafii', 21598],
  mughni: ['al-Mughni', 'المغني لابن قدامة', 'hanbali', 8463], kashshaf: ['Kashshaf al-Qina', 'كشاف القناع', 'hanbali', 21642], mukhaddarat: ['Kashf al-Mukhaddarat', 'كشف المخدرات', 'hanbali', 6115], murbi: ['ar-Rawd al-Murbi', 'الروض المربع', 'hanbali', 147658],
  muqni: ['al-Muqni', 'المقنع', 'hanbali', 19233], fawaid: ['al-Fawaid al-Mardiyya', 'الفوائد المرضية', 'hanbali', 147660], tashil: ['Tashil al-Faraid', 'تسهيل الفرائض', 'hanbali', 11095], matalib: ['Matalib Uli an-Nuha', 'مطالب أولي النهى', 'hanbali', 21677],
  manar: ['Manar as-Sabil', 'منار السبيل', 'hanbali', 5463], ulum: ['Jami al-Ulum wal-Hikam', 'جامع العلوم والحكم', 'hanbali', 4268], hubayra: ['Ikhtilaf al-Aimma', 'اختلاف الأئمة العلماء', 'hanbali', 6228],
  bidaya: ['Bidayat al-Mujtahid', 'بداية المجتهد', '', 21739], maratib: ['Maratib al-Ijma', 'مراتب الإجماع', '', 12446], mawsua: ['al-Mawsua al-Fiqhiyya', 'الموسوعة الفقهية الكويتية', '', 11430], zuhayli: ['al-Fiqh al-Islami wa Adillatuhu', 'الفقه الإسلامي وأدلته', '', 384],
  muhtaj: ['Mughni al-Muhtaj', 'مغني المحتاج', 'shafii', 11444], bayan: ['al-Bayan', 'البيان للعمراني', 'shafii', 21721], miraj: ['Miraj ad-Diraya', 'معراج الدراية', 'hanafi', 30179], hindiyya: ['al-Fatawa al-Hindiyya', 'الفتاوى الهندية', 'hanafi', 21640],
  munir: ['at-Tafsir al-Munir', 'التفسير المنير للزحيلي', '', 22915], mijma: ['Mawsuat al-Ijma', 'موسوعة الإجماع في الفقه الإسلامي', '', 32535], ifta: ['Fatawa Dar al-Ifta', 'فتاوى دار الإفتاء المصرية', '', 432], nasir: ['Mawsuat Jamal Abd an-Nasir', 'موسوعة جمال عبد الناصر في الفقه الإسلامي', '', 437],
  islamqa: ['IslamQA, Munajjid', 'الإسلام سؤال وجواب', '', 26332],
  bukhari: ['Sahih al-Bukhari', 'صحيح البخاري', '', 1681], kamil: ['al-Jami al-Kamil', 'الجامع الكامل', '', 47], tirmidhi: ['Sunan at-Tirmidhi', 'سنن الترمذي', '', 7895], maqdisi: ['as-Sunan wal-Ahkam', 'السنن والأحكام للمقدسي', '', 1875], dhahabi: ['al-Muhadhdhab', 'المهذب في اختصار السنن الكبير', '', 146127],
};
// un renvoi : bk('mughni', '6/278') = al-Mughni, tome 6, page 278. Chaque page a été ouverte sur turath.io et relue.
// Dans quelques livres, plusieurs pages du site portent le même numéro imprimé : le 3e nombre est alors la page du site.
const bk = (k, p, site) => { const [l, a, e, id] = LIV[k]; return [l, a, p, e, site ? `https://turath.io/book/${id}?page=${site}` : T(id, p.includes('/') ? p.replace('/', ',') : '1,' + p)]; };
const SRC = {
  q7: { k: 'q', ar: '/*Q4:7*/', url: 'https://quran.com/4/7' },
  q8: { k: 'q', ar: '/*Q4:8*/', url: 'https://quran.com/4/8' },
  q11: { k: 'q', ar: '/*Q4:11*/', url: 'https://quran.com/4/11' },
  q12: { k: 'q', ar: '/*Q4:12*/', url: 'https://quran.com/4/12' },
  q13: { k: 'q', ar: '/*Q4:13*/', url: 'https://quran.com/4/13' },
  q14: { k: 'q', ar: '/*Q4:14*/', url: 'https://quran.com/4/14' },
  q176: { k: 'q', ar: '/*Q4:176*/', url: 'https://quran.com/4/176' },
  q180: { k: 'q', ar: '/*Q2:180*/', url: 'https://quran.com/2/180', b: [bk('bukhari', '8/152', 10063), bk('munir', '2/121'), bk('zuhayli', '10/7563')] },
  q875: { k: 'q', ar: '/*Q8:75*/', url: 'https://quran.com/8/75' },
  q335: { k: 'q', ar: '/*Q33:5*/', url: 'https://quran.com/33/5' },
  h_rest: { k: 'h', ar: 'أَلْحِقُوا الْفَرَائِضَ بِأَهْلِهَا، فَمَا بَقِيَ فَهْوَ لِأَوْلَى رَجُلٍ ذَكَرٍ', b: [bk('bukhari', '8/151', 10056)] },
  h_masud: { k: 'h', ar: 'أَقْضِي فِيهَا بِمَا قَضَى النَّبِيُّ ﷺ: لِلْابْنَةِ النِّصْفُ، وَلِابْنَةِ ابْنٍ السُّدُسُ تَكْمِلَةَ الثُّلُثَيْنِ، وَمَا بَقِيَ فَلِلْأُخْتِ', b: [bk('bukhari', '8/151', 10058)] },
  h_muadh: { k: 'h', ar: 'قَضَى فِينَا مُعَاذُ بْنُ جَبَلٍ عَلَى عَهْدِ رَسُولِ اللَّهِ ﷺ النِّصْفُ لِلْابْنَةِ وَالنِّصْفُ لِلْأُخْتِ', b: [bk('bukhari', '8/152', 10067)] },
  h_saad: { k: 'h', ar: 'أَعْطِ ابْنَتَيْ سَعْدٍ الثُّلُثَيْنِ، وَأَعْطِ أُمَّهُمَا الثُّمُنَ، وَمَا بَقِيَ فَهُوَ لَكَ', b: [bk('kamil', '10/200')] },
  h_zayd: { k: 'h', ar: 'وَلَدُ الْأَبْنَاءِ بِمَنْزِلَةِ الْوَلَدِ إِذَا لَمْ يَكُنْ دُونَهُمْ وَلَدٌ ذَكَرُهُمْ كَذَكَرِهِمْ وَأُنْثَاهُمْ كَأُنْثَاهُمْ يَرِثُونَ كَمَا يَرِثُونَ وَيَحْجُبُونَ كَمَا يَحْجُبُونَ وَلَا يَرِثُ وَلَدُ الِابْنِ مَعَ الِابْنِ', b: [bk('bukhari', '8/151', 10055)] },
  h_gm: { k: 'h', ar: 'حَضَرْتُ رَسُولَ اللَّهِ ﷺ أَعْطَاهَا السُّدُسَ … فَإِنِ اجْتَمَعْتُمَا فَهُوَ بَيْنَكُمَا', b: [bk('muwatta', '2/513', 1469)] },
  h_ali: { k: 'h', ar: 'إِنَّكُمْ تَقْرَءُونَ ﴿مِنْ بَعْدِ وَصِيَّةٍ يُوصَى بِهَا أَوْ دَيْنٍ﴾ وَإِنَّ رَسُولَ اللَّهِ ﷺ قَضَى بِالدَّيْنِ قَبْلَ الْوَصِيَّةِ … يَرِثُ الرَّجُلُ أَخَاهُ لِأَبِيهِ وَأُمِّهِ دُونَ أَخِيهِ لِأَبِيهِ', b: [bk('maqdisi', '5/36')] },
  h_third: { k: 'h', ar: 'الثُّلُثُ وَالثُّلُثُ كَثِيرٌ، إِنَّكَ أَنْ تَدَعَ وَرَثَتَكَ أَغْنِيَاءَ خَيْرٌ مِنْ أَنْ تَدَعَهُمْ عَالَةً يَتَكَفَّفُونَ النَّاسَ', b: [bk('kamil', '10/114')] },
  h_will: { k: 'h', ar: 'إِنَّ اللَّهَ قَدْ أَعْطَى كُلَّ ذِي حَقٍّ حَقَّهُ، فَلَا وَصِيَّةَ لِوَارِثٍ', b: [bk('kamil', '6/7')] },
  h_faith: { k: 'h', ar: 'لَا يَرِثُ الْمُسْلِمُ الْكَافِرَ، وَلَا الْكَافِرُ الْمُسْلِمَ', b: [bk('kamil', '5/764')] },
  h_killer: { k: 'h', ar: 'لَيْسَ لِلْقَاتِلِ مِنَ الْمِيرَاثِ شَيْءٌ', b: [bk('dhahabi', '5/2371')] },
  h_born: { k: 'h', ar: 'إِذَا اسْتَهَلَّ الْمَوْلُودُ وُرِّثَ', b: [bk('kamil', '5/780')] },
  h_uncle: { k: 'h', ar: 'وَالْخَالُ وَارِثُ مَنْ لَا وَارِثَ لَهُ', b: [bk('tirmidhi', '3/607', 3683)] },

  b_order: { k: 'b', b: [bk('mawahib', '6/405'), bk('ikhtiyar', '5/85'), bk('rawda', '6/3'), bk('kashshaf', '4/403')] },
  b_furud: { k: 'b', b: [bk('talqin', '2/222'), bk('durra', '28'), bk('rahbiyya', '4', 7), bk('mukhaddarat', '2/540')] },
  b_hajb: { k: 'b', b: [bk('muwatta', '2/517', 1477), bk('ikhtiyar', '5/94'), bk('rawda', '6/27'), bk('fawaid', '122'), bk('bidaya', '4/135')] },
  b_six: { k: 'b', b: [bk('ikhtiyar', '5/94'), bk('fawaid', '121')] },
  b_omar: { k: 'b', b: [bk('muwatta', '2/506'), bk('masbuk', '4/203'), bk('muhtaj', '4/25'), bk('mughni', '6/279'), bk('bidaya', '4/128'), bk('mawsua', '6/259', 4073)] },
  b_sib: { k: 'b', b: [bk('muwatta', '2/506'), bk('mabsut', '29/144'), bk('razi', '9/518'), bk('mughni', '6/382'), bk('ulum', '2/429')] },
  b_awl: { k: 'b', b: [bk('tahbir', '5/604'), bk('mabsut', '29/161'), bk('hawi', '8/135'), bk('mughni', '6/282')] },
  b_radd: { k: 'b', b: [bk('bidaya', '4/136'), bk('mabsut', '29/192'), bk('umm', '4/84'), bk('mughni', '6/295'), bk('zuhayli', '10/7825')] },
  b_code: { k: 'l', b: [['Moudawana, art. 349, p. 76-77', 'مدونة الأسرة، المادة 349، ص 76-77', '', '', 'https://cour-constitutionnelle.ma/Documents/Lois/%D9%85%D8%AF%D9%88%D9%86%D8%A9%20%D8%A7%D9%84%D8%A3%D8%B3%D8%B1%D8%A9.pdf'], bk('mabsut', '29/192')] },
  b_gf: { k: 'b', b: [bk('talqin', '2/227'), bk('durr', '1/764'), bk('rawda', '6/24'), bk('mughni', '6/309')] },
  b_gfplace: { k: 'b', b: [bk('talqin', '2/226'), bk('miraj', '8/922'), bk('muhtaj', '4/25'), bk('matalib', '4/570')] },
  b_akd: { k: 'b', b: [bk('qawanin', '257'), bk('mabsut', '29/183'), bk('rawda', '6/25'), bk('mughni', '6/313')] },
  b_mush: { k: 'b', b: [bk('muwatta', '2/508'), bk('mabsut', '29/154'), bk('hawi', '8/155'), bk('mughni', '6/280')] },
  b_malik: { k: 'b', b: [bk('bahja', '2/671'), bk('minah', '9/625')] },
  b_gm: { k: 'b', b: [bk('istidhkar', '5/351'), bk('miraj', '8/922'), bk('muhtaj', '4/25'), bk('mughni', '6/303'), bk('bidaya', '4/135')] },
  b_imped: { k: 'b', b: [bk('muwatta', '2/868', 2261), bk('mabsut', '30/47'), bk('mughni', '6/365'), bk('hubayra', '2/98'), bk('mijma', '8/847')] },
  b_far: { k: 'b', b: [bk('muwatta', '2/518'), bk('lubab', '4/200'), bk('rawda', '6/6'), bk('mughni', '6/317'), bk('nasir', '2/35')] },
  b_chain: { k: 'b', b: [bk('talqin', '2/235'), bk('ikhtiyar', '5/117'), bk('tabyin', '6/250'), bk('jamal', '4/39'), bk('muqni', '273'), bk('maratib', '102')] },
  b_haml: { k: 'b', b: [bk('khurashi', '8/224'), bk('hindiyya', '6/456'), bk('rawda', '6/39'), bk('murbi', '3/45'), bk('mawsua', '18/146', 11699), bk('zuhayli', '10/7886')] },
  b_lost: { k: 'b', b: [bk('tahbir', '5/627'), bk('hindiyya', '6/456'), bk('mabsut', '30/54'), bk('rawda', '6/35'), bk('mughni', '6/389')] },
  b_same: { k: 'b', b: [bk('muwatta', '2/520', 1486), bk('mabsut', '30/27'), bk('rawda', '6/33'), bk('mughni', '6/378'), bk('bidaya', '4/138')] },
  b_wajiba: { k: 'l', b: [['Moudawana, art. 369-372, p. 81-82', 'مدونة الأسرة، المواد 369 إلى 372، ص 81-82', '', '', 'https://cour-constitutionnelle.ma/Documents/Lois/%D9%85%D8%AF%D9%88%D9%86%D8%A9%20%D8%A7%D9%84%D8%A3%D8%B3%D8%B1%D8%A9.pdf'], bk('zuhayli', '10/7563')] },
  b_reform: { k: 'l', b: [['Médias24, 31/12/2026', 'ميديا 24، 31/12/2026', '', '', 'https://medias24.com/2026/12/31/mariage-des-mineures-ouahbi-detaille-les-pistes-pour-durcir-la-legislation-1809175'], ['Les clés du Maroc, 25/11/2026', 'مفاتيح المغرب، 25/11/2026', '', '', 'https://www.lesclesdumaroc.com/articles/reforme-moudawana']] },
  b_div: { k: 'b', b: [bk('tabyin', '2/246'), bk('manar', '2/97', 654), bk('maratib', '103')] },
  b_ill: { k: 'b', b: [bk('mabsut', '6/154'), bk('bayan', '9/26'), bk('mughni', '6/395')] },
  b_couple: { k: 'l', b: [['notaire.be', 'موقع الموثقين البلجيكيين', '', '', 'https://www.notaire.be/nouveautes/detail/une-clause-dattribution-dans-votre-contrat-de-mariage-une-meilleure-protection']] },
  b_convert: { k: 'l', b: [['AMJA, p. 5', 'مجمع فقهاء الشريعة بأمريكا، التوارث عند اختلاف الملة، ص 5', '', '', 'https://amjaonline.org/wp-content/uploads/2024/10/%D8%A7%D9%84%D8%AA%D9%88%D8%A7%D8%B1%D8%AB-%D8%B9%D9%86%D8%AF-%D8%A7%D8%AE%D8%AA%D9%84%D8%A7%D9%81-%D8%A7%D9%84%D9%85%D9%84%D8%A9-%D8%AF.-%D9%85%D8%B5%D8%B7%D9%81%D9%89-%D8%B3%D9%84%D9%8A%D9%85%D8%A7%D9%86-%D9%83%D8%A7%D9%85%D9%84.pdf']] },
  b_dinar: { k: 'b', b: [bk('asna', '3/27')] },
  b_debts: { k: 'b', b: [bk('mawsua', '11/219', 7175), bk('dasuqi', '4/458'), bk('bidaya', '4/122'), bk('mughni', '3/233'), bk('ifta', '1/340')] },
  b_wedlock: { k: 'b', b: [bk('mijma', '8/820'), bk('mijma', '8/822')] },
  b_adopt: { k: 'b', b: [bk('islamqa', '5/5705', 7683)] },
  b_women: { k: 'b', b: [bk('islamqa', '5/5715', 7693)] },
};
// règle affichée -> preuves
const PROOF = {
  before: ['b_order', 'h_ali', 'q11'], beforeAmt: ['b_order', 'h_ali'],
  block_closer: ['b_hajb'], block_gf: ['b_gf'], block_mother: ['b_hajb'], block_fuller: ['b_hajb'], block_link: ['b_gm'], block_stronger: ['h_ali', 'b_hajb'], block_sisterresid: ['h_masud', 'h_muadh', 'b_hajb'],
  block_kalala: ['q12', 'b_hajb'], block_two_D: ['b_hajb'], block_two_FS: ['b_hajb'], block_muadda: ['b_gf'], block_SS: ['h_zayd', 'b_hajb'],
  H_half: ['q12'], H_quarter: ['q12'], W_quarter: ['q12'], W_eighth: ['q12'],
  M_third: ['q11'], M_sixth_desc: ['q11'], M_sixth_sib: ['q11', 'b_sib'], M_third_rest: ['b_omar', 'q11'],
  GM_sixth: ['h_gm'], GM_sixth_F: ['h_gm', 'b_gm'], GM_shared: ['h_gm'], F_sixth: ['q11'], F_sixth_rest: ['q11', 'h_rest'], F_sixth_full: ['q11', 'h_rest'],
  GF_sixth: ['b_gfplace'], GF_sixth_rest: ['b_gfplace', 'h_rest'], GF_sixth_full: ['b_gfplace', 'h_rest'],
  D_half: ['q11'], D_twothirds: ['q11', 'h_saad'], SD_half: ['h_zayd'], SD_twothirds: ['h_zayd'], SD_sixth: ['h_masud'],
  FS_half: ['q176'], FS_twothirds: ['q176'], PS_half: ['q176', 'b_furud'], PS_twothirds: ['q176', 'b_furud'], PS_sixth: ['b_furud'],
  MU_sixth: ['q12'], MU_third: ['q12'], mushtaraka: ['b_mush'],
  rest_one: ['h_rest', 'b_hajb'], rest_son: ['h_rest', 'q11'], rest_kids: ['q11'], rest_grandkids: ['h_zayd'], rest_sibs: ['q176'],
  rest_F: ['q11', 'h_rest'], rest_F2: ['h_rest'], rest_GF: ['b_gfplace', 'h_rest'], rest_GF2: ['h_rest'], rest_sisD: ['h_masud', 'h_muadh'],
  nothing: ['h_rest'], awl: ['b_awl'], radd: ['b_radd', 'q875'], raddAll: ['b_code'], treasury: ['b_radd'], residue: ['b_far', 'q875', 'h_uncle', 'b_radd'],
  gf: ['b_gf'], gf_min: ['b_gf'], sib_gf: ['b_gf', 'q176'], fs_muadda: ['b_gf'], pat_muadda: ['b_gf'], gf_malik: ['b_malik'], akd1: ['b_akd'], akd3: ['b_akd'],
};
// règle affichée -> points de consensus (numéros de src/ijma.js).
// n = combien il y a de chaque proche ; who = les personnes de la phrase ; by = celles qui bloquent
const AGN = ['S', 'SS', 'FB', 'PB', 'FBS', 'PBS', 'FU', 'PU', 'FUS', 'PUS'];   // ceux qui n'ont pas de part connue : ils prennent le reste
const any = (a, ...k) => k.some(x => a.includes(x)), kin = n => ['FB', 'FS', 'PB', 'PS', 'MB', 'MS'].reduce((a, k) => a + (n[k] || 0), 0);
const CONSENSUS = {
  H_half: () => [289], H_quarter: () => [290], W_quarter: n => n.W > 1 ? [291, 293] : [291], W_eighth: n => n.W > 1 ? [292, 293] : [292],
  M_third: n => n.F && !n.H && !n.W ? [286] : [], rest_F: n => n.M && !n.H && !n.W && kin(n) < 2 ? [286] : [],
  GM_sixth: () => [304], GM_sixth_F: () => [304], GM_shared: () => [304, 307],
  F_sixth: n => n.S ? [315] : [], GF_sixth: n => n.S ? [312, 315] : [312], GF_sixth_rest: () => [312], GF_sixth_full: () => [312], rest_GF: () => [312],
  D_half: n => n.SS && !n.SD ? [283] : [], D_twothirds: n => n.D > 2 ? [278, 299] : [278], SD_half: () => [279], SD_twothirds: () => [279],
  PS_half: () => [301], PS_twothirds: () => [301], MU_sixth: () => [297], MU_third: () => [297],
  rest_kids: () => [277], rest_son: (n, who) => who.includes('S') ? (n.F ? [277, 315] : [277]) : [], rest_grandkids: n => n.D ? [] : [279], rest_sibs: (n, who) => who.includes('FB') ? [288] : [301],
  rest_one: (n, who) => who.includes('SS') && n.D === 1 && !n.SD ? [283] : who.includes('FB') && Object.keys(n).length === 1 ? [300] : Object.keys(n).every(k => AGN.includes(k)) ? [318] : [],
  block_mother: () => [309], block_two_D: () => [281], block_two_FS: () => [302],
  block_kalala: (n, who, by) => [...(any(by, 'S', 'D') ? [296] : any(by, 'SS', 'SD') ? [313] : []), ...(by.includes('F') ? [297] : by.includes('GF') ? [314] : [])],
  block_closer: (n, who, by) => [...(who.includes('GF') ? [311] : []), ...(any(who, 'FB', 'FS', 'PB', 'PS') && any(by, 'S', 'SS', 'F') ? [298] : [])],
};
// les points de consensus, rangés par thème pour l'écran Sources
const THEMES = { spouse: [289, 290, 291, 292, 293], kids: [277, 278, 299, 279, 281, 283, 280], parents: [286, 315], grandparents: [304, 307, 309, 311, 312], siblings: [298, 288, 300, 301, 302, 296, 297, 313, 314], far: [318], div: [402, 403], imped: [320, 321] };
// questions fréquentes, dans l'ordre d'affichage -> sources
const FAQ = {
  fatwa: [], law: [], reform: ['b_reform', 'b_code'], debts: ['b_debts', 'h_ali'], couple: ['b_couple'], orphans: ['h_zayd', 'ij:280', 'b_wajiba', 'q180'], unborn: ['h_born', 'b_haml'], chain: ['b_chain'], lost: ['b_lost'], same: ['b_same'],
  killer: ['ij:320.321', 'b_imped', 'h_killer'], convert: ['h_faith', 'b_convert'], divorce: ['ij:402.403', 'b_div', 'b_ill'], adopt: ['q335', 'b_adopt'], wedlock: ['b_wedlock'], more: ['h_will'],
};
// une preuve « ij:289.293 » = ces points de consensus
const consensus = (key, n, who = [], by = []) => { const a = CONSENSUS[key] ? CONSENSUS[key](n, who, by) : []; return a.length ? ['ij:' + a.join('.')] : []; };
const source = k => k.startsWith('ij:') ? { k: 'i', n: k.slice(3).split('.'), b: [] } : SRC[k];
const ijUrl = n => T(IJMA[n][0], '1,' + IJMA[n][1]);
// passage exact du verset : [verset, premier mot, dernier mot, phrase de la traduction]
// (contrôlé mot à mot par test/passages.js)
const PASS = {
  womb: ['q875', 10, 17, 1],
  kids: ['q11', 5, 8, 0], d23: ['q11', 10, 18, 1], d12: ['q11', 20, 24, 2], par16: ['q11', 26, 36, 3], m13: ['q11', 38, 46, 4], m16: ['q11', 48, 53, 5], after: ['q11', 55, 61, 6],
  h12: ['q12', 1, 10, 0], h14: ['q12', 12, 19, 1], w14: ['q12', 29, 37, 2], w18: ['q12', 39, 46, 3], mu16: ['q12', 56, 70, 4], mu13: ['q12', 72, 80, 5],
  fs12: ['q176', 7, 18, 2], fs23: ['q176', 28, 34, 4], sibs: ['q176', 36, 44, 5],
};
// règle affichée (ou étape de leçon) -> passages à surligner
const MARKS = {
  before: ['after'], H_half: ['h12'], H_quarter: ['h14'], W_quarter: ['w14'], W_eighth: ['w18'],
  M_third: ['m13'], M_third_rest: ['m13'], M_sixth_desc: ['par16'], M_sixth_sib: ['m16'], F_sixth: ['par16'], F_sixth_rest: ['par16'], F_sixth_full: ['par16'], rest_F: ['m13'],
  D_half: ['d12'], D_twothirds: ['d23'], rest_kids: ['kids'], rest_son: ['kids'],
  FS_half: ['fs12'], FS_twothirds: ['fs23'], PS_half: ['fs12'], PS_twothirds: ['fs23'], rest_sibs: ['sibs'], sib_gf: ['sibs'],
  MU_sixth: ['mu16'], MU_third: ['mu13'], block_kalala: ['mu16'], radd: ['womb'], residue: ['womb'],
  avant2: ['after'], avant4: ['after'], six1: ['h12', 'd12', 'fs12'], six2: ['h14', 'w14'], six3: ['w18'], six4: ['d23', 'fs23'], six5: ['m13', 'mu13'], six6: ['par16', 'mu16'],
  voile5: ['h12'], voile6: ['h14'], reste0: ['w18'], reste1: ['kids'], reste2: ['kids', 'w18'], femme0: ['kids'], femme1: ['par16'], femme2: ['mu16'], femme4: ['kids', 'sibs'], awl0: ['h12'], awl1: ['fs23'], radd0: ['d12', 'par16'],
};
if (typeof module !== 'undefined') { global.IJMA = require('./ijma.js'); module.exports = { SRC, PROOF, PASS, MARKS, CONSENSUS, THEMES, FAQ, consensus, source, ijUrl, LIV }; }
