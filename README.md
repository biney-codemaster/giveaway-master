<p align="center">
  <img src="assets/banner.png" alt="Giveaway Master">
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

Bot Discord pour organiser des concours sur ton serveur. Tout est en français, les commandes passent par les slash commands, et l'affichage utilise les Components V2 de discord.js (les panneaux avec boutons, sans embeds classiques).

## Ce que le bot sait faire

Tu peux lancer un concours en quelques secondes avec une durée au choix (`30m`, `2h`, `1j`, `1 semaine`, etc.). Les membres participent via des boutons directement sur le panneau : Participer, Me retirer, ou voir leurs entrées.

Côté gestion, tu as le reroll, la pause, la reprise, la modification d'un concours en cours, et la fin automatique quand le temps est écoulé. Tu peux aussi filtrer qui a le droit de participer (rôle requis, rôle interdit, âge du compte, ancienneté sur le serveur) et donner des entrées bonus à certains rôles.

Les gagnants peuvent être ping dans le salon ou recevoir un MP. Un salon de logs permet de suivre ce qui se passe. Les admins et les rôles gestionnaires ont accès aux commandes de modération.

## Les commandes

**Concours**
- `/concours creer` : lance un nouveau tirage
- `/concours terminer` : clôture avant la fin
- `/concours reroll` : retire de nouveaux gagnants
- `/concours annuler` : supprime un concours
- `/concours liste` : voir les concours du serveur
- `/concours modifier` : changer le lot, la durée ou le nombre de gagnants
- `/concours pause` et `/concours reprendre` : mettre en pause ou relancer
- `/concours participants` : liste des inscrits

**Configuration**
- `/config voir` : réglages actuels du serveur
- `/config logs` : choisir le salon des logs
- `/config role` : ajouter ou retirer un rôle gestionnaire
- `/config couleur` : couleur des panneaux (format hex)
- `/config ping` : activer ou désactiver le ping des gagnants
- `/config mp` : MP aux gagnants par défaut

**Divers**
- `/aide` : rappel des commandes principales

## Installation

```bash
git clone https://github.com/biney-codemaster/giveaway-master.git
cd giveaway-master
npm install
cp .env.example .env
```

Ouvre le fichier `.env` et remplis `DISCORD_TOKEN` et `CLIENT_ID`. Ensuite :

```bash
npm run deploy
npm start
```

Pour tester plus vite en dev, tu peux ajouter un `GUILD_ID` dans le `.env` : les commandes seront enregistrées sur un seul serveur au lieu d'être globales.

### Intents

Sur le [portail développeur Discord](https://discord.com/developers/applications), active **SERVER MEMBERS INTENT**. Le bot en a besoin pour vérifier depuis combien de temps un membre est sur le serveur.

### Permissions

Le bot doit pouvoir voir les salons, envoyer des messages, lire l'historique et utiliser les applications commands.

## Structure du projet

```
giveaway-master/
├── assets/           bannière et visuels
├── src/
│   ├── commands/     slash commands
│   ├── database/     stockage JSON local
│   ├── events/
│   ├── handlers/
│   └── utils/        panneaux V2 et logique des concours
├── data/             données du bot (ignoré par git)
└── package.json
```

## Licence

MIT. Tu peux utiliser, modifier et partager le code librement.
