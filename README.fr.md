# BotDeck

[English](README.md) · **Français**

Un tableau de bord personnel, libre et auto-hébergé. Vous le modifiez dans le navigateur, et les agents d'IA le modifient par MCP. Chaque installation a un seul propriétaire et fonctionne dans son propre compte Cloudflare, derrière Cloudflare Access.

**Venez avec l'assistant de votre choix.** Claude, ChatGPT et les dots d'OpenAI, Microsoft 365 Copilot et Muse ont chacun leurs instructions ci-dessous, et vous pouvez en connecter plusieurs. D'autres devraient convenir, s'ils savent utiliser un serveur MCP distant avec une connexion OAuth.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dashboard-dark.webp">
  <img src="docs/images/dashboard-light.webp" alt="Un tableau de bord, en anglais, avec des éléments suivis, des événements, des nombres, une image, des tâches, des habitudes, une courbe et des liens.">
</picture>

<table>
  <tr>
    <td width="50%" valign="top"><strong>Le calendrier, en français et en sombre</strong><br><a href="docs/images/french.webp"><img src="docs/images/french.webp" alt="Le mois de décembre 2026, avec à côté les événements et les tâches du jour choisi."></a></td>
    <td width="50%" valign="top"><strong>Les notes</strong><br><a href="docs/images/notes.webp"><img src="docs/images/notes.webp" alt="La liste des notes à côté d’une note ouverte, avec une image, une étiquette, une liste à cocher et un tableau."></a></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><strong>Les tâches</strong><br><a href="docs/images/tasks.webp"><img src="docs/images/tasks.webp" alt="Une liste de tâches, avec celle qui est choisie ouverte sur le côté."></a></td>
    <td width="50%" valign="top"><strong>Le suivi</strong><br><a href="docs/images/tracker.webp"><img src="docs/images/tracker.webp" alt="Des éléments suivis par groupe, avec l’un d’eux ouvert sur le côté et une demande prête à envoyer à un agent."></a></td>
  </tr>
  <tr>
    <td width="50%" valign="top"><strong>Le choix d’un widget</strong><br><a href="docs/images/gallery.webp"><img src="docs/images/gallery.webp" alt="Une galerie de widgets, avec une petite image de chacun."></a></td>
    <td width="50%" valign="top"><strong>Les habitudes</strong><br><a href="docs/images/habits.webp"><img src="docs/images/habits.webp" alt="Trois habitudes avec les sept derniers jours à cocher, et une année de l’une d’elles."></a></td>
  </tr>
</table>

Sur un téléphone :

<img src="docs/images/phone.webp" alt="Quatre écrans de téléphone : le tableau de bord, les tâches, le calendrier et les habitudes.">

Tout ce que montrent ces images est inventé. Le deck y est le plus souvent en anglais, mais toute la page existe en français.

Ce guide couvre l'essentiel : installer le deck, connecter un agent et le mettre à jour. Le [README en anglais](README.md) est plus complet, et c'est lui qui fait foi si les deux diffèrent.

## Ce qu'il fait

- **Tableaux de bord :** des widgets pour du texte, des listes, des nombres, des graphiques, des liens, des images, des pages intégrées et votre propre HTML, avec une disposition pour l'ordinateur, une autre pour le téléphone, et des thèmes personnalisés.
- **Notes :** un éditeur mis en forme qui enregistre au fil de la frappe, avec étiquettes, liens, historique, notes du jour, modèles, import et export en Markdown.
- **Calendrier :** vos événements à côté de ceux des calendriers que vous suivez, comme Google ou Outlook.
- **Tâches :** une liste et un tableau, avec échéances, répétitions, étapes et catégories à choisir dès l’ajout.
- **Données en direct :** des valeurs, des listes et des graphiques tirés d'autres services dotés d'une API, avec le choix de ce qui s'affiche et comment.
- **Habitudes :** le suivi du jour, les séries et un an d'historique.
- **Suivi :** ce que les agents suivent pour vous et ce qui a besoin de vous.
- **Recherche :** retrouve tout ce que contient le deck, et permet d'y ajouter des éléments au clavier.
- **Agents :** chaque modification est notée dans l'historique et peut être annulée.

Le projet sert tous les jours, mais n'a pas encore atteint la version 1 : attendez-vous à des changements d'une version à l'autre.

BotDeck s'appelait POBdeck jusqu'en décembre 2026. Le dépôt, ainsi que le Worker, la base de données et le bucket qu'il crée, s'appellent toujours `pobdeck`, pour que les decks existants continuent de fonctionner.

## Installation

Il vous faut un compte [Cloudflare](https://dash.cloudflare.com/sign-up) et un compte GitHub ou GitLab. Aucun nom de domaine n'est nécessaire. Les noms des menus de Cloudflare sont donnés en anglais.

### 1. Préparer Cloudflare

Activez deux services dans le tableau de bord Cloudflare. Chacun a une offre gratuite, mais Cloudflare demande un moyen de paiement :

- **R2**, qui conserve vos images : **Storage & databases > R2 > Overview**.
- **Zero Trust**, qui gère votre connexion : ouvrez **Zero Trust**, puis choisissez un nom d'équipe et l'offre gratuite. Le domaine de votre équipe est ce nom suivi de `.cloudflareaccess.com`.

### 2. Déployer

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/paulobrien/pobdeck)

**Si GitHub ou GitLab n'est pas encore relié à Cloudflare, il faut utiliser ce bouton deux fois.** La première fois, reliez votre compte. Si une liste de vos propres dépôts s'affiche ensuite, n'en choisissez aucun : revenez ici et utilisez à nouveau le bouton.

Dans le formulaire :

- **Désactivez les builds de prévisualisation** (_preview builds_).
- **Activez la protection par Cloudflare Access** pour **All traffic**, avec **Cloudflare account** comme règle. N'autorisez pas un domaine d'e-mail partagé comme `gmail.com`. Si le formulaire ne le propose pas, vous le ferez à l'étape 3.
- Laissez `npm run deploy` comme commande de déploiement.
- Si on vous demande si votre copie doit être publique ou privée, choisissez privée.

Ouvrez ensuite l'adresse du deck, qui se termine par `workers.dev`. Il n'affiche qu'un guide de configuration tant que l'étape suivante n'est pas terminée.

### 3. Le réserver à vous seul

1. Dans le tableau de bord Cloudflare, ouvrez **Workers & Pages**, votre Worker, puis son onglet **Access**. Vérifiez que la protection couvre **All traffic** avec la règle **Cloudflare account**. Sinon, choisissez **Protect this Worker behind Access** et faites ces choix. Si votre compte Cloudflare a d'autres membres, modifiez la règle dans Zero Trust pour n'autoriser que votre adresse e-mail.
2. Ouvrez **Zero Trust > Access controls > Applications** et modifiez la nouvelle application. Dans l'onglet **Advanced settings**, activez **Managed OAuth**. Sous **Allowed redirect URIs**, ajoutez les adresses des agents que vous utilisez :

   | Agent                 | Adresse de redirection                                                                             |
   | --------------------- | -------------------------------------------------------------------------------------------------- |
   | Claude                | `https://claude.ai/api/mcp/auth_callback`                                                          |
   | ChatGPT et dots       | `https://chatgpt.com/connector/oauth/*` et `https://chatgpt.com/connector_platform_oauth_redirect` |
   | Microsoft 365 Copilot | `https://teams.microsoft.com/api/platform/v1.0/oAuthRedirect`                                      |
   | Muse                  | `https://agent.meta.ai/api/hatch/oauth/callback` et `https://muse.ai/api/hatch/oauth/callback`     |
   | Claude Code           | Aucune. Activez plutôt **Allow localhost clients** dans le même onglet                             |

3. Revenez au Worker. Sous **Settings > Variables and Secrets**, ajoutez ces deux secrets, puis déployez la modification :

   | Secret               | Valeur                                                                                                                   |
   | -------------------- | ------------------------------------------------------------------------------------------------------------------------ |
   | `ACCESS_TEAM_DOMAIN` | Le domaine de votre équipe, comme `your-team.cloudflareaccess.com`. Il figure sur la page principale **Workers & Pages** |
   | `ACCESS_AUD`         | L'Audience (AUD) tag de la même application Access, dans son onglet **Additional settings** : 64 lettres et chiffres     |

4. Rouvrez le deck et connectez-vous. Si le guide de configuration s'affiche encore, il indique ce qui ne va pas.

Le deck suit la langue de votre navigateur. Vous pouvez en choisir une autre, ainsi que le nom du deck et le fuseau horaire, dans les **Réglages**.

### 4. Connecter votre agent

L'adresse à donner à l'agent est celle de votre deck suivie de `/mcp`. Vous pouvez la copier sous **Réglages > Agents**. La connexion se fait par OAuth : il n'y a pas de clé à copier.

- **Claude :** dans [Connectors](https://claude.ai/customize/connectors), ajoutez un connecteur personnalisé avec cette adresse, puis connectez-le.
- **ChatGPT et dots :** ajoutez le deck [sur le site de ChatGPT](https://chatgpt.com/plugins), et non dans l'application. Voyez [les étapes en anglais](README.md#chatgpt-and-openai-dots).
- **Microsoft 365 Copilot :** ajoutez l'adresse comme serveur MCP dans Copilot Chat. Un compte professionnel peut demander l'accord d'un administrateur.
- **Muse :** ajoutez un connecteur personnalisé avec cette adresse et choisissez OAuth.
- **Claude Code :** lancez `claude mcp add --transport http botdeck <adresse>`, puis `/mcp` dans une session pour vous connecter.

Si un agent n'arrive pas à se connecter, utilisez **Vérifier la connexion** sous **Réglages > Agents**.

### 5. Créer votre premier tableau de bord

Collez ceci dans une conversation avec votre agent :

```text
Tu es connecté à mon BotDeck, un tableau de bord personnel, par ses outils MCP. Aide-moi à créer mon premier tableau de bord.

1. Lis deck_overview pour voir ce qui existe déjà, et widget_types pour les types de widgets et les conseils de mise en page.
2. Pose-moi au plus cinq questions courtes, en une fois : ce que je veux voir chaque matin, ce que je dois suivre, les habitudes que je veux prendre, les dates à venir, et ce qu'il ne faut pas y mettre. Attends mes réponses.
3. Décris ton plan en quelques lignes et attends mon accord.
4. Ajoute d'abord les vraies données : tâches, événements, habitudes, notes et éléments suivis. N'invente pas d'exemples pour remplir l'espace.
5. Crée le tableau de bord avec des widgets qui montrent ces données, au plus huit environ, en commençant par ce qui a besoin de moi. Écris les titres en français.
6. Relis deck_overview pour vérifier la disposition, sur ordinateur et sur téléphone, puis dis-moi ce que tu as fait.

Ne modifie et ne supprime rien de ce qui est déjà sur le deck sans me demander.
```

Tout ce que fait un agent apparaît dans l'**Historique**, où vous pouvez l'annuler. Ne connectez que des agents en qui vous avez confiance.

## Sur un téléphone

Ouvrez le deck dans le navigateur du téléphone et connectez-vous. Ensuite :

- **iPhone ou iPad :** **Partager > Sur l'écran d'accueil**.
- **Android :** dans le menu de Chrome, choisissez **Ajouter à l'écran d'accueil** ou **Installer l'application**.

## Mises à jour

Un workflow de votre copie peut chercher une nouvelle version chaque lundi et ouvrir une pull request. Rien ne change tant que vous ne la fusionnez pas. Pour l'activer :

1. Dans votre dépôt GitHub, choisissez **Add file > Create new file** et nommez le fichier `.github/workflows/update.yml`. Collez-y tout [le fichier d'origine](https://raw.githubusercontent.com/paulobrien/pobdeck/main/.github/workflows/update.yml), puis enregistrez-le sur `main`.
2. Ouvrez **Settings > Actions > General**. Sous **Workflow permissions**, cochez **Allow GitHub Actions to create and approve pull requests**.
3. Dans l'onglet **Actions**, activez les workflows si GitHub le demande, puis lancez **Update** une fois pour l'essayer.

La version installée figure sous **Réglages > À propos**. La pull request indique si la version modifie la base de données : dans ce cas, téléchargez d'abord vos données, sous **Réglages > Vos données**.

## Ce qui reste en anglais

- Les noms donnés à un nouveau deck, comme la colonne « To do ». Vous pouvez les renommer.
- La date inscrite dans une note créée à partir d'un modèle.
- L'e-mail envoyé à votre agent, autour de votre message.
- Les outils et les messages destinés aux agents, qui vous répondent dans votre langue.
- Le reste de la documentation.

## Aider

Une traduction maladroite, un problème, une idée ? [Ouvrez une issue](https://github.com/paulobrien/pobdeck/issues), en français si vous préférez. Les issues sont publiques : n'y mettez ni l'adresse de votre deck, ni clé, ni donnée personnelle. Pour un problème de sécurité, [signalez-le en privé](CONTRIBUTING.md#security-problems).

Les textes français de la page sont dans [`src/app/languages/fr.ts`](src/app/languages/fr.ts), et [Contributing](CONTRIBUTING.md#translations) explique comment les corriger.

## Licence

[MIT](LICENSE)
