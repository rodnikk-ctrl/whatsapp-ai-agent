# WhatsApp AI Agent

בסיס עצמאי לסוכן WhatsApp בעברית, עם ארכיטקטורה מרובת לקוחות ומצב בטוח שבו הסוכן מציע תשובות לפני שליחה.

## מה כבר קיים

- דף נחיתה ציבורי מוכן ל-GitHub Pages תחת `docs/`
- כתובות מדיניות פרטיות, תנאי שימוש ומחיקת מידע עבור Meta
- Webhook של WhatsApp Cloud API עם אימות challenge ובדיקת חתימת Meta
- סכמת PostgreSQL ללקוחות, מספרי WhatsApp, שיחות, הודעות, הצעות תשובה והתחייבויות
- ברירת מחדל `AGENT_MODE=approval`; אין שליחה אוטומטית

## הפעלה מקומית

1. התקן Node.js 20 ומעלה ו-PostgreSQL.
2. העתק את `.env.example` לקובץ `.env` ומלא את הסודות מקומית בלבד.
3. הרץ `npm install`.
4. הרץ את `db/migrations/001_initial.sql` במסד הנתונים.
5. הרץ `npm run dev`.

בדיקת בריאות: `GET /health`

Webhook של Meta:

- Callback URL: `https://YOUR_BACKEND_DOMAIN/webhooks/whatsapp`
- Verify token: אותו ערך שהוגדר מקומית ב-`WHATSAPP_VERIFY_TOKEN`

## אבטחה

- אין להכניס Access Tokens, סיסמאות, PIN או קודי SMS ל-GitHub.
- קובץ `.env` מוחרג מ-Git.
- בקשות Webhook נכנסות נבדקות מול `X-Hub-Signature-256` בעזרת `META_APP_SECRET`.
- תוכן הודעות לא נכתב ללוגים כברירת מחדל.

