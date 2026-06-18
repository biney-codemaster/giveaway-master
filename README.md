<p align="center">
  <img src="assets/banner.png" alt="Giveaway Master" width="680">
</p>

<p align="center">
  <a href="https://discord.gg/vymF8TAaYz">
    <img src="https://img.shields.io/badge/Discord-Support-5865F2?style=flat-square&logo=discord&logoColor=white" alt="Serveur support Discord">
  </a>
  <a href="https://discord.gg/vymF8TAaYz">
    <img src="https://img.shields.io/badge/Rejoindre-le_serveur-7289DA?style=flat-square&logo=discord&logoColor=white" alt="Rejoindre le serveur">
  </a>
</p>

# Giveaway Master

Un bot concours pour Discord, en français. J'ai fait ça avec discord.js et les Components V2, donc les messages passent par des panneaux + boutons plutôt que des embeds à l'ancienne.

Tu poses un tirage, les gens cliquent pour participer, ça se finit tout seul à l'heure prévue. Rien de fou mais ça couvre ce qu'il faut sur un serveur moyen.

## install rapide

```bash
git clone https://github.com/biney-codemaster/giveaway-master.git
cd giveaway-master
npm install
cp .env.example .env
```

Dans `.env` tu mets ton `DISCORD_TOKEN` et ton `CLIENT_ID`, puis :

```bash
npm run deploy
npm start
```

Si tu veux pas attendre 1h que les slash commands se propagent, mets un `GUILD_ID` pour les enregistrer sur un seul serveur.

Côté portail dev, faut activer **SERVER MEMBERS INTENT** (pour l'ancienneté des membres). Le bot a besoin de voir les salons, envoyer des messages et utiliser les slash commands, logique.

## commandes

La plupart tourne autour de `/concours` :

`/concours creer` pour lancer, `/concours terminer` pour couper avant la fin, `/concours reroll` si t'as besoin de retirer, `/concours annuler` pour virer un concours, `/concours liste` pour voir ce qui tourne, `/concours modifier` si t'as oublié un truc, `/concours pause` / `/concours reprendre` quand y'a un souci, et `/concours participants` pour checker qui est inscrit.

Pour la config serveur c'est `/config` : `voir`, `logs`, `role` (gestionnaires), `couleur`, `ping`, `mp`. `/aide` si t'as un trou de mémoire.

## quelques détails

Durée au format libre : `30m`, `2h`, `1j`, `1 semaine`... Les gens s'inscrivent avec les boutons sur le panneau (participer, se retirer, voir ses entrées).

Tu peux bloquer ou obliger certains rôles, filtrer par âge de compte ou temps passé sur le serveur, donner des entrées en plus à certains rôles. Multi-gagnants, ping à la fin, MP optionnel, salon de logs si tu veux garder une trace.

Les admins + Manage Server + les rôles que tu passes en gestionnaire via `/config role` peuvent tout gérer.

## fichiers

Le code est dans `src/`, les données du bot finissent dans `data/` (pas versionné). `assets/` c'est juste la bannière.

MIT, fais-en ce que tu veux.
