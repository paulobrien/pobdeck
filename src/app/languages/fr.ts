import type { PluralForms } from '../../shared/language.js'

/**
 * French, by the English words. Uses “vous”, and infinitives on buttons. Keep each {name} as it is.
 * Words that go with a count have a form for one, which French uses for 0 as well, and one for others.
 * A space before : ; ? ! or inside « » must not break, so type it as a non-breaking space.
 */
export default {
  // On every page
  Search: 'Rechercher',
  'Search (Ctrl+K or ⌘K)': 'Rechercher (Ctrl+K ou ⌘K)',
  History: 'Historique',
  Settings: 'Réglages',
  Theme: 'Thème',
  'Edit dashboard': 'Modifier le tableau de bord',
  'Finish editing dashboard': 'Terminer la modification du tableau de bord',
  'Add widget': 'Ajouter un widget',
  Done: 'Terminé',
  Pages: 'Pages',
  Notes: 'Notes',
  Tasks: 'Tâches',
  Habits: 'Habitudes',
  Tracker: 'Suivi',
  Calendar: 'Calendrier',
  Pictures: 'Images',
  'Sign in': 'Se connecter',
  'This dashboard is empty': 'Ce tableau de bord est vide',
  'Add a widget here, or ask an agent to build one. The address to give an agent is under Settings.':
    'Ajoutez un widget ici ou demandez à un agent d’en créer un. L’adresse à donner à un agent se trouve dans les Réglages.',

  // Shared by several pages
  Close: 'Fermer',
  Save: 'Enregistrer',
  'Saving…': 'Enregistrement…',
  Add: 'Ajouter',
  Delete: 'Supprimer',
  Remove: 'Retirer',
  Rename: 'Renommer',
  'This could not be opened': 'Ouverture impossible',
  '{agent}, for {name}': '{agent}, pour {name}',
  'An agent': 'Un agent',
  Today: 'Aujourd’hui',
  Tomorrow: 'Demain',
  Yesterday: 'Hier',
  'All day': 'Toute la journée',
  '{start} to {end}': 'De {start} à {end}',
  Mon: 'Lun',
  Tue: 'Mar',
  Wed: 'Mer',
  Thu: 'Jeu',
  Fri: 'Ven',
  Sat: 'Sam',
  Sun: 'Dim',
  Grey: 'Gris',
  Blue: 'Bleu',
  Green: 'Vert',
  Amber: 'Ambre',
  Red: 'Rouge',
  Teal: 'Bleu canard',
  Violet: 'Violet',
  Pink: 'Rose',
  Formatting: 'Mise en forme',
  Bold: 'Gras',
  Italic: 'Italique',
  Heading: 'Titre',
  List: 'Liste',
  'Tick list': 'Liste à cocher',
  Link: 'Lien',
  'Edit text': 'Modifier le texte',
  Preview: 'Aperçu',
  Repeat: 'Répétition',
  Never: 'Jamais',
  Daily: 'Quotidienne',
  Weekly: 'Hebdomadaire',
  Monthly: 'Mensuelle',
  Yearly: 'Annuelle',
  'Every how many days': 'Intervalle en jours',
  'Every how many weeks': 'Intervalle en semaines',
  'Every how many months': 'Intervalle en mois',
  'Every how many years': 'Intervalle en années',
  'On these days': 'Ces jours-là',
  'Choose none to use the weekday of its date.':
    'Si vous n’en choisissez aucun, la répétition suit le jour de la date prévue.',

  // Problems
  'Your sign-in has run out. Sign in again to carry on.':
    'Votre session a expiré. Reconnectez-vous pour continuer.',
  'The deck could not be reached. Check your connection.':
    'Impossible de joindre le deck. Vérifiez votre connexion.',
  'The deck did not respond. Try again.': 'Le deck n’a pas répondu. Réessayez.',
  'This has changed since you read it, so nothing was saved. Read the latest version, then try again.':
    'Cet élément a changé depuis que vous l’avez ouvert : rien n’a été enregistré. Consultez la dernière version, puis réessayez.',
  'This has changed since you read it, so nothing was saved. It is now at version {version}. Read the latest version, then try again.':
    'Cet élément a changé depuis que vous l’avez ouvert : rien n’a été enregistré. Il en est maintenant à la version {version}. Consultez la dernière version, puis réessayez.',
  'A deck holds up to {max} open tasks.': 'Un deck contient au maximum {max} tâches en cours.',

  // Settings
  'Name of the deck': 'Nom du deck',
  Appearance: 'Apparence',
  'Appearance: {choice}': 'Apparence : {choice}',
  Auto: 'Auto',
  Light: 'Clair',
  Dark: 'Sombre',
  Language: 'Langue',
  'Same as the browser': 'Celle du navigateur',
  'Only Settings and Tasks are in this language so far. The rest is in English.':
    'Pour l’instant, seuls les Réglages et les Tâches sont dans cette langue. Le reste est en anglais.',
  'Time zone': 'Fuseau horaire',
  'A new day starts at': 'La journée commence à',
  Midnight: 'Minuit',
  'Until then, anything you finish counts for the day before.':
    'Avant cette heure, ce que vous terminez compte pour la veille.',
  'POBdeck version {version}.': 'POBdeck version {version}.',
  'See all releases': 'Voir toutes les versions',

  // Settings: connect an agent
  'Connect an agent': 'Connecter un agent',
  'Add this address to your agent as an MCP server that uses OAuth. For one that should only read, add {ending} to the end.':
    'Ajoutez cette adresse à votre agent comme serveur MCP utilisant OAuth. Pour un agent qui doit seulement lire, ajoutez {ending} à la fin.',
  'Copy address': 'Copier l’adresse',
  Copied: 'Copié',
  'Check the connection': 'Vérifier la connexion',
  'Checking…': 'Vérification…',
  'An ordinary MCP client': 'Un client MCP ordinaire',
  'A Python agent': 'Un agent Python',
  'Can reach the sign-in': 'Accède à la connexion',
  'Cannot sign in': 'Ne peut pas se connecter',
  'Not stopped by Access': 'Non arrêté par Access',
  Blocked: 'Bloqué',
  'Could not be checked': 'Vérification impossible',
  'Access protects the deck, but agents cannot sign in. In Zero Trust, edit the deck’s Access application and turn on Managed OAuth under Advanced settings.':
    'Access protège le deck, mais les agents ne peuvent pas se connecter. Dans Zero Trust, modifiez l’application Access du deck et activez Managed OAuth sous Advanced settings.',
  'A request without a sign-in reached the deck, which refused it. Access should stop those first, so check that its application covers this address.':
    'Une requête sans connexion a atteint le deck, qui l’a refusée. Access devrait l’arrêter avant : vérifiez que son application couvre cette adresse.',
  'Cloudflare is blocking some agents before they reach the sign-in. In the Cloudflare dashboard, open your domain, then Security, then Settings. Filter by Bot traffic, and allow agents under AI Crawler and Agent access policies. Bot Fight Mode and your own security rules can also block them.':
    'Cloudflare bloque certains agents avant la connexion. Dans le tableau de bord Cloudflare, ouvrez votre domaine, puis Security, puis Settings. Filtrez par Bot traffic et autorisez les agents sous AI Crawler and Agent access policies. Bot Fight Mode et vos propres règles de sécurité peuvent aussi les bloquer.',
  'The deck could not ask for its own address, so this says nothing about whether agents can. Try again in a few minutes, or connect one.':
    'Le deck n’a pas pu interroger sa propre adresse. Cela ne dit pas si les agents le peuvent. Réessayez dans quelques minutes ou connectez un agent.',
  'If an agent still cannot connect, add its redirect address to the Access application. The README lists the ones for Claude, ChatGPT, Copilot and Muse.':
    'Si un agent ne peut toujours pas se connecter, ajoutez son adresse de redirection à l’application Access. Le README donne celles de Claude, ChatGPT, Copilot et Muse.',

  // Settings: email your agent
  'Email your agent': 'Écrire à votre agent',
  'If your agent has its own email address, the deck can send it the requests on tracked items. They must come from an address the agent accepts as yours, on a domain you have set up for sending in Cloudflare.':
    'Si votre agent a sa propre adresse e-mail, le deck peut lui envoyer vos demandes sur les éléments suivis. Elles doivent venir d’une adresse que l’agent reconnaît comme la vôtre, sur un domaine configuré pour l’envoi dans Cloudflare.',
  'How to set it up': 'Comment faire',
  'This deployment cannot send email yet. Deploy the newest version first.':
    'Ce déploiement ne peut pas encore envoyer d’e-mails. Déployez d’abord la dernière version.',
  'Agent’s name': 'Nom de l’agent',
  'Agent’s email address': 'Adresse e-mail de l’agent',
  'Send from': 'Adresse d’envoi',
  'Save addresses': 'Enregistrer les adresses',
  'Send a test': 'Envoyer un test',
  'Sending…': 'Envoi…',
  'Sent. Ask your agent if it arrived.': 'Envoyé. Demandez à votre agent s’il l’a reçu.',
  'This is a test from my deck. There is nothing to do. Please tell me that it arrived.':
    'Ceci est un test envoyé depuis mon deck. Il n’y a rien à faire. Dites-moi simplement que vous l’avez reçu.',
  'Give both addresses, or neither to turn this off.':
    'Indiquez les deux adresses, ou aucune pour désactiver l’envoi.',
  'This deployment cannot send email. Deploy it again.':
    'Ce déploiement ne peut pas envoyer d’e-mails. Déployez-le à nouveau.',
  'Cloudflare is not set up to send from this address’s domain. Turn on Email Sending for the domain first. The README says how.':
    'Cloudflare n’est pas configuré pour envoyer depuis le domaine de cette adresse. Activez d’abord Email Sending pour ce domaine. Le README explique comment.',
  'Cloudflare’s free plan only sends to addresses you have verified. In the Cloudflare dashboard, add your agent’s address under Email Routing, then Destination addresses. Then ask your agent for the link in the email it gets, and open it.':
    'L’offre gratuite de Cloudflare n’envoie qu’aux adresses que vous avez vérifiées. Dans le tableau de bord Cloudflare, ajoutez l’adresse de votre agent sous Email Routing, puis Destination addresses. Demandez ensuite à votre agent le lien contenu dans l’e-mail qu’il reçoit, et ouvrez-le.',
  'Cloudflare is still setting up this domain for email. Try again in a few minutes.':
    'Cloudflare configure encore ce domaine pour les e-mails. Réessayez dans quelques minutes.',
  'Cloudflare has stopped sending to your agent’s address, because an earlier email could not be delivered. Check the address, then look under Email Sending in the Cloudflare dashboard.':
    'Cloudflare n’envoie plus à l’adresse de votre agent, car un e-mail précédent n’a pas pu être remis. Vérifiez l’adresse, puis consultez Email Sending dans le tableau de bord Cloudflare.',
  'Cloudflare’s limit for today has been reached. Try again tomorrow.':
    'La limite de Cloudflare pour aujourd’hui est atteinte. Réessayez demain.',
  'Too many emails were sent at once. Try again in a minute.':
    'Trop d’e-mails ont été envoyés à la fois. Réessayez dans une minute.',

  // Settings: your data
  'Your data': 'Vos données',
  'Download everything on the deck, with its pictures, as a ZIP. Keep it somewhere private.':
    'Téléchargez tout le contenu du deck, images comprises, dans un fichier ZIP. Gardez-le en lieu sûr.',
  'Download my data': 'Télécharger mes données',
  'Collecting…': 'Préparation…',
  'Read {count} of {name}…': 'Lecture de {name} : {count}…',
  'Copying file {number} of {total}…': 'Copie du fichier {number} sur {total}…',
  'A picture could not be read, so nothing was saved. Try again.':
    'Une image n’a pas pu être lue : rien n’a été enregistré. Réessayez.',
  'Saved to your downloads.': 'Enregistré dans vos téléchargements.',
  [`This is everything saved on your deck when you downloaded it.

data.json   Every record, by kind, with those in the trash marked by deletedAt.
notes       Your notes as Markdown, in folders, for other apps.
files       Your pictures. Each is named with its id in data.json.

It leaves out the history of changes, and the private addresses of calendars you follow.
`]: `Voici tout ce que contenait votre deck au moment du téléchargement.

data.json   Tous les éléments, par type. Ceux de la corbeille ont une date deletedAt.
notes       Vos notes en Markdown, dans des dossiers, pour d’autres applications.
files       Vos images. Chacune porte le nom de son identifiant dans data.json.

L’historique des modifications et les adresses privées des calendriers suivis n’y sont pas.
`,

  // Tasks
  Task: 'Tâche',
  'New task': 'Nouvelle tâche',
  'Edit task': 'Modifier la tâche',
  'Task views': 'Vues des tâches',
  Board: 'Tableau',
  Category: 'Catégorie',
  'None|category': 'Aucune',
  'All categories': 'Toutes les catégories',
  'Columns and categories': 'Colonnes et catégories',
  'Nothing to do.': 'Rien à faire.',
  'Recently done': 'Terminées récemment',
  Overdue: 'En retard',
  'Overdue: {date}': 'En retard : {date}',
  'Coming up': 'À venir',
  'No date': 'Sans date',
  'Move {title} with the arrow keys': 'Déplacer {title} avec les touches fléchées',
  'Add to {column}': 'Ajouter à {column}',
  'Done: {title}': 'Terminé : {title}',
  '{done} of {count} steps': {
    one: '{done} étape sur {count}',
    other: '{done} sur {count} étapes',
  },
  Title: 'Titre',
  Due: 'Échéance',
  Priority: 'Priorité',
  'None|priority': 'Aucune',
  Low: 'Basse',
  Medium: 'Moyenne',
  High: 'Haute',
  'Low priority': 'Priorité basse',
  'Medium priority': 'Priorité moyenne',
  'High priority': 'Priorité haute',
  Column: 'Colonne',
  Steps: 'Étapes',
  'New step': 'Nouvelle étape',
  'Step {number}': 'Étape {number}',
  'Remove step {number}': 'Retirer l’étape {number}',
  'Every day': 'Tous les jours',
  'Every {count} days': { other: 'Tous les {count} jours' },
  'Every week': 'Toutes les semaines',
  'Every {count} weeks': { other: 'Toutes les {count} semaines' },
  'Every month': 'Tous les mois',
  'Every {count} months': { other: 'Tous les {count} mois' },
  'Every year': 'Tous les ans',
  'Every {count} years': { other: 'Tous les {count} ans' },
  Columns: 'Colonnes',
  Categories: 'Catégories',
  'New column': 'Nouvelle colonne',
  'New category': 'Nouvelle catégorie',
  'Name of the {name} column': 'Nom de la colonne {name}',
  'Delete the {name} column': 'Supprimer la colonne {name}',
  'Name of the {name} category': 'Nom de la catégorie {name}',
  'Delete the {name} category': 'Supprimer la catégorie {name}',
  'Move {name} earlier': 'Avancer {name}',
  'Move {name} later': 'Reculer {name}',
  'Colour of {name}': 'Couleur de {name}',
  'Tasks in “{column}” count as done. If you delete a column, its tasks move to the first one.':
    'Les tâches dans « {column} » comptent comme terminées. Si vous supprimez une colonne, ses tâches passent dans la première.',
  'This category is no longer on the deck.': 'Cette catégorie n’est plus sur le deck.',
  'This column is no longer on the board.': 'Cette colonne n’est plus sur le tableau.',
  'Add for today': 'Ajouter pour aujourd’hui',
  'Nothing due today.': 'Rien de prévu aujourd’hui.',
  'Nothing due today or tomorrow.': 'Rien de prévu aujourd’hui ni demain.',
  'Nothing due in the next {count} days.': {
    other: 'Rien de prévu dans les {count} prochains jours.',
  },
  'Nothing in {column}.': 'Rien dans {column}.',
  'Showing {shown} of {total} tasks.': '{shown} tâches affichées sur {total}.',
  'Tasks open': { one: 'Tâche en cours', other: 'Tâches en cours' },
  'Tasks overdue': { one: 'Tâche en retard', other: 'Tâches en retard' },
  'Tasks due today': { one: 'Tâche pour aujourd’hui', other: 'Tâches pour aujourd’hui' },
  'Tasks done today': { one: 'Tâche terminée aujourd’hui', other: 'Tâches terminées aujourd’hui' },
} satisfies Record<string, string | PluralForms>
