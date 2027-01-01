// What an option does, in one short line. In the menus it's written at the bottom of the menu for the option the mouse is on (nothing pops over
// anything); on the buttons of the songs page it's a small label that comes after the mouse has stayed a moment.
const CTX_TIP = {
  // a song
  'تشغيل': 'تبدأ الحين', 'تكرار': 'تعيد نفسها لين توقفها', 'ميكس': 'أغاني تشبهها، ما توقف', 'عجبتني': 'تنحفظ في "اللي عجبتني"', 'عشوائي': 'نفس الأغاني بترتيب مخلوط',
  'شغّلها التالية': 'تجي على طول بعد الأغنية الحالية', 'أضفها للطابور': 'تشتغل بعد اللي ضفته أنت، وقبل باقي القائمة', 'أضفها لقائمة…': 'تختار وحدة من قوائمك أو تسوي قائمة جديدة',
  'وقّفها ٣٠ يوم': 'ما تجيك في العشوائي والميكس شهر، وبعدها ترجع لحالها', 'لا تشغّلها تلقائيًا': 'ما تشتغل إلا إذا ضغطت عليها أنت', 'رجّعها للتشغيل': 'ترجع تطلع لك في العشوائي والميكس',
  'صفحة الفنان': 'كل أغانيه وألبوماته', 'أغاني نفس الفنان': 'يدوّر لك باسم الفنان', 'نسخ الرابط': 'رابط الأغنية، ترسله لأي أحد', 'اختر أكثر من أغنية': 'علّم على كذا أغنية وشغّلها أو أضفها مرة وحدة',
  'شيلها من القائمة': 'تنشال من هالقائمة بس', 'شيلها من الطابور': 'ما تشتغل بعد، وتبقى في قوائمك',
  // a list
  'فتح': 'يفتحها ويعرض اللي داخلها', 'احفظها في مكتبتي': 'تصير وحدة من قوائمك', 'أضفها كلها للطابور': 'كل أغانيها تشتغل بعد اللي ضفته أنت', 'حدّثها من موقعها': 'يجيب الأغاني الجديدة من القائمة الأصلية', 'حدّثها من المجلد': 'يجيب الأغاني الجديدة من مجلدها على جهازك',
  'نسخ رابط القائمة': 'رابط فيه كل أغانيها، ترسله لأخوياك', 'غيّر الاسم…': 'اسم القائمة عندك بس', 'غيّر الغلاف…': 'صورة من جهازك أو من صور ألعابك', 'حط غلاف…': 'صورة من جهازك أو من صور ألعابك', 'شيل الغلاف': 'ترجع بدون صورة',
  'رتّب الأغاني…': 'بالاسم أو الفنان أو المدة', 'احذف المكرر': 'يخلي نسخة وحدة من كل أغنية', 'انسخ القائمة': 'قائمة ثانية بنفس الأغاني، تعدّل عليها براحتك', 'قدّمها': 'تطلع قبل اللي قبلها في قوائمك', 'حذف القائمة': 'تنحذف القائمة نفسها من عندك',
  'حسب الاسم': 'من الألف للياء', 'حسب الفنان': 'أغاني كل فنان مع بعض', 'الأقصر أول': 'من أقصر أغنية لأطولها', 'اقلب الترتيب': 'الأخيرة تصير الأولى',
  // the page's own menu
  'قائمة جديدة…': 'اكتب اسم، أو الصق رابط من أي موقع أغاني', 'اخلط قوائمي…': 'تختار كذا قائمة وتشتغل مخلوطة بدون تكرار', 'ملخص أسبوعك': 'كم سمعت، ومين أكثر فنان وأغنية', 'سنتي في سبوتيفاي': 'ملخص سنتك من حسابك',
  'شكل الصفحة…': 'تختار من ٨ أشكال، ليلي أو نهاري', 'الألوان والخط والخلفية…': 'تعدّل الشكل على ذوقك وتحفظه', 'أظهر سطر الكلمات': 'سطر من كلمات الأغنية تحت اسمها', 'أخفِ سطر الكلمات': 'يشيل سطر الكلمات اللي تحت الاسم',
  'جودة الصوت…': 'بيس أقوى، صوت أوضح، أو على كيفك', 'السرعة والتكرار والمؤقت…': 'سرّع الأغنية، كرّر مقطع منها، أو توقف بعد وقت', 'خفض الصوت وقت الكلام…': 'توطى الأغنية لما أحد يتكلم في ديسكورد', 
  'اختصارات الكيبورد…': 'أزرار تشغّل وتقدّم الأغنية بدون الماوس', 'اختصار نافذة الأغنية…': 'الزر اللي يطلّع نافذة الأغنية الصغيرة', 'احسب السماع في حسابي…': 'عشان ينحسب لك في سبوتيفاي أو SoundCloud', 'غيّر مصدر الأغاني…': 'اسمع من سبوتيفاي أو Apple Music أو غيرها',
  'رجّعها للبرنامج': 'تقفل النافذة وتكمل الأغنية داخل البرنامج', 'نافذة مستقلة': 'تبقى شغّالة حتى لو فتحت لعبة', 'سكّر النافذة الصغيرة': 'الأغنية تكمل بدونها', 'الكليب فوق كل شي': 'الكليب في نافذة صغيرة فوق باقي البرامج', 'نافذة صغيرة فوق كل شي': 'اسم الأغنية وأزرارها فوق باقي البرامج',
  // games and pages
  'البدء من أول': 'ينسى مكانك ويبدأ من الصفر', 'إضافة لمزاج…': 'تطلع لك لما تختار هالمزاج', 'تغيير التصنيف…': 'ينقلها لقسم ثاني', 'تثبيت أول الصفحة': 'تبقى قبل كل شي في الصفحة', 'إلغاء التثبيت': 'ترجع لترتيبها العادي', 'إضافة للمفضلة': 'تطلع مع مفضلتك', 'إزالة من المفضلة': 'تبقى في مكتبتك عادي', 'إضافة للشريط العلوي': 'تفتحها بضغطة من فوق', 'تغيير الغلاف…': 'صورة من جهازك أو من النت', 'إخفاء من هنا': 'تنشال من هالصف بس، وتبقى في صفحتها', 'حدد ملف التشغيل…': 'تختار الملف اللي يفتح اللعبة', 'بدّل للنسخة الثانية': 'تشغّل النسخة الثانية من نفس اللعبة', 'ادمجها مع بطاقة ثانية…': 'لو نفس اللعبة طالعة مرتين', 'قيّمها': 'تعطيها درجة للقصة واللعب والرسوم',
};
const tipFor = (en, text) => en.tip || CTX_TIP[text] || CTX_TIP[en.label] || '';
// at the bottom of the menu: the room for the line is always there, so the menu never changes its size under the mouse
function ctxTips(ctx, tips) {
  if (!tips.size) return; const p = document.createElement('div'), first = 'حط الماوس على أي خيار وأشرحه لك'; p.className = 'ctx-tip'; p.setAttribute('aria-live', 'polite'); p.textContent = first; ctx.append(p);
  const say = (e) => { const b = e.target.closest?.('button'), t = b && tips.get(b); if (b && p.textContent !== (t || '')) { p.textContent = t || ''; p.classList.toggle('on', !!t); } };
  for (const g of ctx.children) if (g !== p) { g.addEventListener('mouseover', say); g.addEventListener('focusin', say); }
}

// ---- the buttons of the songs page ----
const BTN_TIP = {
  back: ['رجوع', 'للصفحة اللي قبل'], pop: ['نافذة مستقلة', 'الأغاني لحالها، وتكمل حتى وأنت تلعب'], skin: ['شكل الصفحة', '٨ أشكال، ليلي ونهاري'], menu: ['كل الخيارات', 'القوائم والشكل والصوت'], page: ['افتحها كصفحة', 'بدل اللوحة الجانبية'], close: ['إغلاق', 'الأغنية تكمل'], newlist: ['قائمة جديدة', 'اكتب اسم أو الصق رابط'],
  shuffle: ['عشوائي', 'يخلط اللي باقي في الطابور'], prev: ['السابقة', ''], pp: ['تشغيل / إيقاف', ''], next: ['التالية', ''], repeat: ['تكرار', 'ضغطة: القائمة كلها، ضغطتين: هالأغنية'], likenow: ['عجبتني', 'تنحفظ في "اللي عجبتني"'],
  fx: ['جودة الصوت', 'بيس أقوى أو صوت أوضح'], tools: ['السرعة والتكرار والمؤقت', 'سرّعها، كرّر مقطع، أو توقف بعد وقت'], big: ['تكبير', 'الأغنية وكلماتها على كامل الصفحة'], popout: ['نافذة صغيرة', 'تبقى فوق باقي البرامج'], full: ['ملء الشاشة', 'الكليب على الشاشة كلها'],
  smartall: ['عشوائي ذكي', 'قائمتك مخلوطة ومعها أغاني تناسبها'], loopall: ['تكرار القائمة', 'لما تخلص تبدأ من أول'], mixlike: ['ميكس', 'أغاني جديدة تشبه هالقائمة'], pick: ['اختيار', 'علّم على كذا أغنية وشغّلها أو أضفها'], share: ['نسخ الرابط', 'ترسل القائمة كلها لأخوياك'], listmenu: ['خيارات القائمة', 'الاسم والغلاف والترتيب والحذف'], mixall: ['عشوائي', 'يشغّل القائمة مخلوطة'], blend: ['اخلط قوائمي', 'تختار كذا قائمة وتشتغل مخلوطة'], tabq: ['الطابور', 'الأغاني الجاية'], tabl: ['الكلمات', 'تمشي مع الأغنية'],
};
{ let t = 0, of = null, box = null;
  const off = () => { clearTimeout(t); t = 0; of = null; if (box) box.classList.remove('show'); };
  const on = (e) => {
    const b = e.target.closest?.('.tn [data-act]'); if (b === of) return; off(); const w = b && !b.closest('.tn-row') && BTN_TIP[b.dataset.act]; if (!w || e.pointerType === 'touch') return;
    if (b.title) { if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', b.title); b.removeAttribute('title'); } // (not the system's label on top of ours)
    of = b; t = setTimeout(() => {
      const D = b.ownerDocument, V = D.defaultView, c = document.getElementById('ctx'); if (!b.isConnected || (c && !c.hidden) || D.querySelector('dialog[open]') || D.documentElement.classList.contains('pane-drag')) return;
      if (!box) { box = document.createElement('div'); box.className = 'tipb'; box.setAttribute('role', 'tooltip'); } if (box.parentNode !== D.body) D.body.append(box);
      box.innerHTML = '<b></b><small></small>'; box.firstChild.textContent = w[0]; box.lastChild.textContent = w[1]; box.lastChild.hidden = !w[1];
      const r = b.getBoundingClientRect(), q = box.getBoundingClientRect(), below = r.bottom + 8 + q.height < V.innerHeight - 6; box.style.left = Math.max(8, Math.min(r.left + r.width / 2 - q.width / 2, V.innerWidth - q.width - 8)) + 'px'; box.style.top = (below ? r.bottom + 8 : r.top - q.height - 8) + 'px'; box.classList.add('show');
    }, 450);
  };
  const seen = new WeakSet(), hook = (D) => { if (!D || seen.has(D)) return; seen.add(D); D.addEventListener('pointerover', on, { passive: true }); for (const k of ['pointerdown', 'wheel', 'contextmenu']) D.addEventListener(k, off, { capture: true, passive: true }); D.addEventListener('pointerleave', off); D.addEventListener('keydown', off, true); };
  hook(document); setInterval(window.restsAway(() => hook(window.POP?.win?.('songs')?.document)), 1500);
}
