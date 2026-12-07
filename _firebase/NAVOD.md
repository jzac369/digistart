# Rezervačný systém DigiStart – nastavenie Firebase

Kalendár na stránke `rezervacia.html` a správa termínov na `admin.html` ukladajú dáta do Firebase Firestore (bezplatný plán Spark stačí).

## 1. Projekt
1. https://console.firebase.google.com → Pridať projekt → názov napr. `digistart-rezervacie` (Google Analytics netreba).
2. Build → Firestore Database → Vytvoriť databázu → režim **production**, umiestnenie **europe-west3 (Frankfurt)**.
3. Build → Authentication → Začať → Sign-in method → **Email/Password** zapnúť.
4. Authentication → Users → Add user → e-mail správcu a silné heslo (toto je prihlásenie do `admin.html`).
5. Authentication → Settings → User actions → **vypnúť** „Enable create (sign-up)“, aby si nikto iný nemohol založiť účet.
6. Authentication → Settings → Authorized domains → pridať `digistart.sk`.

## 2. Pravidlá
Firestore Database → Rules → vložiť obsah súboru `firestore.rules`, `EMAIL_SPRAVCU` nahradiť e-mailom správcu → Publish.

## 3. Prepojenie webu
Project settings → Your apps → Web (</>) → zaregistrovať aplikáciu → skopírovať objekt `firebaseConfig`
a vložiť ho do `assets/js/booking-config.js` namiesto `null`. (Tieto údaje nie sú tajné, prístup chránia pravidlá.)

## 4. Používanie
- Termíny pridávate na https://digistart.sk/admin.html (prihlásenie e-mailom a heslom z bodu 1.4).
- Po každej rezervácii príde upozornenie e-mailom (Web3Forms) na info@digistart.sk.
- Rezerváciu zrušíte v správe tlačidlom Zrušiť, miesta sa uvoľnia.
