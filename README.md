# La révolution du 3 points

**Voir le site : https://trois-points.pages.dev**

30 saisons et 5,9 millions de tirs NBA (1996-97 → 2025-26) sur un demi-terrain en 3D. Une histoire guidée, une idée par écran : les tirs à 3 points passent de 16 % des tirs en 1997-98 à 41,5 % en 2025-26, la mi-distance tombe de 37 % à 10 %, et près du panier presque rien ne change. La raison tient en deux chiffres : en 2025-26, 100 tirs à mi-distance rapportent 83 points, 100 tirs à 3 points en rapportent 108.

Chaque colonne est un endroit du parquet : plus on y tire, plus elle monte. Gris : près du panier. Noir ou blanc : mi-distance. Orange : 3 points.

*30 seasons and 5.9 million NBA shots on a 3D half court. Each column is a spot on the floor: the more shots, the taller it gets. Orange marks three-pointers.*

![Le terrain en 2025-26](web/og.png)

## Lancer le projet

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

Puis ouvrir http://127.0.0.1:8000. Pour refaire les données (avec [uv](https://docs.astral.sh/uv/)) :

```bash
uv run pipeline/build.py   # télécharge les tirs et écrit web/data/*.json
uv run pipeline/check.py   # vérifie les totaux et les compare aux chiffres connus de la ligue
```

## Comment c'est fait

- `pipeline/` : Python et pandas. Les tirs sont regroupés dans 368 cases hexagonales.
- `web/` : page statique, sans build ni bibliothèque. Le terrain est écrit à la main en WebGL2 (`web/js/court/`), avec une version 2D de secours.
- `docs/CONTRACT.md` : format des données et découpage du code.

## Ce qu'il faut savoir sur les données

- Avant 2010, la NBA notait presque tous les tirs au panier en un seul point. Les cases à moins de 1,2 m du panier se partagent donc leurs tirs à égalité.
- En 1996-97, la ligne à 3 points était plus proche (6,71 m partout). Cette saison ne se compare pas directement aux suivantes.
- Saison régulière seulement. Pour les joueurs arrivés avant 1996, les premières saisons manquent.

## Crédits

Données : [shufinskiy/nba_data](https://github.com/shufinskiy/nba_data) (Apache-2.0), issues de NBA.com. Projet étudiant indépendant, sans lien avec la NBA. Construit avec des agents IA (Claude et Gemini) dirigés par Lincy.
