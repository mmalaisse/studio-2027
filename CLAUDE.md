# Règles du dépôt

- Dépôt public : aucune donnée personnelle, aucune clé, aucun exemple présenté comme de vraies données.
- Pas de framework, pas de build, pas de dépendance externe (sauf Google Fonts).
- Origine partagée : stockage sous `vie:marque:*` seulement (plus `vie:_suppr`, `vie:_maj`, `vie:reglages.geminiKey`). Cache `studio-2027-*` seulement.
- Écriture : relire la collection puis changer un seul document (`js/stock.js`).
- Tout contenu venant de l'IA ou d'un import est non sûr : passer par `h\`\``, liens https seulement.

## Tester

Servir ce dossier (`python -m http.server 8127`), puis vérifier à 1280 px et 390 px : aucune erreur console, saisie puis fermeture immédiate, deux onglets ouverts. Les appels Gemini et Ollama se simulent avec l'interception réseau de Playwright : aucun vrai appel dans les tests.
