# بنية تشغيل موقع قبيلة المفارجة — مرجع دائم (لا يحوي أسراراً)

> ✅ مُراجَع ١٤ نوفمبر ٢٠٢٦: القاعدة `noupszhgfyqhfotokabj` مؤكَّدة، والاستضافة **Cloudflare Workers** (لا Vercel). الملخّص الموحّد في `DATABASE.md`.

> سُجّل هذا الملف بعد رحلة بحثٍ طويلة عن مكان قاعدة البيانات (٦ يوليو ٢٠٢٦) — اقرأه أولاً قبل أي عملٍ على البنية.

## 🗄️ قاعدة البيانات (الإنتاج) — Supabase
| البند | القيمة |
|---|---|
| مُعرّف المشروع (ref) | `noupszhgfyqhfotokabj` |
| الرابط | `https://noupszhgfyqhfotokabj.supabase.co` |
| **مكانه في اللوحة** | supabase.com ← مبدّل المنظمات ⇅ ← منظمة **«Almfrje»** (وليست «alaoufi.me»!) ← مشروع **«almfrje»** |
| محرّر SQL مباشرة | `https://supabase.com/dashboard/project/noupszhgfyqhfotokabj/sql/new` |
| المنطقة | AWS **ap-southeast-2 (سيدني)** — أُنشئ ~٦ يونيو ٢٠٢٦ |
| الخطة | مجانية (NANO) |

⚠️ **تنبيه من تجربة مريرة:** في حساب المالك منظمة أخرى «alaoufi.me» فيها مشروع باسم «alaoufi» (`vzlivdymyiaplnasplvg`) — هذا **نسخة قديمة مهجورة** من القاعدة (آخر بياناتها ٥ يونيو ٢٠٢٦، لا يوجد فيها جدول الملاحظات). أي SQL يُنفَّذ فيه **لا يصل الإنتاج**. لا تعمل عليه — عدا أن تخزينه (storage) ما يزال يستضيف صورة وثيقة اللزمة المشار إليها في الإعدادات.

## ☁️ الاستضافة — Cloudflare Workers (OpenNext)
- العامل: `almfrje` (`wrangler.jsonc`) مربوط بمستودع GitHub `alaoufi/Almfrje`، النشر تلقائي من فرع `main`.
- الدومين: `almfrje.alaoufi.me` (الجذر يحوّل إلى `/almfrje/`).
- الأسرار (مفتاح الخدمة، PAT، CRON_SECRET) تُضبط في لوحة Cloudflare ← Workers ← `almfrje` ← Settings.
- ⚠️ Vercel لم يعد مستخدَماً (لا مشاريع على الحساب)؛ `vercel.json` بقايا قديمة.
- وسيط قاعدة البيانات `/sbdb/:path*` (في `next.config.mjs`) يمرّر REST/Auth عبر نطاق الموقع — للشبكات التي تحجب نطاق Supabase (يتحوّل إليه المتصفح تلقائياً).

## 🔑 ترقية مخطط القاعدة — تلقائية بالكامل ✅ (منذ ٦ يوليو ٢٠٢٦)
المخطط الكامل في `lib/almfrje-schema.ts` (idempotent). مسار التطبيق `/api/almfrje-setup` يجرّب بالترتيب:
1. **Management API** بمفتاح `ALMFRJE_SUPABASE_PAT` (مفتاح باسم `almfrje` في Access Tokens بحساب المالك؛ أُضيف أصلاً في Vercel ٦ يوليو ٢٠٢٦ — يجب أن يكون الآن في متغيّرات Cloudflare).
2. احتياط: **اتصال Postgres مباشر** عبر `ALMFRJE_DB_URL` (أو POSTGRES_*) بشرط أن يحمل الرابط ref المشروع — غير مضاف (غير مطلوب حالياً).
3. عند فشل الكل: **توست ⚠️ للمدير** عند دخوله (مرة كل ٢٢ ساعة) بنص السبب — لا فشل صامت.

**آلية العمل المؤكدة:** أي تعديل يُدفع إلى `lib/almfrje-schema.ts` ← نشر تلقائي ← أول دخولٍ للمدير يطبّقه على القاعدة تلقائياً.
**التحقق:** ختم `schema_rev` في `almfrje_settings` (يُرفع مع كل تعديل مخطط، وقراءته متاحة بمفتاح anon) — آخر تحقق ناجح: `2026-09-05-1` (١٤ نوفمبر ٢٠٢٦).

## 🧭 معالم أخرى
- مفاتيح البيئة في Cloudflare: `ALMFRJE_SUPABASE_URL / ALMFRJE_SUPABASE_ANON_KEY / ALMFRJE_SERVICE_ROLE_KEY` (والرجوع للمشتركة `NEXT_PUBLIC_*` عند غيابها) — انظر `lib/almfrje-env.ts`.
- الاحتياطي الثابت للمتصفح `public/almfrje/config.js` — **يجب أن يطابق مشروع الإنتاج دائماً** (اختلافه سابقاً سبّب ظهور شاشة المسؤول للزوار وفشل الدخول عند تعذر `/almfrje-config`).
- بريد المالك المعروف: alaoufi@gmail.com — لوحات Vercel وSupabase وGitHub كلها بحسابه.
- نسخ احتياطية: يومية سحابية داخل القاعدة + تنزيل يدوي (JSON كامل) من «النسخ والتصدير». آخر نسخة يدوية محفوظة عند المالك: ٦ يوليو ٢٠٢٦ (١٥٠٧ أشخاص).
