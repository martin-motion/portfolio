# Martin Motion Portfolio

Portfolio statique en modules JavaScript, sans dépendance d’exécution ni compilation.

## Prévisualisation locale

```sh
npm run dev
npm run check
```

Le serveur Node écoute sur [127.0.0.1:4174](http://127.0.0.1:4174). L’accueil est à `/` et l’archive à `/portfolio`. Les liens directs `#about` et `#project/<id>` fonctionnent depuis les deux vues. Le lien historique `/#portfolio` mène également à l’archive.

## Contenus et galerie

- `src/projects.js` contient les projets, miniatures, catégories et sources vidéo de l’archive.
- `src/featured.js` fixe la sélection et son ordre sur l’accueil à partir des identifiants existants.
- `src/styles.css` définit les variables de composition, de typographie et de mouvement. `src/components/ProjectGallery.js` fait défiler lentement la sélection d’accueil en boucle, avec une pause pendant les interactions. `src/components/PortfolioGrid.js` présente l’archive en mosaïque filtrable.
- Le bandeau commun reprend le logo WebP animé, avec une image fixe si le visiteur préfère réduire les animations.

Les miniatures WebP et les courts aperçus MP4 de l’accueil sont servis depuis `assets/`. Les aperçus se jouent sans son sur les cartes visibles. Les lecteurs utilisent les URL de `src/projects.js`, qui pointent vers le Worker Cloudflare R2 ou vers les copies web de `assets/videos/`.
