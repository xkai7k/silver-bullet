// Your passwords (logins.js): the question after a sign-in, and the window where they are, with bringing them in from Brave or any browser
(() => {
  if (typeof pv === 'undefined' || !pv.logins) return; const N = (n) => cnt(n, 'حساب');
  const dlg = (cls, html) => { const d = document.createElement('dialog'); d.className = cls; d.innerHTML = html; d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); return d; };
  pv.onLoginAsk((o) => {
    let a = 'no'; const d = dlg('trk-ask', `<h2>${o.again ? 'أحدّث الباسورد؟' : 'أحفظ الباسورد؟'}</h2><p class="hint"><bdi dir="ltr">${esc(o.h)}</bdi></p>${o.u ? `<p class="hint"><bdi dir="ltr">${esc(o.u)}</bdi></p>` : ''}<p class="hint">ينحفظ مشفّر في جهازك، والمرة الجاية ينكتب لحاله أول ما تضغط خانة الدخول.</p><div class="actions"><button type="button" class="btn ghost" data-a="never">لا تسألني هنا</button><button type="button" class="btn ghost" data-a="no">لا</button><button type="button" class="btn primary" data-a="yes">احفظ</button></div>`);
    d.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { a = b.dataset.a; d.close(); }); d.addEventListener('close', () => { pv.logins('answer', o.id, a); if (a === 'yes') toast('انحفظ', 2500); }); d.querySelector('[data-a=yes]').focus();
  });
  async function open() {
    let L = await pv.logins('list'), q = '', wipe = null; const d = dlg('lg-box', '');
    const rows = () => { const l = L.list.filter((x) => !q || (x.h + ' ' + x.u).toLowerCase().includes(q)); return l.length ? l.slice(0, 300).map((x) => `<li><span><b><bdi dir="ltr">${esc(x.h)}</bdi></b><small><bdi dir="ltr">${esc(x.u || '—')}</bdi></small></span><button type="button" class="btn ghost sm" data-del="${esc(x.h)}" data-u="${esc(x.u)}">حذف</button></li>`).join('') : `<li class="lg-none">${L.list.length ? 'ما لقيت شي بهالاسم' : 'ما فيه باسوردات محفوظة للحين'}</li>`; };
    const draw = () => {
      d.innerHTML = `<h2>باسورداتك</h2>${L.ok ? '' : '<p class="hint">قفل ويندوز مو شغّال على هالجهاز، فما أقدر أحفظها بأمان.</p>'}
        <label class="check"><input type="checkbox" data-on ${L.off ? '' : 'checked'}><span class="st"><b>احفظها وعبّها لي</b><small>للمواقع اللي تفتحها داخل البرنامج</small></span></label>
        ${wipe ? `<div class="lg-wipe"><p><b>${wipe.n || wipe.up ? `نقلت ${N(wipe.n + wipe.up)}` : 'كلها موجودة من قبل'}</b><br>ملف <bdi dir="ltr">${esc(wipe.name)}</bdi> فيه كل باسورداتك مكتوبة بدون تشفير. أحذفه نهائي؟</p><div class="actions"><button type="button" class="btn ghost" data-keep>خلّه</button><button type="button" class="btn primary" data-wipe>احذف الملف</button></div></div>`
    : `<details class="lg-how" ${L.list.length ? '' : 'open'}><summary>انقلها من Brave</summary><ol><li>افتح Brave واكتب فوق <bdi dir="ltr">brave://password-manager/settings</bdi></li><li>اضغط <bdi dir="ltr">Download file</bdi> جنب <bdi dir="ltr">Export passwords</bdi>، وأكّد برمز ويندوز.</li><li>ارجع هنا واضغط "اختر الملف".</li></ol><button type="button" class="btn primary" data-import ${L.ok ? '' : 'disabled'}>اختر الملف</button></details>`}
        <input class="lg-q" type="search" placeholder="ابحث في ${N(L.list.length)}" value="${esc(q)}" ${L.list.length > 6 ? '' : 'hidden'}><ul class="lg-l">${rows()}</ul><div class="actions"><button type="button" class="btn ghost" data-x>إغلاق</button></div>`;
      const s = d.querySelector('.lg-q'); s.oninput = () => { q = s.value.trim().toLowerCase(); d.querySelector('.lg-l').innerHTML = rows(); };
    };
    d.addEventListener('change', async (e) => { if (e.target.matches('[data-on]')) { L = await pv.logins('set', 'off', !e.target.checked); draw(); } });
    d.addEventListener('click', async (e) => { const b = e.target.closest('button'); if (!b) return; if ('x' in b.dataset) return d.close();
      if (b.dataset.del) { if (!confirm(`أحذف باسورد ${b.dataset.del}؟`)) return; L = await pv.logins('set', 'del', b.dataset.del, b.dataset.u); d.querySelector('.lg-l').innerHTML = rows(); }
      if ('import' in b.dataset) { const r = await pv.logins('import'); if (r.none) return; if (!r.ok) return toast('هالملف مو ملف باسوردات. لازم يكون اللي طلعته من المتصفح', 5000); wipe = r; L = await pv.logins('list'); draw(); }
      if ('wipe' in b.dataset) { const ok = await pv.logins('wipe'); wipe = null; draw(); toast(ok ? 'انحذف الملف' : 'ما قدرت أحذفه، احذفه بنفسك من التنزيلات', 5000); } if ('keep' in b.dataset) { wipe = null; draw(); } });
    draw();
  }
  window.Logins = { open }; const b = $('#advLogins'); if (b) b.onclick = () => { b.closest('dialog')?.close(); open(); };
})();
