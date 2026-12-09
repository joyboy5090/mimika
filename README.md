# Piksel Studio

Brauzerda ishlaydigan pixel art muharriri. Rasm yuklash, drag-and-drop, kamera, piksel o‘lchami, olti xil palitra, kontrast, kontur va dithering teksturasi, asl rasm bilan taqqoslash va PNG eksporti mavjud.

## Ishga tushirish

Node.js bilan `npm start`, so‘ng http://localhost:4173 manzilini oching. Bog‘liqlik o‘rnatish talab qilinmaydi. `npm run check` JavaScript sintaksisini tekshiradi.

Kamera HTTPS yoki localhost va foydalanuvchi ruxsatini talab qiladi. Rasmlar serverga yuborilmaydi. Fayl limiti 20 MB, ishlov berish o‘lchami eng uzun tomoni bo‘yicha 2400 pikselgacha; katta rasmlar kichraytiriladi. GIF faylining bitta kadri ishlatiladi. PNG yuklashda joriy pixel art natijasi saqlanadi.

Namuna manzarasi Canvas orqali yaratiladi, tashqi rasm xizmatiga ehtiyoj yo‘q. Google Fonts ishlamasa tizim shrifti ishlatiladi.

Standart uslub: Neon shahar (32 rang, 8 px, 115% kontrast). Chegaralar kichik ishchi rasmda kuchaytiriladi, soyalar sovuq tusga o‘tkaziladi, ranglar belgilangan palitraga tushiriladi va tartibli dithering qo‘llanadi. Preview hamda PNG bir xil algoritmdan foydalanadi. Filtr yangi obyekt yoki kompozitsiya yaratmaydi. `npm test` algoritmning rang, alpha va deterministik natija shartlarini tekshiradi.
