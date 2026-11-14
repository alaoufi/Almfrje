# قاعدة البيانات والاستضافة — مصدر الحقيقة الوحيد

> **آخر تحقق فعلي: ١٤ نوفمبر ٢٠٢٦** (اتصال مباشر بالموقع الحي والقاعدة).
> إن تعارض أي ملف آخر في المستودع مع هذا الملف فهذا الملف هو الصحيح.
> التفاصيل التشغيلية (الترقية التلقائية للمخطط، المسارات) في `ALMFRJE_INFRA.md`.

## ✅ الإنتاج الفعلي (مُتحقَّق منه)

| المكوّن | القيمة | كيف تُحقِّق |
|---|---|---|
| **الموقع** | `https://almfrje.alaoufi.me/` ← يحوّل إلى `/almfrje/` | — |
| **الاستضافة** | **Cloudflare Workers** عبر OpenNext (`wrangler.jsonc`، اسم العامل `almfrje`) | ترويسة `server: cloudflare` |
| **مستودع GitHub** | `alaoufi/Almfrje` فرع `main` — الدفع يُنشر تلقائياً | — |
| **قاعدة البيانات** | Supabase — المشروع **`noupszhgfyqhfotokabj`** | `curl https://almfrje.alaoufi.me/almfrje-config` |
| **مكانها في لوحة Supabase** | مبدّل المنظمات ← منظمة **«Almfrje»** ← مشروع **«almfrje»** | — |
| **محرّر SQL** | `https://supabase.com/dashboard/project/noupszhgfyqhfotokabj/sql/new` | — |
| **إصدار المخطط** | `schema_rev = 2026-09-05-1` (مطابق لـ `lib/almfrje-schema.ts`) | جدول `almfrje_settings` (مقروء بمفتاح anon) |
| **النسخ اليومي** | GitHub Actions ‏`.github/workflows/almfrje-daily-backup.yml` (01:00 UTC) ← `/api/almfrje-backup` | تبويب Actions في GitHub |

الكود يشير إلى نفس القاعدة في كل المواضع: `public/almfrje/config.js`،
والقيمة الافتراضية في `next.config.mjs`، ومتغيّرات `wrangler.jsonc`، والموقع الحي.

## 🔢 عدّ الأفراد
جدول `almfrje_persons` محمي بـ RLS (يقرؤه المدير والمشرفون فقط)، فلا يمكن عدّه
من خارج الموقع بالمفتاح العام. للعدّ الدقيق نفّذ في محرّر SQL أعلاه:
```sql
select count(*) from almfrje_persons;
select id, name, created_at, created_by_name from almfrje_persons order by id desc limit 5;
```
آخر مضاف مؤكَّد عبر البحث العام (١٤ نوفمبر ٢٠٢٦): **فزاع** (id 3040) —
فزاع بن اسامه بن محمد بن شامان بن الحميدي بن محمد بن سيف بن فراج.

> ملاحظة: أرقام `id` لا تساوي العدد (فيها فجوات من الحذف والاستيراد السابق).

## ❌ غير مستخدَم — لا تعمل عليه
| العنصر | الحالة |
|---|---|
| مشروع Supabase `vzlivdymyiaplnasplvg` (منظمة «alaoufi.me»، سنغافورة) | نسخة قديمة مهجورة، **وغير قابل للوصول** إطلاقاً عند التحقق (١٤ نوفمبر ٢٠٢٦). أي SQL فيه لا يصل الإنتاج. |
| Vercel | لا يوجد أي مشروع على حساب Vercel (فريق `mo`) — الموقع **ليس** على Vercel. `vercel.json` بقايا قديمة. |
| Netlify | `netlify.toml` إعداد بديل غير مستخدم. |
| مؤسسات Supabase أخرى (`ryza2030`, `Syanah`, …) | لا علاقة لها بهذا الموقع. |

## ⚙️ متغيّرات البيئة (لوحة Cloudflare ← Workers ← `almfrje` ← Settings)
- `ALMFRJE_SUPABASE_URL` / `ALMFRJE_SUPABASE_ANON_KEY` — عامة، موجودة في `wrangler.jsonc`.
- `ALMFRJE_SERVICE_ROLE_KEY` (أو `SUPABASE_SERVICE_ROLE_KEY`) — **سرّي**، يُضبط في Cloudflare فقط.
- `ALMFRJE_SUPABASE_PAT` — لترقية المخطط تلقائياً.
- `CRON_SECRET` — يطابق سرّ GitHub `ALMFRJE_CRON_SECRET` للنسخ اليومي.

مفتاح الخدمة (`service_role`) تجده عند الحاجة في: لوحة Supabase ← مشروع almfrje
← Project Settings ← API Keys. لا تضعه في أي ملف داخل المستودع.
