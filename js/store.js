// المحتوى: أول إشي النسخة المحفوظة على الجهاز (بدون نت)، وبعدها الجديد من الموقع
const URL_CONTENT = "./data/content.json",
  KEY = "morajaati-progress";
let last = "";
export async function loadContent(show) {
  const use = async (r) => {
    const t = await r.text(),
      c = JSON.parse(t);
    if (t !== last) {
      last = t;
      show(c);
    }
  };
  let ok = false;
  try {
    const c = await caches.match(URL_CONTENT);
    if (c && !last) await use(c);
    ok = !!last;
  } catch {}
  try {
    const r = await fetch(URL_CONTENT, { cache: "no-cache" });
    if (r.ok) {
      await use(r);
      ok = true;
    }
  } catch {}
  return ok;
}
// التقدم بينحفظ على الجهاز نفسه فقط
let memory = {};
export function readProgress() {
  try {
    memory = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {}
  return memory;
}
export function saveProgress(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
