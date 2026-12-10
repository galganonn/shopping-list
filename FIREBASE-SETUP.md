# הגדרת שרת משותף (Firebase) — פעם אחת

1. נכנסים ל־https://console.firebase.google.com עם חשבון Google ולוחצים **Create a project** (שם חופשי, למשל `basket-shoshim`). אפשר לסרב ל־Analytics.
2. בתפריט הצד: **Build ← Realtime Database ← Create Database**.
   - Location: `europe-west1` (בלגיה) או הקרוב ביותר.
   - מצב: **Start in locked mode**.
3. בלשונית **Rules** מדביקים את החוקים הבאים ולוחצים **Publish**:

```json
{
  "rules": {
    ".read": false,
    ".write": false,
    "households": {
      "$code": {
        ".read": "$code.length >= 16",
        ".write": "$code.length >= 16",
        "items": {
          "$id": {
            ".validate": "newData.hasChildren(['name','cat','state','qty']) && newData.child('name').isString() && newData.child('name').val().length < 120"
          }
        }
      }
    }
  }
}
```

   החוקים מונעים רשימה של כל הקודים בשרת: אפשר לגשת רק למי שמכיר את הקוד המלא (16 תווים ומעלה).
4. בלשונית **Data** מעתיקים את הכתובת שמופיעה למעלה, למשל
   `https://basket-shoshim-default-rtdb.europe-west1.firebasedatabase.app`
5. מדביקים אותה ב־`js/config.js` בשדה `databaseURL` (בלי `/` בסוף).
6. מפרסמים את האתר ב־HTTPS (למשל GitHub Pages), פותחים אותו, לוחצים על כפתור השיתוף בראש המסך ← **יצירת רשימה משותפת**, ושולחים את הקישור לבן/בת הזוג.
