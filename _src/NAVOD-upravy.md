# Úprava textov priamo na webe

1. Otvorte ľubovoľnú stránku webu s `?upravit` na konci adresy, napr. `https://digistart.sk/?upravit`
   (alebo v správe termínov kliknite na **Upraviť texty na webe**).
2. Texty, ktoré sa dajú meniť, majú čiarkovaný rámik. Kliknite do textu a prepíšte ho.
   Enter úpravu ukončí, Esc ju vráti. Zmenené texty sa podfarbia žltou.
3. Kliknite **Zverejniť zmeny**. Prvýkrát na zariadení si editor vypýta prístupový kľúč GitHub
   (postup je priamo v okne). Kľúč zostane uložený len v tom prehliadači.
4. Zmena sa uloží do `_edits/`, GitHub Action ju prenesie do `_src` a web zostaví nanovo.
   Na stránke ju uvidíte asi o 2 až 3 minúty.
5. Režim úprav vypnete tlačidlom **Ukončiť úpravy**.

Ak sa úprava nepodarí preniesť (napr. text sa medzitým zmenil inde), zapíše sa do
`_edits/nepodarene/zoznam.txt` a v záložke Actions na GitHube sa zobrazí upozornenie.

Neupravovaný prvok: pridajte mu v `_src` atribút `data-noedit`.
