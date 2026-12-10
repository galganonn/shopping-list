/* הגדרת השרת המשותף (Firebase Realtime Database).
   כל עוד databaseURL ריק, האפליקציה עובדת מקומית בלבד.
   אחרי יצירת בסיס הנתונים מדביקים כאן את הכתובת שלו, למשל:
   'https://my-basket-default-rtdb.europe-west1.firebasedatabase.app' */
window.Basket = window.Basket || {};
Basket.CONFIG = {
  databaseURL: 'https://our-super-480d1-default-rtdb.europe-west1.firebasedatabase.app'
};
