# Zdrojové súbory webu

Stránky v koreňovom priečinku sa skladajú z týchto súborov. Upravujte obsah tu, nie priamo v HTML stránkach.

- `pages/` – obsah jednotlivých stránok (hore názov, popis a aktívna položka menu, pod `---` samotný obsah)
- `partials/` – spoločné časti (logá partnerov, galéria)
- `build.py` – spoločná hlavička, pätička a meta značky

Po úprave spustite v koreňovom priečinku webu:

    python _src/build.py .

Priečinok `_src` GitHub Pages nezverejňuje (začína podčiarkovníkom).
