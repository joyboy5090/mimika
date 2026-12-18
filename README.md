Ko‘z yumish tuzatildi: umumiy yuz to‘ri deformatsiyasi olib tashlandi. Faqat linza ichidagi ochiq qism shader orqali qisqaradi; burun, yonoq, peshona va to‘r chiziqlari joyidan siljimaydi. Chap/o‘ng linza mustaqil ishlaydi, qizil nur yopilganda yashiriladi.

# Mimika

Qizil ko‘z rejimi: oq linzalar qoramtir tusga o‘tadi, har birining markazida kichik qizil nur va yumshoq yaltirash yonadi. `eyeBlinkLeft` va `eyeBlinkRight` har bir linzaning ochiq qismini alohida qisqartiradi; to‘liq yopilganda oq linza va qizil nur yashiriladi. `_LENS_COORD` atributi qiya ko‘z o‘qlariga mos, shuning uchun effekt bosh burilishi bilan birga aylanadi. Kamerasiz ikkala ko‘zni yopishni sinash tugmasi bor. Qo‘shimcha ensa geometriyasi kiritilmagan.

Spider-Man AR filtri endi foydalanuvchi Meshy 6 Lite bilan yaratgan Crimson Web Guardian modelidan foydalanadi. Meshy yaratgan asl yuz shakli va tekstura saqlangan; qo‘shimcha ensa qoplamasi olib tashlangan. `spiderman-meshy.glb` ichida ko‘z linzalari alohida `_LENS_WEIGHT` vertex atributi bilan belgilangan. Qosh chimirish + ko‘z qisish oq linzalarni asta qizartiradi, yuz bo‘shashganda oq rangga qaytaradi. Oddiy pirpirashning o‘zi effektni yoqmaydi. Bu kayfiyat tahlili emas. Kamerasiz “Qizil ko‘zlarni sinash” tugmasi bor. Effekt GLB ichiga pishirilmagan, brauzerdagi shader orqali ishlaydi. Meshy CC BY 4.0 manbasi `dist/assets/3d/meshy-attribution.txt` ichida. Asl Meshy GLB faylidan qayta tayyorlash: `python scripts/prepare-meshy-mask.py` (kirish fayli workspace’dagi `meshy-models/spiderman-meshy.glb`).

## GitHub Pages

GitHub Pages uchun `.github/workflows/pages.yml` tayyor `dist` papkasini nashr qiladi. Repozitoriydagi Settings → Pages → Source qiymati **GitHub Actions** bo‘lishi kerak. `main` tarmog‘iga push yoki Actions bo‘limidagi qo‘lda ishga tushirish nashrni boshlaydi. Manzil: https://joyboy5090.github.io/mimika/. Alohida Node.js server kerak emas; kameraga HTTPS va brauzer ruxsati kerak. Private repozitoriyda Pages uchun GitHub hisobining mos tarifi talab qilinadi.

## 3D dubulg‘alar

AR filtr rejimida Spider-Man va Iron Man haqiqiy, yopiq GLB bosh modellaridan foydalanadi. Boshning oldi, chakkalar, quloqlar atrofi va ensa geometriyasi bor. Ko‘z va og‘iz linzalari shaffofmas. Kamera o‘chiq paytda 360° demo, qo‘lda aylantirish va GLB yuklab olish ishlaydi. Kamera yoqilganda MediaPipe 4×4 bosh aylanish matritsasi modelga qo‘llanadi; oyna holati ham hisobga olinadi. WebGL yoki model yuklash ishlamasa avvalgi 2D filtr qoladi. Bosh butunlay orqaga burilib yuz ko‘rinmasa kuzatuv yo‘qoladi va niqob yashiriladi; ensani mustaqil kuzatish qo‘shilmagan.

Bu dastlabki protsedurali modellar: old teksturalar foydalanuvchi bergan niqob rasmlaridan, yon/ensa geometriyasi va zirh detallari kod orqali yaratilgan. Kino darajasidagi haykal yoki tayyor tashqi 3D model ishlatilmagan. Qayta yaratish: Pillow o‘rnatilgan Python bilan `npm run models`. `npm run build` Three.js 0.187.0 va kerakli GLTFLoader modullarini mahalliy vendor papkaga tayyorlaydi; MIT litsenziyasi ham saqlanadi. GLB fayllar `dist/assets/3d` ichida. API kaliti kerak emas.

Tekshiruvlar: yopiq to‘r qirralari, geometriya hajmi, linzalar shaffofmasligi, ±80° bosh aylanishi, oyna akslantirishi va matritsa masshtabini ajratish Node testlarida tekshiriladi. Brauzerdagi namunaviy yuz sinovi 22 tekshiruvdan o‘tdi: old/yon/ensa sirtlari, ikkala oyna holati va haqiqiy ko‘z/og‘iz yopilishi. Jonli kamerada turli soch shakllari va keskin profil holatlari foydalanuvchi qurilmasida qo‘shimcha sozlash talab qilishi mumkin.

Jonli yuz effektlari: uchta tanlanadigan rejim, 11 avatar, 11 AR filtr va 5 emotsiya qahramoni. MediaPipe Face Landmarker yuz, bosh va mimikani kuzatadi; Canvas 2D original qahramonlarni chizadi. Emotsiya nomlari vizual obrazlar, ichki ruhiy holat tahlili emas.

## Ishga tushirish

Node.js bilan `npm ci`, `npm run build`, `npm start`. Brauzer: http://127.0.0.1:4173. `npm run check` va `npm test` tekshiruvlarni bajaradi. Hosting: `.openai/hosting.json` orqali `dist` statik fayllari.

Kamera HTTPS yoki localhost va ruxsat talab qiladi; audio olinmaydi. Sahifa yashirilganda kamera to‘xtaydi. Model birinchi marta yuklanadi, keyin brauzerda bajariladi. GPU ishlamasa CPU ishlatiladi. Tezlik qurilmaga bog‘liq. Kuzatuv 20 FPS gacha, chizish requestAnimationFrame bilan ishlaydi. Kamera kadrlari, yuz koordinatalari va mimika koeffitsiyentlari serverga yuborilmaydi, saqlanmaydi. PNG faqat foydalanuvchi tugmani bosganda qurilmaga yoziladi.

Kamera o‘chiq paytda demo animatsiyasi alohida belgilangan. Haqiqiy kuzatuv bo‘lmasa interfeys jonli kuzatuv sifatida ko‘rsatmaydi. Yuz topilmasa AR video qoladi, niqob yashiriladi; avatar tabiiy holatga qaytadi. Avtomatik emotsiya rejimi almashishda sakrashlarni yumshatadi, qo‘lda obraz tanlash avtomatik rejimni o‘chiradi.

## Model va litsenziya

SDK: @mediapipe/tasks-vision 1.3.0 (LICENSE va NOTICE `dist/vendor` ichida). Rasmiy model: https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task

Model SHA-256: `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`. `npm run build` checksum va mahalliy SDK nusxalarini tekshiradi. API kaliti talab qilinmaydi. Mahalliy SDK/WASM/model fayllari saytdan yuklanadi. Google Fonts ishlamasa tizim shrifti ishlatiladi.

Superqahramonlar: Spider-Man, Batman, Iron Man, Superman va Captain America. Har biri avatar hamda yuzga mos AR niqob sifatida tanlanadi. Niqoblar va kostyumlar Canvas bilan chiziladi; tashqi rasm yuklash talab qilinmaydi.

AR superqahramon niqoblari 468 ta haqiqiy yuz nuqtasi va 898 uchburchakdan iborat WebGL to‘riga joylashtiriladi. Ko‘zlar va og‘iz uchun ochiq joylar bor. Asos topologiyasi MediaPipe canonical_face_model.obj (Apache-2.0); manba: https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/modules/face_geometry/data/canonical_face_model.obj. WebGL bo‘lmasa yuz konturiga kesilgan Canvas varianti ishlaydi.

Komiks rasmlari foydalanuvchi bergan `dist/assets/comic-reference-v1.png` asl manbasidan olinadi. Fayl o‘zgartirilmaydi; portret va yuz teksturasi faqat Canvas chizish paytida manba to‘rtburchaklaridan olinadi. Asl rasmning PREVIEW belgilari manbada saqlangan. Tasvir yaratish xizmati rad javobi qaytargani uchun yangi generatsiya ishlatilmagan. Hulk va Iron Man Neon qo‘shildi. Portret bosh harakatiga, ko‘z qisish va og‘iz ochilishiga mos deformatsiyalanadi; AR tekstura mavjud yuz to‘riga qo‘yiladi.

Til tanlash: sarlavhadagi menyudan O‘zbekcha, Русский yoki English tanlanadi. Tanlov localStorage ichida saqlanadi. Til almashishi kamerani qayta ishga tushirmaydi va joriy rejim, obraz hamda sozlamalarni saqlaydi. Statik matnlar, jonli holatlar, xatolar, yordam oynasi va qahramon izohlari dist/i18n.mjs orqali tarjima qilinadi.

Yangi namunalar: dist/assets/jonli_avatar va dist/assets/AR-filtr papkalaridagi 5 juft PNG (Spider-Man, Iron Man, Hulk, Captain America, Batman). Asl rasmlar saqlanadi; brauzer dist/assets/runtime ichidagi shaffof WebP nusxalarini yuklaydi (jami taxminan 1 MB). Qayta tayyorlash: python scripts/prepare-character-art.py (Pillow kerak). Avatarlar PNG tasvir deformatsiyasi orqali bosh burilishi, mustaqil ko‘z qisish, tabassum va og‘iz ochilishiga moslashadi; bu 3D rig emas. AR niqoblar ko‘z/og‘iz/peshona/iyak bo‘yicha moslanib, 468 nuqtali yuz to‘riga joylanadi. Batman quloqlari alohida kuzatiladi. Standart obraz Spider-Man.

To‘liq bosh qoplamasi: dist/full-head-mask.mjs peshona nuqtasidan bosh tepasini hisoblaydi, chakka va soch hududini kengaytiradi. Yangi PNG niqoblar yagona tasvir sifatida chiziladi, Batman quloqlari uzilib qolmaydi. Spider-Man, Iron Man va Neon variantida ko‘z/og‘iz teshiklari yo‘q, qatlam to‘liq shaffofmas. Batman, Captain America va Hulk asl ochiq joylarini saqlaydi. Avatarlarga ta’sir qilmaydi. Mahalliy tasvir sinovida 44 tekshiruv: ikkala oyna holati, yopiq ko‘z/og‘iz va soch qoplamasi.

Niqob shakli tuzatildi: oldingi rangli bosh/peshona qatlamlari va tasvirni bo‘laklab cho‘zish olib tashlandi. Har bir PNG shaffof konturi va asl nisbati bilan bitta tasvir sifatida chiziladi. Hulkda bo‘yin-yelka va bo‘yoq tomchilari Canvas kesmasi orqali chiqariladi. Captain America qora ko‘z uyalarida faqat qoramtir piksel alpha-si ochiladi; haqiqiy ko‘z nuqtalariga mos teshiklar alohida shaffof qatlamda kesiladi. Spider-Man/Iron Man yopiq qoladi. 21 ta Node testi va mahalliy yuz-model sinovida 48 tekshiruv o‘tdi.
