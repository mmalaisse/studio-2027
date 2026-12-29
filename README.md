# Studio 2027

Atelier pour lancer une marque personnelle : trouver son thème, décortiquer des vidéos, noter des idées, écrire, monter, publier.

Site statique (HTML, CSS, JS), sans build. En local : `python -m http.server` dans ce dossier.

- Les données restent dans le navigateur (`localStorage`, clés `vie:marque:*`). Export et import dans Réglages.
- IA en ligne : clé Gemini gratuite à mettre dans Réglages. Les vidéos analysées par l'IA partent chez Google.
- IA locale : Ollama, avec `OLLAMA_ORIGINS` limité à l'adresse du site.
- La sauvegarde vient de `/vie-hub/commun/sauvegarde.js` (même adresse) : anciennes versions gardées 60 jours, copie dans un dépôt privé si un jeton est branché.
- Meme Studio (`js/meme.js`, `js/pages/boutique.js`) : designs, 21 jours de contenu, tunnel, marge. Coûts et ventes restent sur l'appareil.
- Progresser : exercices, et bilan privé des rushs reçu par `vers-ma-vie/` (collection `regard`), jamais dans ce dépôt.
- Filmer : cinq plans selon ce que tu fais aujourd'hui (lu dans Ma vie, sur l'appareil, jamais écrit).
- Monter : tri des plans, coupes sur le rythme, voix sans les blancs, sous-titres, aperçu, export 1080x1920 et partage (`js/clips.js`). Les vidéos ne quittent pas l'appareil ; après fermeture il faut les rechoisir.
