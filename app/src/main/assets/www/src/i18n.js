/* Bilingual i18n dictionary (Arabic & Turkish) for Chess Coach */
(function (global) {
  'use strict';

  let currentLang = 'ar';

  const PIECE_NAMES = {
    ar: {
      p: { bare: 'بيدق', def: 'البيدق', plural: 'بيادق' },
      n: { bare: 'حصان', def: 'الحصان', plural: 'أحصنة' },
      b: { bare: 'فيل', def: 'الفيل', plural: 'فيلة' },
      r: { bare: 'قلعة', def: 'القلعة', plural: 'قلاع' },
      q: { bare: 'وزير', def: 'الوزير', plural: 'وزراء' },
      k: { bare: 'ملك', def: 'الملك', plural: 'ملوك' }
    },
    tr: {
      p: { bare: 'piyon', def: 'piyon', plural: 'piyonlar' },
      n: { bare: 'at', def: 'at', plural: 'atlar' },
      b: { bare: 'fil', def: 'fil', plural: 'filler' },
      r: { bare: 'kale', def: 'kale', plural: 'kaleler' },
      q: { bare: 'vezir', def: 'vezir', plural: 'vezirler' },
      k: { bare: 'şah', def: 'şah', plural: 'şahlar' }
    }
  };

  const CLASS_LABELS = {
    ar: {
      brilliant: 'نقلة رائعة',
      great: 'نقلة ممتازة جداً',
      best: 'أفضل نقلة',
      book: 'نقلة كتاب',
      excellent: 'ممتازة',
      good: 'جيدة',
      inaccuracy: 'غير دقيقة',
      mistake: 'خطأ',
      blunder: 'غلطة فادحة'
    },
    tr: {
      brilliant: 'Müthiş Hamle',
      great: 'Harika Hamle',
      best: 'En İyi Hamle',
      book: 'Kitap Hamlesi',
      excellent: 'Mükemmel',
      good: 'İyi',
      inaccuracy: 'Hatalı Hamle',
      mistake: 'Hata',
      blunder: 'Büyük Hata'
    }
  };

  const STRINGS = {
    ar: {
      appTitle: 'مدرب الشطرنج العربي',
      appSubDefault: 'تحليل تلقائي مع شرح تكتيكي مفصل لكل غلطة وصحّة',
      launcherLabel: 'مدرب الشطرنج',
      launcherTitle: 'تحليل المباراة الحالية بالعربي',
      settingsBtnTitle: 'الإعدادات ولصق PGN',
      closeBtnTitle: 'إغلاق',
      white: 'الأبيض',
      black: 'الأسود',
      whiteShort: 'أبيض',
      blackShort: 'أسود',
      vs: 'ضد',
      accuracyLabel: 'دقة لعبك',
      tabOverview: 'ملخص المباراة',
      tabGame: 'مباراة',
      tabMistakes: 'الأخطاء بالتفصيل',
      tabPositives: 'الإيجابيات والصحّات',
      tabTimeline: 'كل النقلات',
      tabSettings: 'الإعدادات / PGN',
      loadingTitle: 'جاري تحليل المباراة بمحرك Stockfish...',
      loadingInit: 'جاري تهيئة المحرك...',
      loadingMoves: 'تم تحليل {current} من أصل {total} وضعية',
      cancelAnalysis: 'إلغاء التحليل',
      tryCurrentPage: 'تحليل الصفحة الحالية',
      copyReport: 'نسخ التقرير',
      reanalyze: 'إعادة التحليل',
      close: 'إغلاق',
      noMistakes: 'ممتاز جداً! ما عندك أي أخطاء أو غلطات فادحة في هذه المباراة 🏆',
      noPositives: 'لا توجد نقلات مصنفة كأفضل/ممتازة بعد.',
      reviewTitle: 'لوحة مراجعة المباراة',
      reviewSub: 'تنقّل بين نقلات المباراة وشاهد تصنيف كل نقلة',
      reviewStart: 'البداية',
      reviewStartPos: 'وضع البداية',
      reviewStartHint: 'استخدم السهمين لمراجعة النقلات',
      reviewMovesHead: 'النقلات',
      reviewPrev: 'السابقة',
      reviewNext: 'التالية',
      reviewPrevTitle: 'النقلة السابقة (سهم يمين)',
      reviewNextTitle: 'النقلة التالية (سهم يسار)',
      showBestArrow: 'إظهار سهم الأفضل',
      hideBestArrow: 'إخفاء سهم الأفضل',
      clearArrows: 'مسح الأسهم',
      arrowHint: 'الزر الأيمن لرسم سهم (<code>Shift</code> أخضر / <code>Ctrl</code> أحمر / <code>Alt</code> أزرق)',
      bestPrefix: 'الأفضل:',
      playedPrefix: 'لعبت:',
      legendYours: 'نقلتك',
      legendBest: 'الأفضل',
      zoomHintMistake: '🔍 اضغط للتكبير ورسم الأسهم',
      zoomHintPos: '🔍 اضغط للتكبير',
      zoomTitle: 'اضغط لتكبير الرقعة ورسم الأسهم',
      whyMistake: 'ليش كانت هذه النقلة خطأ؟',
      betterMove: 'لو لعبت النقلة الأفضل ({best}) كان صار أفضل:',
      opponentThreat: 'رد الخصم المتوقع (التهديد):',
      whyPositive: 'ليش كانت نقلة ممتازة؟',
      aiCoachTitle: '✨ شرح المدرب الذكي:',
      aiDeepMoveBtn: '✨ شرح أعمق لهذه النقلة بالذكاء الاصطناعي',
      aiFullCardTitle: '✨ تقرير مدرب ذكاء اصطناعي مفصل (اختياري)',
      aiFullRegen: 'إعادة توليد الشرح',
      aiFullAsk: 'اطلب شرح كامل بالعربية',
      aiFullHint: 'يعطيك مقالاً تدريبياً سلساً يشرح لك تكتيكات المباراة بالكامل. يحتاج إضافة مفتاح <strong>Gemini API</strong> مجاني في تبويب <strong>الإعدادات</strong>.',
      overallTitle: '📊 التقييم العام والأخطاء المتكررة',
      tipsTitle: '💡 نصائح عملية لمباراتك القادمة',
      topMistakesTitle: '❌ أبرز الأخطاء (اضغط للتفاصيل)',
      topPositivesTitle: '✅ أبرز الإيجابيات',
      noPatterns: 'ممتاز! لم يتكرر أي نمط أخطاء واضح.',
      noTopMistakes: 'ما في أخطاء! أداء نظيف 🔥',
      noTopPositives: 'العب نقلات قوية أكثر لتظهر هنا.',
      allMovesHeader: 'سجل كل النقلات ({count} نقلة)',
      allMovesSub: 'الأبيض والأسود مع التقييم والتصنيف',
      thNum: '#',
      thWhite: 'الأبيض',
      thBlack: 'الأسود',
      thEval: 'التقييم',
      thClass: 'التصنيف',
      settingsTitle: '⚙ إعدادات المدرب',
      langLabel: 'لغة الإضافة (Language / Dil):',
      autoPopupLabel: 'فتح نافذة التحليل تلقائياً فور انتهاء كل مباراة على Chess.com',
      depthLabel: 'عمق وسرعة تحليل Stockfish:',
      depth9: 'سريع (عمق 9 — ثوانٍ قليلة)',
      depth11: 'متوازن (عمق 11)',
      depth13: 'عميق (عمق 13 — موصى به)',
      depth15: 'أقصى دقة (عمق 15 — الأقرب لـ Chess.com)',
      geminiKeyLabel: 'مفتاح Gemini API (يُحفظ محلياً في متصفحك فقط):',
      geminiCardTitle: '✨ مفتاح Gemini API (اختياري لشرح أعمق بالذكاء الاصطناعي)',
      geminiCardDesc: 'بدون المفتاح، التحليل والشرح التكتيكي شغّالان بالكامل مجاناً داخل متصفحك. إذا أضفت مفتاح Gemini مجاني (من Google AI Studio)، ستحصل على زر إضافي لشرح كلامي متكامل مثل مدرب بشري.',
      geminiKeySavedPlaceholder: '•••••••• (مفتاح محفوظ)',
      geminiClearSaved: 'حذف المفتاح المحفوظ',
      geminiModelLatest: 'gemini-3.8-flash (الأحدث وموصى به)',
      geminiModelLabel: 'نموذج الذكاء الاصطناعي:',
      saveSettings: 'حفظ الإعدادات',
      manualPgnTitle: '📋 تحليل مباراة يدوياً عبر لصق PGN',
      manualPgnInputLabel: 'الصق نص PGN هنا:',
      manualPgnSub: 'إذا لعبت مباراة أو نسخت PGN من أي موقع، الصقه هنا واختر لونك:',
      yourColorLabel: 'كنت ألعب باللون:',
      iAmWhite: 'الأبيض',
      iAmBlack: 'الأسود',
      analyzePgnBtn: 'حلل الـ PGN الآن',
      copiedToast: 'تم نسخ التقرير! ✅',
      copyFailToast: 'تعذر النسخ تلقائياً',
      savedToast: 'تم حفظ الإعدادات ✅',
      pastePgnWarn: 'الصق نص PGN أولاً',
      pgnInvalidWarn: 'ما قدرت أقرأ نقلات صحيحة من هذا الـ PGN',
      moveWord: 'نقلة',
      zoomReset: 'إرجاع الوضعية',
      zoomUndo: 'تراجع',
      zoomHideEng: 'إخفاء أسهم المحرك',
      zoomShowEng: 'إظهار أسهم المحرك',
      zoomClear: 'مسح أسهمي',
      zoomHelp: '<strong>الأيسر:</strong> اسحب القطعة لتحريكها • <strong>الأيمن:</strong> اسحب لرسم سهم (مع <code>Shift</code> أخضر / <code>Ctrl</code> أحمر / <code>Alt</code> أزرق) • <strong>الأسهم:</strong> يمين/يسار للتنقل',
      zoomOrigStatus: '(الوضعية الأصلية • دور {turn})',
      zoomFreeStatus: '(تجربة حرة • دور {turn})',
      zoomPlyStatus: '(نقلة {ply} / {total} • دور {turn})',
      evalTooltip: 'تقييم Stockfish: {label} (أفضلية الأبيض: {pct}%)',
      evalThinking: ' — جاري التعمّق...',
      mateEnd: 'انتهت بكش مات',
      drawEnd: 'تعادل',
      calculatingBest: 'جاري حساب الأفضل...',
      resWinMate: 'فوز بكش مات 🎉',
      resLoseMate: 'خسارة بكش مات',
      resDraw: 'تعادل 🤝',
      resWin: 'فوز 🎉',
      resLose: 'خسارة'
    },
    tr: {
      appTitle: 'Türkçe Satranç Koçu',
      appSubDefault: 'Her hata ve iyi hamle için detaylı taktiksel açıklamalı otomatik analiz',
      launcherLabel: 'Satranç Koçu',
      launcherTitle: 'Mevcut oyunu Türkçe analiz et',
      settingsBtnTitle: 'Ayarlar ve PGN yapıştır',
      closeBtnTitle: 'Kapat',
      white: 'Beyaz',
      black: 'Siyah',
      whiteShort: 'Beyaz',
      blackShort: 'Siyah',
      vs: 'vs',
      accuracyLabel: 'Doğruluk Oranın',
      tabOverview: 'Oyun Özeti',
      tabGame: 'Oyun',
      tabMistakes: 'Detaylı Hatalar',
      tabPositives: 'İyi Hamleler',
      tabTimeline: 'Tüm Hamleler',
      tabSettings: 'Ayarlar / PGN',
      loadingTitle: 'Oyun Stockfish motoruyla analiz ediliyor...',
      loadingInit: 'Motor hazırlanıyor...',
      loadingMoves: '{total} konumdan {current} tanesi analiz edildi',
      cancelAnalysis: 'Analizi İptal Et',
      tryCurrentPage: 'Mevcut Sayfayı Analiz Et',
      copyReport: 'Raporu Kopyala',
      reanalyze: 'Yeniden Analiz Et',
      close: 'Kapat',
      noMistakes: 'Harika! Bu oyunda hiç hata veya büyük hata yapmadın 🏆',
      noPositives: 'Henüz en iyi/mükemmel olarak sınıflandırılan hamle yok.',
      reviewTitle: 'Oyun İnceleme Tahtası',
      reviewSub: 'Hamleler arasında gezin ve her hamlenin değerlendirmesini gör',
      reviewStart: 'Başlangıç',
      reviewStartPos: 'Başlangıç Konumu',
      reviewStartHint: 'Hamleleri gezmek için ok tuşlarını kullan',
      reviewMovesHead: 'Hamleler',
      reviewPrev: 'Önceki',
      reviewNext: 'Sonraki',
      reviewPrevTitle: 'Önceki hamle (Sağ ok)',
      reviewNextTitle: 'Sonraki hamle (Sol ok)',
      showBestArrow: 'En İyi Oku Göster',
      hideBestArrow: 'En İyi Oku Gizle',
      clearArrows: 'Okları Temizle',
      arrowHint: 'Ok çizmek için sağ tıkla (<code>Shift</code> yeşil / <code>Ctrl</code> kırmızı / <code>Alt</code> mavi)',
      bestPrefix: 'En İyi:',
      playedPrefix: 'Oynanan:',
      legendYours: 'Senin hamlen',
      legendBest: 'En İyi',
      zoomHintMistake: '🔍 Büyütmek ve ok çizmek için tıkla',
      zoomHintPos: '🔍 Büyütmek için tıkla',
      zoomTitle: 'Tahtayı büyütmek ve ok çizmek için tıkla',
      whyMistake: 'Bu hamle neden hatalıydı?',
      betterMove: 'En iyi hamleyi ({best}) oynasaydın neden daha iyi olurdu:',
      opponentThreat: 'Rakibin beklenen cevabı (tehdit):',
      whyPositive: 'Neden harika bir hamleydi?',
      aiCoachTitle: '✨ Yapay Zeka Koç Açıklaması:',
      aiDeepMoveBtn: '✨ Bu hamle için Yapay Zeka ile derin açıklama',
      aiFullCardTitle: '✨ Detaylı Yapay Zeka Koç Raporu (İsteğe bağlı)',
      aiFullRegen: 'Açıklamayı Yeniden Oluştur',
      aiFullAsk: 'Türkçe Tam Analiz İste',
      aiFullHint: 'Tüm oyunun taktiklerini akıcı bir koçluk yazısıyla açıklar. <strong>Ayarlar</strong> sekmesine ücretsiz bir <strong>Gemini API</strong> anahtarı eklemen gerekir.',
      overallTitle: '📊 Genel Değerlendirme ve Tekrarlayan Hatalar',
      tipsTitle: '💡 Sonraki Oyunun İçin Pratik İpuçları',
      topMistakesTitle: '❌ Öne Çıkan Hatalar (detay için tıkla)',
      topPositivesTitle: '✅ Öne Çıkan İyi Hamleler',
      noPatterns: 'Harika! Belirgin bir hata kalıbı tekrarlanmadı.',
      noTopMistakes: 'Hiç hata yok! Tertemiz oyun 🔥',
      noTopPositives: 'Burada görünmesi için daha güçlü hamleler oyna.',
      allMovesHeader: 'Tüm Hamle Geçmişi ({count} hamle)',
      allMovesSub: 'Değerlendirme ve sınıflandırma ile Beyaz ve Siyah',
      thNum: '#',
      thWhite: 'Beyaz',
      thBlack: 'Siyah',
      thEval: 'Değer',
      thClass: 'Sınıf',
      settingsTitle: '⚙ Koç Ayarları',
      langLabel: 'Eklenti Dili (Language / اللغة):',
      autoPopupLabel: 'Chess.com\'da her oyun bittiğinde analiz penceresini otomatik aç',
      depthLabel: 'Stockfish Analiz Derinliği ve Hızı:',
      depth9: 'Hızlı (Derinlik 9 — birkaç saniye)',
      depth11: 'Dengeli (Derinlik 11)',
      depth13: 'Derin (Derinlik 13 — önerilen)',
      depth15: 'Maksimum Doğruluk (Derinlik 15 — Chess.com\'a en yakın)',
      geminiKeyLabel: 'Gemini API Anahtarı (yalnızca tarayıcında yerel olarak saklanır):',
      geminiCardTitle: '✨ Gemini API Anahtarı (Yapay zeka ile derin açıklama için isteğe bağlı)',
      geminiCardDesc: 'Anahtar olmadan da Stockfish analizi ve Türkçe taktiksel açıklamalar tamamen ücretsiz çalışır. Google AI Studio\'dan ücretsiz bir Gemini anahtarı eklersen, insan koç gibi detaylı açıklamalar alırsın.',
      geminiKeySavedPlaceholder: '•••••••• (kayıtlı anahtar)',
      geminiClearSaved: 'Kayıtlı anahtarı sil',
      geminiModelLatest: 'gemini-3.8-flash (En yeni ve önerilen)',
      geminiModelLabel: 'Yapay Zeka Modeli:',
      saveSettings: 'Ayarları Kaydet',
      manualPgnTitle: '📋 PGN Yapıştırarak Oyunu Manuel Analiz Et',
      manualPgnInputLabel: 'PGN metnini buraya yapıştır:',
      manualPgnSub: 'Başka bir siteden PGN kopyaladıysan buraya yapıştır ve rengini seç:',
      yourColorLabel: 'Oynadığım renk:',
      iAmWhite: 'Beyaz',
      iAmBlack: 'Siyah',
      analyzePgnBtn: 'PGN\'i Şimdi Analiz Et',
      copiedToast: 'Rapor kopyalandı! ✅',
      copyFailToast: 'Otomatik kopyalanamadı',
      savedToast: 'Ayarlar kaydedildi ✅',
      pastePgnWarn: 'Önce PGN metnini yapıştır',
      pgnInvalidWarn: 'Bu PGN\'den geçerli hamleler okunamadı',
      moveWord: 'Hamle',
      zoomReset: 'Konumu Sıfırla',
      zoomUndo: 'Geri Al',
      zoomHideEng: 'Motor Oklarını Gizle',
      zoomShowEng: 'Motor Oklarını Göster',
      zoomClear: 'Oklarımı Temizle',
      zoomHelp: '<strong>Sol tık:</strong> Taşı sürükle • <strong>Sağ tık:</strong> Ok çiz (<code>Shift</code> yeşil / <code>Ctrl</code> kırmızı / <code>Alt</code> mavi) • <strong>Ok tuşları:</strong> Hamle gez',
      zoomOrigStatus: '(Orijinal konum • Sıra: {turn})',
      zoomFreeStatus: '(Serbest inceleme • Sıra: {turn})',
      zoomPlyStatus: '(Hamle {ply} / {total} • Sıra: {turn})',
      evalTooltip: 'Stockfish Değerlendirmesi: {label} (Beyaz avantajı: %{pct})',
      evalThinking: ' — derinleşiyor...',
      mateEnd: 'Şah mat ile bitti',
      drawEnd: 'Berabere',
      calculatingBest: 'En iyi hesaplanıyor...',
      resWinMate: 'Mat ile Galibiyet 🎉',
      resLoseMate: 'Mat ile Mağlubiyet',
      resDraw: 'Berabere 🤝',
      resWin: 'Galibiyet 🎉',
      resLose: 'Mağlubiyet'
    }
  };

  function getLang() {
    return currentLang === 'tr' ? 'tr' : 'ar';
  }

  function setLang(lang) {
    currentLang = lang === 'tr' ? 'tr' : 'ar';
    return currentLang;
  }

  function isTr() {
    return getLang() === 'tr';
  }

  function t(key, vars = null) {
    const dict = STRINGS[getLang()] || STRINGS.ar;
    let str = dict[key] !== undefined ? dict[key] : (STRINGS.ar[key] || key);
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        str = str.split(`{${k}}`).join(String(v));
      }
    }
    return str;
  }

  function pieceName(type, definite = true) {
    const lang = getLang();
    const map = PIECE_NAMES[lang] || PIECE_NAMES.ar;
    const info = map[type] || map.p;
    return definite ? info.def : info.bare;
  }

  function colorName(c) {
    return c === 'w' ? t('white') : t('black');
  }

  function classLabel(key) {
    const map = CLASS_LABELS[getLang()] || CLASS_LABELS.ar;
    return map[key] || key;
  }

  global.CoachI18n = {
    getLang,
    setLang,
    isTr,
    t,
    pieceName,
    colorName,
    classLabel
  };
})(window);
