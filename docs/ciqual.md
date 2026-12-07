# Table des aliments (Ciqual)

`public/ciqual.json` est généré depuis la table de composition nutritionnelle Ciqual.

- **Source :** Ciqual French food composition table 2025, équipe Ciqual / ANSES, publiée le 19/11/2025.
- **DOI :** https://doi.org/10.5281/zenodo.17550133
- **Licence :** CC BY 4.0 — l'attribution « Table Ciqual 2025, ANSES » doit rester visible dans l'app (écran Réglages).

## Format

Tableau JSON, une ligne par aliment, valeurs pour 100 g :
`[code, nom, sous-groupe, kcal, protéines, glucides, lipides]`

- Énergie : constituant 328 (Règlement UE N° 1169/2011, kcal).
- Protéines : 25000 (N x facteur de Jones). Glucides : 31000. Lipides : 40000.
- `-`, `traces` et `< x` valent 0. Les aliments sans énergie sont écartés.

## Régénérer

1. Télécharger depuis Zenodo `alim_*.xml`, `alim_grp_*.xml` et `compo_*.xml` dans un dossier.
2. `npm run ciqual -- <dossier>`
