# Weavero -- French (fr-FR).
# Machine-assisted translation; corrections by native speakers welcome.
# Source: locale/en-US/weavero.ftl. Terms Weavero shares with Zotero follow
# Zotero's own fr-FR translation.

weavero-backlinks-header =
    .label = { $count ->
        [one] { $count } rétrolien
        [many] { $count } rétroliens
       *[other] { $count } rétroliens
    }
weavero-backlinks-sidenav =
    .tooltiptext = Rétroliens (Weavero)
weavero-links-header =
    .label = { $count ->
        [one] { $count } lien de document
        [many] { $count } liens de document
       *[other] { $count } liens de document
    }
weavero-links-sidenav =
    .tooltiptext = Liens de document (Weavero)
weavero-pref-links-mode-title = Mode d’affichage
weavero-pref-links-mode-desc = <strong>Dans le texte</strong> : mis en forme ; sinon, texte brut. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-links-mode-inline =
    .label = Dans le texte
weavero-pref-links-mode-icon =
    .label = Icône et fenêtre contextuelle
weavero-pref-links-show = Afficher :
weavero-pref-links-show-urls =
    .label = URL
weavero-pref-links-show-zotero =
    .label = Liens Zotero
weavero-pref-links-show-app =
    .label = Liens d’application
weavero-pref-links-show-markdown =
    .label = Markdown dans les commentaires
weavero-pref-links-markdown-desc = Markdown : <strong>**gras**</strong>, <em>*italique*</em>, ~~barré~~, <span data-l10n-name="mono">`code`</span>, <span data-l10n-name="mono2">[label](url)</span>.
# The shared link settings (DEC-47): comments AND notes; greyed only when both are off.
weavero-pref-links-shared-title = Liens dans les commentaires et les notes
weavero-pref-links-shared-desc = Pour commentaires et notes ; grisé si les deux sont désactivés.
weavero-pref-links-schemes-title = Schémas de liens d’application
weavero-pref-links-schemes-desc = Schémas reconnus ; actifs avec <strong>Liens d’application</strong> ci-dessus.
weavero-pref-links-schemes-no-confirm =
    .label = Ouvrir sans boîte de dialogue de confirmation
weavero-pref-links-schemes-no-confirm-desc = Lien d’une bibliothèque de groupe : confirmation la première fois.
weavero-pref-links-scheme-magnet =
    .label = magnet:
    .tooltiptext = Liens magnet de torrents
weavero-pref-links-scheme-mailto =
    .label = mailto:
    .tooltiptext = Adresses électroniques
weavero-pref-links-scheme-skype =
    .label = skype:
    .tooltiptext = Appels / discussions Skype
weavero-pref-links-scheme-sms =
    .label = sms:
    .tooltiptext = Messages SMS
weavero-pref-links-scheme-spotify =
    .label = spotify:
    .tooltiptext = Titres / listes de lecture Spotify
weavero-pref-links-scheme-tel =
    .label = tel:
    .tooltiptext = Numéros de téléphone
weavero-pref-links-scheme-discord =
    .label = discord://
    .tooltiptext = Serveurs Discord
weavero-pref-links-scheme-evernote =
    .label = evernote://
    .tooltiptext = Notes Evernote
weavero-pref-links-scheme-figma =
    .label = figma://
    .tooltiptext = Fichiers Figma
weavero-pref-links-scheme-file =
    .label = file://
    .tooltiptext = Fichiers locaux (confirmation avant l’ouverture)
weavero-pref-links-remote-file =
    .label = Autoriser les liens vers des fichiers situés sur d’autres ordinateurs (partages réseau)
weavero-pref-links-remote-file-desc = Chaque lien demande une fois ; décocher oublie vos accords.
weavero-pref-links-scheme-ftp =
    .label = ftp://
    .tooltiptext = Serveurs FTP
weavero-pref-links-scheme-msteams =
    .label = msteams://
    .tooltiptext = Microsoft Teams
weavero-pref-links-scheme-notion =
    .label = notion://
    .tooltiptext = Pages Notion
weavero-pref-links-scheme-obsidian =
    .label = obsidian://
    .tooltiptext = Notes Obsidian
weavero-pref-links-scheme-slack =
    .label = slack://
    .tooltiptext = Canaux Slack
weavero-pref-links-scheme-vscode =
    .label = vscode://
    .tooltiptext = Espaces de travail / fichiers VS Code
weavero-pref-links-scheme-zoom =
    .label = zoommtg://
    .tooltiptext = Réunions Zoom
weavero-pref-links-view-icons =
    .label = Icônes sur les annotations dans la vue du document
weavero-pref-links-view-icons-desc = Badges sur les annotations avec lien ou connexes. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-links-apply-title = Appliquer à
weavero-pref-links-apply-library = Bibliothèque :
weavero-pref-links-apply-items-list =
    .label = Liste des documents
weavero-pref-links-apply-annotations-panel =
    .label = Panneau des annotations
weavero-pref-links-apply-reader = Lecteur :
weavero-pref-links-apply-reader-sidebar =
    .label = Barre latérale
weavero-pref-links-apply-document-view =
    .label = Vue du document
weavero-pref-links-apply-notes = Notes :
weavero-pref-links-apply-note-editor =
    .label = Éditeur
    .tooltiptext = Liens et Markdown dans l’éditeur de notes
weavero-pref-links-apply-notes-pane =
    .label = Panneau des notes
    .tooltiptext = Liens dans la liste des notes du panneau de contexte (Toutes les notes)
weavero-pref-links-apply-notes-list =
    .label = Liste des documents
    .tooltiptext = Liens dans les titres des notes de la liste des documents
weavero-pref-links-apply-desc = Les surfaces où Weavero affiche les liens et le Markdown des annotations.
weavero-pref-links-internal-title = Navigation par liens internes
weavero-pref-links-internal-desc = <strong>Ctrl/Cmd+clic</strong> sur un lien interne l’ouvre dans une nouvelle division :
weavero-pref-links-internal-horizontal =
    .label = Division horizontale
weavero-pref-links-internal-vertical =
    .label = Division verticale
weavero-pref-uri-enable =
    .aria-label = Activer les utilitaires d’URI
weavero-pref-uri-desc = Clic droit : entrées qui copient des liens <span data-l10n-name="mono">zotero://</span>. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-uri-copy-item =
    .label = « Copier le lien zotero://select » / « Copier le lien zotero://open » dans les menus des documents
weavero-pref-uri-copy-item-desc = Copie un lien <span data-l10n-name="mono">zotero://select/…</span> vers le document.
weavero-pref-uri-copy-collection =
    .label = « Copier le lien de la collection » / « Copier le lien de la recherche enregistrée »
weavero-pref-uri-copy-collection-desc = Clic droit sur une collection : une entrée pour copier son lien.
weavero-pref-relations-add-related =
    .label = « Ajouter un document connexe… » dans le menu de la liste des documents
weavero-pref-relations-add-related-desc = Rend connexes à la sélection des documents choisis. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-relations-chain-badge =
    .label = Badge en forme de chaîne sur les lignes d’annotation ayant des documents connexes
weavero-pref-relations-chain-badge-desc = Liste des documents : une chaîne près des annotations ayant des connexes.
weavero-pref-relations-backlinks =
    .label = « Rétroliens » dans le panneau du document
weavero-pref-relations-backlinks-desc = Les commentaires et notes qui renvoient au document sélectionné.
weavero-pref-relations-item-links =
    .label = « Liens de document » dans le panneau du document
weavero-pref-relations-item-links-desc = Les documents vers lesquels pointent ses notes et commentaires.
weavero-pref-relations-children-scope =
    .label = Compter et lister les marqueurs et documents connexes des enfants dans les sections Marqueurs et Connexe
weavero-pref-relations-children-scope-desc = Nombres près de Marqueurs et Connexe ; un clic filtre. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-relations-open-related =
    .label = Sous-menu « Ouvrir le document connexe » dans le lecteur
weavero-pref-relations-open-related-desc = Ouvre chaque document connexe dans le lecteur ou une fenêtre.
weavero-pref-relations-libraries-tint =
    .label = Teinter les lignes des bibliothèques liées dans le panneau du document
weavero-pref-relations-libraries-tint-desc = Surligne la bibliothèque du document dans Bibliothèques et collections.
weavero-pref-filters-ann-sort =
    .label = Tri des annotations dans le lecteur
weavero-pref-filters-ann-sort-desc = Par position ou date, depuis le menu des Annotations. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-filters-card-date-added =
    .label = Afficher la date d’ajout sur les cartes d’annotation
weavero-pref-filters-card-date-modified =
    .label = Afficher la date de modification sur les cartes d’annotation
weavero-pref-filters-card-dates-desc = Dates sous chaque annotation ; par document : menu de l’onglet.
weavero-pref-filters-items-tree =
    .label = Panneau de filtres de la liste des documents
weavero-pref-filters-items-tree-desc = Le bouton ▾ près de la recherche, avec les filtres. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-filters-read-status =
    .label = Filtre Statut de lecture
weavero-pref-filters-read-status-desc = Une ligne Statut de lecture, avec une extension de lecture.
weavero-pref-filters-item-count =
    .label = Nombre de documents détaillé
weavero-pref-filters-item-count-desc = Documents · pièces jointes · notes · annotations. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-filters-selection-target =
    .label = Cible de sélection à trois états
weavero-pref-filters-selection-target-desc = Cases limitant Ctrl+A aux parents, pièces jointes ou annotations.
weavero-pref-filters-collapse-advanced =
    .label = Compacter la recherche avancée en recherche rapide
weavero-pref-filters-collapse-advanced-desc = Replier la recherche avancée revient, si possible, à la rapide.
weavero-pref-filters-tabs-library =
    .label = Filtre par bibliothèque du menu des onglets
weavero-pref-filters-tabs-library-desc = Une case masque les onglets d’une bibliothèque. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-filters-tabs-file-type =
    .label = Filtre en entonnoir du menu des onglets
weavero-pref-filters-tabs-file-type-desc = Un entonnoir filtre la liste par type, bibliothèque et marqueur.
weavero-pref-bookmarks-library =
    .label = Marque-pages de la bibliothèque
weavero-pref-bookmarks-library-desc = Un menu Marque-pages dans la barre des collections. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-bookmarks-library-autohide =
    .label = Masquer automatiquement le bouton des marque-pages de la bibliothèque quand il est vide
weavero-pref-bookmarks-collection-scroll-title = Où apparaît une collection mise en marque-page
weavero-pref-bookmarks-collection-scroll-desc = Où le panneau des collections amène une collection marquée :
weavero-pref-bookmarks-collection-scroll-top =
    .label = Jusqu’en haut du panneau (par défaut)
weavero-pref-bookmarks-collection-scroll-native =
    .label = Comportement de Zotero : défiler seulement autant que nécessaire
weavero-pref-bookmarks-document =
    .label = Marque-pages du document
weavero-pref-bookmarks-document-desc = Un onglet Marque-pages dans le lecteur ; déposez-y une annotation.
weavero-pref-bookmarks-document-autohide =
    .label = Masquer automatiquement l’onglet des marque-pages du document quand il est vide
weavero-pref-bookmarks-library-in-reader =
    .label = Afficher l’onglet des marque-pages de la bibliothèque dans le lecteur
weavero-pref-bookmarks-library-in-reader-desc = Marque-pages de bibliothèque dans le lecteur ; Ctrl+clic fusionne.
weavero-pref-bookmarks-page-numbers =
    .label = Afficher les numéros de page à côté des marque-pages du document
weavero-pref-bookmarks-page-numbers-desc = Pour un seul document : clic droit sur l’onglet Marque-pages.
weavero-pref-tabs-groups =
    .label = Groupes d’onglets dans la barre d’onglets
weavero-pref-tabs-groups-desc = Clic droit → « Grouper l’onglet ». <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-tabs-split-view =
    .label = Vue scindée
weavero-pref-tabs-split-view-desc = Clic droit → « Ajouter une vue scindée ». <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-tabs-split-dock-desc = Clic droit → « Verrouiller l’onglet » pour le garder à gauche.
weavero-pref-tabs-split-footer =
    .label = Afficher une étiquette sur chaque côté dont le panneau du document est fermé
weavero-pref-tabs-split-footer-desc = Un côté sans panneau du document montre son titre dans un coin.
weavero-pref-tabs-library-pin-name =
    .label = Afficher le nom de l’onglet de la bibliothèque quand il est épinglé
weavero-pref-tabs-library-pin-name-desc = Onglets de bibliothèque épinglés avec leur nom ; au choix par onglet.
weavero-pref-tabs-sessions =
    .label = Sessions d’onglets
weavero-pref-tabs-sessions-desc = Des ensembles d’onglets nommés, depuis « Lister tous les onglets ».
weavero-pref-tabs-session-bm-confirm =
    .label = Demander avant qu’un marque-page de session change de session
weavero-pref-tabs-session-bm-confirm-desc = Demande avant qu’un marque-page de session remplace les onglets.
weavero-pref-tabs-window-icons =
    .label = Icônes de barre des tâches par fenêtre (Windows)
weavero-pref-tabs-window-icons-desc = Chaque fenêtre en plus reçoit son icône à badge. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-tabs-window-icons-desc-native = Chaque fenêtre en plus reçoit son icône à badge. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-tabs-windows-only = Windows uniquement — sans effet sur ce système.
weavero-pref-tabs-taskbar-buttons =
    .label = Bouton de barre des tâches distinct pour chaque fenêtre (Windows)
weavero-pref-tabs-taskbar-buttons-desc = Un bouton de barre des tâches par fenêtre, sur son écran.
weavero-pref-tabs-taskbar-buttons-desc-native = Un bouton de barre des tâches par fenêtre, sur son écran.
weavero-pref-tabs-progress-window =
    .label = Boutons Réduire et Agrandir sur la fenêtre « Trouver le texte intégral »
weavero-pref-tabs-progress-window-desc = La fenêtre de « Trouver le texte intégral » se réduit et s’agrandit.
weavero-pref-tabs-title-glyphs =
    .label = Symbole du type de fenêtre dans les titres de fenêtre
weavero-pref-tabs-title-glyphs-desc = Titre marqué : ⚓ première, ■ principale, ● lecteur. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-tabs-title-glyphs-desc-native = Titre marqué : ⚓ la première, ■ les autres. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-tabs-window-name-title = Nom de la fenêtre dans son titre
weavero-pref-tabs-window-name-desc = Le nom d’une fenêtre renommée dans la barre des tâches et Alt+Tab.
weavero-pref-tabs-window-name-off =
    .label = Désactivé
weavero-pref-tabs-window-name-prefix =
    .label = Avant le titre
weavero-pref-tabs-window-name-replace =
    .label = Remplacer le titre
weavero-pref-titlebar-title = Masquer la barre de titre
weavero-pref-titlebar-enable =
    .aria-label = Masquer la barre de titre (comme Firefox)
weavero-pref-titlebar-desc = Une barre façon navigateur remplace la barre de titre ; Alt pour les menus.
weavero-pref-titlebar-apply = Appliquer à :
weavero-pref-titlebar-main =
    .label = Fenêtre principale
weavero-pref-titlebar-reader =
    .label = Fenêtre de lecteur
weavero-pref-titlebar-note =
    .label = Fenêtre de note
weavero-pref-titlebar-plugins-manager =
    .label = Gestionnaire d’extensions
weavero-pref-titlebar-note-deck =
    .label = Ouvrir les notes dans une fenêtre à onglets
weavero-pref-titlebar-note-deck-desc = Notes en fenêtre de lecteur, qui accepte les onglets glissés.
weavero-pref-mainwin-native-note = Ce Zotero gère ses fenêtres ; options de fenêtres de Weavero désactivées.
weavero-pref-mainwin-enable =
    .label = Ouvrir de nouvelles fenêtres principales
weavero-pref-mainwin-enable-desc = Une autre fenêtre principale : Ctrl+N ou ⌘N. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-mainwin-restore =
    .label = Restaurer les fenêtres supplémentaires au redémarrage
weavero-pref-mainwin-restore-desc = Au redémarrage de Zotero, rouvre les fenêtres supplémentaires.
weavero-pref-mainwin-adv-shortcut =
    .label = Ctrl+Maj+F / ⇧⌘F ouvre la recherche avancée dans une nouvelle fenêtre
weavero-pref-mainwin-adv-shortcut-desc = Le raccourci de recherche avancée ouvre une nouvelle fenêtre.
weavero-pref-mainwin-adv-hide-panes =
    .label = Masquer les panneaux latéraux dans la fenêtre de recherche avancée
weavero-pref-mainwin-adv-hide-panes-desc = La fenêtre ne montre que la recherche et ses résultats.
weavero-pref-reader-pane-title = Panneau du document dans les fenêtres de lecteur séparées
weavero-pref-reader-pane-enable =
    .label = Afficher un panneau du document à côté du lecteur dans les fenêtres séparées
weavero-pref-reader-pane-desc = Le panneau du document dans les fenêtres de lecteur à part.
weavero-pref-columns-desc = À activer depuis le menu de l’en-tête des colonnes. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-columns-annotations =
    .label = Colonne « Annotations »
weavero-pref-columns-annotations-desc = Le nombre d’annotations sur les pièces jointes du document.
weavero-pref-columns-tags-auto =
    .label = Colonne « Marqueurs » — ajouter le nombre de marqueurs automatiques
weavero-pref-columns-tags-auto-desc = Compte aussi les marqueurs automatiques ; par fenêtre au choix.
weavero-pref-columns-related =
    .label = Colonne « Connexe »
weavero-pref-columns-related-desc = Nombre de documents connexes par ligne.
weavero-pref-columns-backlinks =
    .label = Colonne « Rétroliens »
weavero-pref-columns-backlinks-desc = Combien de commentaires et de notes renvoient au document.
weavero-pref-columns-item-links =
    .label = Colonne « Liens de document »
weavero-pref-columns-item-links-desc = Vers combien de documents pointent ses notes et commentaires.
weavero-pref-columns-ext-links =
    .label = Colonne « Liens externes »
weavero-pref-columns-ext-links-desc = Le nombre de liens web et d’app dans ses notes et commentaires.
weavero-pref-itemslist-title-lines = Titres dans la liste des documents
weavero-pref-itemslist-title-lines-off =
    .label = Une ligne
weavero-pref-itemslist-title-lines-fixed =
    .label = Hauteur fixe
weavero-pref-itemslist-title-lines-adaptive =
    .label = Adapter à chaque titre
weavero-pref-itemslist-title-lines-lead = { $mode ->
        [fixed] Hauteur de
       *[other] Jusqu’à
    }
weavero-pref-itemslist-title-lines-unit = { $count ->
        [one] ligne
        [many] lignes
       *[other] lignes
    }
weavero-pref-itemslist-title-lines-desc = Lignes de cette hauteur, ou selon chaque titre, jusqu’à ce nombre.
weavero-pref-itemslist-added-by =
    .label = Afficher Ajouté par pour les annotations
weavero-pref-itemslist-added-by-desc = Dans les groupes, l’auteur de chaque annotation, sur sa ligne.
weavero-pref-itemslist-added-by-colors =
    .label = Utiliser une couleur différente par utilisateur dans Ajouté par
weavero-pref-itemslist-added-by-colors-desc = Le nom de chaque personne dans sa propre couleur.
weavero-pref-itemslist-group-glyph =
    .label = Symbole de bibliothèque de groupe + infobulle sur les onglets
weavero-pref-itemslist-group-glyph-desc = Un symbole sur les onglets d’un document de groupe.
weavero-pref-itemslist-tab-ring =
    .label = Onglets façon Firefox : arrondis, avec un contour sur l’onglet sélectionné
weavero-pref-itemslist-tab-ring-desc = Onglets arrondis et contour sur l’onglet choisi, comme Firefox.
weavero-pref-itemslist-layout-menu =
    .label = Affichage → Mise en page suit l’onglet
weavero-pref-itemslist-layout-menu-desc = Dans le lecteur, <em>Affichage → Mise en page</em> gère ses panneaux.
weavero-pref-itemslist-layout-menu-desc-native = Dans le lecteur, <em>Affichage → Mise en page</em> gère ses panneaux.
weavero-pref-collections-pane-toggle =
    .label = Bouton réduire / développer pour le panneau des collections
weavero-pref-collections-pane-toggle-desc = Un bouton à l’extrémité gauche de la barre d’outils. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-collections-tag-selector-handle =
    .label = Poignée sur le sélecteur de marqueurs : cliquez pour le réduire ou le développer
weavero-pref-collections-tag-selector-handle-desc = Une pastille sur le sélecteur de marqueurs le replie et le rouvre.
weavero-pref-collections-no-collapse =
    .label = Le redimensionnement d’un panneau latéral s’arrête à sa largeur minimale
weavero-pref-collections-no-collapse-desc = Tirer le bord d’un panneau latéral s’arrête à sa largeur minimale.
weavero-pref-collections-no-collapse-desc-native = Tirer le bord d’un panneau latéral s’arrête à sa largeur minimale.
weavero-pref-collections-sticky-parents =
    .label = Garder les collections parentes épinglées en haut pendant le défilement
weavero-pref-collections-sticky-lead = Jusqu’à
weavero-pref-collections-sticky-unit = { $count ->
        [one] niveau
        [many] niveaux
       *[other] niveaux
    }
weavero-pref-collections-sticky-parents-desc = Les collections parentes restent épinglées au-dessus. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-collections-search-folders =
    .label = Dossiers pour les recherches enregistrées
weavero-pref-collections-search-folders-names =
    .label = Lire aussi les dossiers dans le nom des recherches (Personnes/Étudiants/…)
weavero-pref-collections-search-folders-desc = Recherches enregistrées en dossiers : faites-en glisser une dessus.
weavero-sf-move-to =
    .label = Déplacer dans le dossier
weavero-sf-unfiled =
    .label = Hors dossier
weavero-sf-new-folder =
    .label = Nouveau dossier…
weavero-sf-new-subfolder =
    .label = Nouveau sous-dossier…
weavero-sf-new-search-folder =
    .label = Nouveau dossier de recherches…
weavero-sf-rename-folder =
    .label = Renommer le dossier…
weavero-sf-move-folder =
    .label = Déplacer le dossier vers
weavero-sf-top-level =
    .label = Premier niveau
weavero-sf-delete-folder =
    .label = Supprimer le dossier
weavero-sf-folder-name-title = Dossier de recherches enregistrées
weavero-sf-folder-name-prompt = Nom du dossier :
weavero-sf-delete-confirm = Supprimer le dossier « { $name } » et { $count ->
        [one] son sous-dossier
       *[other] ses { $count } sous-dossiers
    } ? Les recherches enregistrées qu’ils contiennent restent dans votre bibliothèque, hors de tout dossier.
weavero-sf-name-folder = D’après le nom des recherches : { $path }
weavero-bmpane-fold-tip = { $folded ->
        [yes] Déplier les marque-pages
       *[other] Replier les marque-pages
    }
weavero-pref-bm-layout = Disposition des marque-pages dans le volet des collections (essai)
weavero-pref-bm-layout-desc = Dispositions à l’essai, pour toutes les fenêtres. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-bm-layout-v125 =
    .label = Comme dans v1.2.5
weavero-pref-bm-layout-tree =
    .label = Dans l’arborescence des collections
weavero-pref-bm-layout-button =
    .label = Bouton et section
# The layout "Button and Section" (bm-layout-button.ts): the Bookmarks dropdown's own entries, the section's menus.
weavero-bm-popup-bookmark = Marquer « { $name } »
weavero-bm-popup-bookmarked-tip = « { $name } » a déjà un marque-page
# The collections pane's Collections tab (left-tabs.ts), its tooltip.
weavero-lt-tab-collections = Collections
# Row 1's Home button (left-tabs.ts, the header redesign 2026-12-06): its tooltip, and its checkbox in the bar's right-click menu.
weavero-lt-home = Accueil
weavero-lt-menu-show-home =
    .label = Accueil
# Row 1's section jumps, layout D (left-jumps.ts, 2026-12-07): a jump's tooltip, and the bar menu's entries; $section is Zotero's own name of the section (My Library, Group Libraries, Feeds).
weavero-lt-jump-menu-goto = Aller à { $section }
weavero-lt-jump-menu-only = Afficher uniquement { $section }
weavero-lt-jump-menu-all = Afficher toutes les sections
# A locked left-pane part's twisty (left-tabs-lock.ts), Zotero's section twisty words.
weavero-ltk-collapse = Réduire la section
weavero-ltk-expand = Développer la section
# The left-pane tabs' order: a strip button's right-click menu (left-tabs.ts _wvLtMenuFill; Zotero's "Move Column Left", "Reset Section Order").
weavero-lt-menu-move-left =
    .label = Déplacer l’onglet à gauche
weavero-lt-menu-move-right =
    .label = Déplacer l’onglet à droite
weavero-lt-menu-reset =
    .label = Réinitialiser l’ordre des onglets
# The bookmarks list's empty text in the dock and tree layouts (bm-layouts.ts emptyL10n; the tabs layout says the reader tab's hint).
weavero-lt-bm-empty = Aucun marque-page pour l’instant. Faites un clic droit ici pour en ajouter un.
weavero-pref-left-tab-feeds =
    .label = Onglet Flux dans le volet des collections
weavero-pref-left-tab-feeds-desc = Un onglet Flux près de Collections, qui n’en liste plus.
weavero-lt-feeds-unread = { $count } non lus
weavero-lt-feeds-error =
    { $count ->
        [one] Un flux n’a pas pu être mis à jour
       *[other] { $count } flux n’ont pas pu être mis à jour
    }
weavero-lt-feeds-empty = Aucun flux pour l’instant
weavero-bmpane-current = Actuel
weavero-bmpane-now-tip = Affiché : { $name }. Cliquez pour afficher l’arborescence des collections avec cet élément.
weavero-bmpane-now-add = Ajouter un marque-page
weavero-bmpane-folder-holds = Contient « { $name } », affiché en ce moment
# The funnel above the collections pane (coll-funnel.ts): Settings.
weavero-pref-collections-funnel =
    .label = Entonnoir au-dessus du volet des collections
weavero-pref-collections-funnel-desc = Un entonnoir qui filtre ce que liste le panneau des collections.
weavero-pref-collfunnel-defaults-title = Affiché par défaut
weavero-pref-collfunnel-show-collections =
    .label = Collections
weavero-pref-collfunnel-show-searches =
    .label = Recherches enregistrées
weavero-pref-collfunnel-show-feeds =
    .label = Flux
weavero-pref-collfunnel-show-special =
    .label = Lignes spéciales
weavero-pref-collfunnel-show-folders =
    .label = Dossiers de recherches enregistrées
# The libraries the default leaves out. $mode: hidden, only or none; $names: the libraries.
weavero-pref-collfunnel-libs = { $mode ->
        [hidden] Bibliothèques masquées par défaut : { $names }
        [only] Bibliothèques affichées par défaut : uniquement { $names }
       *[none] Toutes les bibliothèques sont affichées par défaut.
    }
weavero-pref-collfunnel-libs-reset = Réinitialiser
# The funnel's button. $active: yes when it filters; $parts: what it filters.
weavero-cf-tb-tip = { $active ->
        [yes] Filtre du volet des collections : { $parts }
       *[no] Filtrer le volet des collections
    }
weavero-cf-kind-collections = Collections
weavero-cf-kind-searches = Recherches enregistrées
weavero-cf-kind-feeds = Flux
weavero-cf-kind-special = Lignes spéciales
weavero-cf-kind-special-tip = Doublons, Non classés, Lectures récentes, Documents rétractés, Mes publications et Corbeille
weavero-cf-sec-folders = Dossiers de recherches enregistrées
weavero-cf-title = Filtrer les collections
weavero-cf-tile-collections = Collections — cliquez pour n’afficher que les collections.
weavero-cf-tile-searches = Recherches enregistrées — cliquez pour n’afficher que les recherches enregistrées.
weavero-cf-tile-feeds = Flux — cliquez pour n’afficher que les flux.
weavero-cf-tile-special = Lignes spéciales (Doublons, Non classés, Lectures récentes, Documents rétractés, Mes publications et Corbeille) — cliquez pour n’afficher qu’elles.
weavero-cf-tile-folders = Dossiers de recherches enregistrées — cliquez pour n’afficher qu’eux.
weavero-cf-groups-field = Bibliothèques de groupe
weavero-cf-groups-tip = Saisissez pour trouver une bibliothèque de groupe
weavero-cf-groups-hidden-tip = { $hidden } groupes sur { $total } masqués dans cette fenêtre
weavero-cf-groups-kind = Bibliothèque de groupe
weavero-cf-groups-any = Une bibliothèque de groupe parmi
weavero-cf-groups-none-match = Aucune bibliothèque de groupe correspondante
weavero-cf-groups-none-left = Toutes les bibliothèques de groupe sont choisies
# What a row filters, in the button's tooltip. $mode: only or hide; $names: the chips.
weavero-cf-part = { $mode ->
        [only] uniquement { $names }
       *[hide] sans { $names }
    }
# The footer's line. $scope: window (this window's own filter) or default.
weavero-cf-scope = { $scope ->
        [window] Filtre propre à cette fenêtre
       *[default] Suit le filtre par défaut
    }
    .title = { $scope ->
        [window] Cette fenêtre s’écarte du filtre par défaut ; « Revenir au défaut » le suit de nouveau.
       *[default] Cette fenêtre affiche le filtre par défaut, que « Utiliser par défaut » modifie.
    }
weavero-cf-use-default = Utiliser par défaut
    .title = Faire de ce filtre, tel quel, le filtre de départ de chaque fenêtre
weavero-cf-reset-default = Revenir au défaut
    .title = Revenir au filtre par défaut dans cette fenêtre
# Where the funnel leaves nothing in the tree.
weavero-cf-empty = Rien ne correspond à l’entonnoir.
weavero-cf-empty-clear = Effacer
# A group library pinned as a tile beside My Library (right-click a group in the panel).
weavero-cf-pin =
    .label = Épingler la bibliothèque
weavero-cf-unpin =
    .label = Désépingler la bibliothèque
# A pinned group's tile. $name: the group's name.
weavero-cf-pin-tile = { $name } — clic pour n’afficher que cette bibliothèque, clic droit pour la désépingler.
weavero-pref-collections-sticky-headers =
    .label = Garder les en-têtes de section épinglés en haut du panneau du document pendant le défilement
weavero-pref-collections-sticky-headers-desc = L’en-tête de chaque section reste en haut du panneau au défilement.
weavero-pref-abstract-lines =
    .label = N’afficher que les quatre premières lignes des longs résumés
weavero-pref-abstract-lines-desc = « Plus » affiche la suite. Désactivé : le résumé entier, comme dans Zotero.
weavero-pref-collections-path-tooltip =
    .label = Afficher le chemin complet d’une collection au survol
weavero-pref-collections-indent-guides =
    .label = Repères d’indentation dans le panneau des collections
weavero-pref-collections-indent-guides-desc = Une fine ligne par niveau : les collections sœurs s’alignent.
weavero-pref-plugins-title = Gestionnaire d’extensions
weavero-pref-plugins-extras =
    .label = Compléments du gestionnaire d’extensions (champ de recherche, détails des cartes, fenêtre normale)
weavero-pref-plugins-extras-desc = Un champ de recherche et plus dans Outils → Extensions. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-merge-newest =
    .label = Placer en premier le document ajouté le plus récemment et l’utiliser comme document maître
weavero-pref-merge-newest-desc = À la fusion, le plus récent vient en tête et est gardé. <a data-l10n-name="guide-link">En savoir plus</a>
## Not Duplicates in Duplicate Items (nondup.ts).
weavero-nondup-button = Pas des doublons
weavero-nondup-remove-mark = Retirer la marque
weavero-nondup-menu =
    .label = Pas des doublons
weavero-nondup-menu-remove-mark =
    .label = Retirer la marque
weavero-nondup-notice-title = Pas des doublons
weavero-unsaved-read = Weavero n’a pas pu lire cette liste au démarrage de Zotero : les modifications faites maintenant ne sont pas enregistrées. Le fichier est intact. Redémarrez Zotero pour réessayer.
weavero-unsaved-write = Weavero n’a pas pu enregistrer cette modification : son fichier n’a pas pu être écrit. Elle est conservée jusqu’à la fermeture de Zotero.
weavero-unsaved-undone = Weavero n’a pas pu enregistrer cette modification : son fichier n’a pas pu être écrit. Tout est resté comme avant.
weavero-unsaved-newer = Cette liste a été enregistrée par une version plus récente de Weavero : les modifications faites maintenant ne sont pas enregistrées. Le fichier est intact. Mettez Weavero à jour pour modifier la liste.
weavero-unsaved-setting = Zotero n’a pas accepté cette modification : elle n’est pas enregistrée. Redémarrez Zotero, puis refaites-la.
weavero-unsaved-rights = Cette modification n’est pas enregistrée : vous n’avez pas le droit de modifier ce document dans son groupe.
weavero-unsaved-moved = L’annotation convertie était associée à :
weavero-rights-tip =
    { $where ->
        [feed] Les éléments d’un flux ne peuvent pas être modifiés.
       *[group] Vous n’avez pas le droit de modifier ce document dans son groupe.
    }
weavero-unsaved-title-pins = Onglets épinglés
weavero-nondup-marked =
    { $count ->
        [one] { $count } document marqué comme pas un doublon.
       *[other] { $count } documents marqués comme pas des doublons.
    }
weavero-nondup-undo = Annuler
weavero-nondup-pairs-marked =
    { $count ->
        [one] { $count } paire marquée comme pas des doublons
       *[other] { $count } paires marquées comme pas des doublons
    }
weavero-nondup-mode-title = Doublons
weavero-nondup-mode-dup = Doublons
weavero-nondup-mode-not = Pas des doublons
weavero-nondup-mode-both = Les deux
weavero-pref-nondup-title = Pas des doublons
weavero-pref-nondup-desc = Weavero garde « Pas des doublons » ; les documents restent intacts.
weavero-pref-nondup-count =
    { $count ->
        [0] Aucune paire marquée comme pas des doublons.
        [one] { $count } paire marquée comme pas des doublons.
       *[other] { $count } paires marquées comme pas des doublons.
    }
weavero-pref-nondup-waiting = { $count } attendent des documents absents de cet ordinateur.
weavero-pref-nondup-import = Importer…
weavero-pref-nondup-export = Exporter…
weavero-pref-nondup-imported = { $added } paires importées ; { $already } déjà présentes ; { $waiting } attendent des documents absents de cet ordinateur ; { $missing } bibliothèques introuvables.
weavero-pref-nondup-import-failed = Ce fichier n’est pas un fichier de liste « pas des doublons ».

weavero-pref-defatt-title = Pièce jointe par défaut
weavero-pref-defatt-enable =
    .label = Ouvrir une pièce jointe ou une note choisie au lieu du choix automatique de Zotero
weavero-pref-defatt-desc = Clic droit : <b>▶️ Définir comme pièce jointe par défaut</b>.
weavero-pref-defatt-sort-default =
    .label = Afficher la pièce jointe par défaut en premier dans la liste des pièces jointes
weavero-pref-defatt-sort-auto =
    .label = Afficher le choix automatique de Zotero en premier quand aucune pièce jointe par défaut n’est définie
weavero-pref-defatt-mark-auto =
    .label = Marquer le choix automatique d’un ▷ estompé dans la liste des documents
weavero-pref-defatt-sort-desc = Ce qui s’ouvre est en tête ; <b>▷</b> estompé : le choix de Zotero.
weavero-pref-defatt-import = Les choix d’une autre extension dans Ma bibliothèque sont importables.
weavero-pref-ext-viewer-title = Visionneuse externe
weavero-pref-ext-viewer-enable =
    .label = « Ouvrir dans une visionneuse externe » dans les menus des documents / onglets
weavero-pref-ext-viewer-desc = Ouvre la meilleure pièce jointe dans l’application du système.
weavero-pref-undo-title = Annulation
weavero-pref-undo-buttons =
    .label = Flèches Annuler / Répéter dans la barre d’outils du lecteur
weavero-pref-undo-buttons-desc = Annuler ou répéter la dernière étape du lecteur. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-link-preview-title = Aperçus de liens
weavero-pref-link-preview-entry =
    .label = Marquer toute la référence dans les aperçus de liens
weavero-pref-link-preview-entry-desc = Colore chaque ligne de la référence citée dans l’aperçu.
weavero-pref-outline-highlight =
    .label = Surligner le texte du titre au clic sur une entrée de la table des matières
weavero-pref-outline-highlight-desc = Fait clignoter le titre sur la page au clic. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-outline-page-numbers =
    .label = Afficher les numéros de page à côté des entrées de la table des matières
weavero-pref-outline-page-numbers-desc = Pour un seul document : clic droit sur l’onglet Table des matières.
weavero-pref-outline-size-title = Taille du texte de la table des matières
weavero-pref-outline-size-desc = Sauf <strong>Fixe</strong>, la taille suit <em>Affichage → Taille des caractères</em>.
weavero-pref-outline-size-zotero =
    .label = Table des matières Zotero (par défaut)
weavero-pref-outline-size-item-pane =
    .label = Panneau du document Zotero
weavero-pref-outline-size-zotero-px =
    .label = Table des matières Zotero, { $px } px (par défaut)
weavero-pref-outline-size-item-pane-px =
    .label = Panneau du document Zotero, { $px } px
weavero-pref-outline-size-fixed =
    .label = Fixe :
weavero-pref-outline-size-px =
    .label = { $px } px
weavero-pref-outline-keys-title = Raccourcis clavier pour ajouter des entrées
weavero-pref-outline-keys-desc = Cliquez une case, tapez les touches ; actives dans le lecteur.
weavero-pref-outline-key-selection = Ajouter le texte sélectionné
weavero-pref-outline-key-remove = Supprimer
weavero-pref-outline-key-pin = Épingler un endroit
weavero-pref-outline-key-page-top = Haut de page (PDF)
weavero-pref-outline-key-page-bottom = Bas de page (PDF)
weavero-pref-notes-outline =
    .label = Plan à côté des notes
weavero-pref-notes-outline-desc = Les titres de la note, dans un panneau à gauche. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-notes-folding =
    .label = Flèches de repli sur les titres et les listes des notes
weavero-pref-notes-folding-desc = Des flèches devant titres et listes replient ce qui est dessous.
weavero-pref-annpane-reader-funnel =
    .label = Entonnoir au-dessus du lecteur
weavero-pref-annpane-reader-funnel-desc = Filtre les annotations de la page et du panneau : couleur, marqueur…
weavero-pref-annpane-funnel =
    .label = Entonnoir à côté du champ de recherche du panneau
weavero-pref-annpane-funnel-desc = Filtre le panneau seul ; la page garde tout. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-annpane-selector-handle =
    .label = Poignée sur le sélecteur de couleurs et de marqueurs de Zotero au pied du panneau
weavero-pref-annpane-selector-handle-desc = Une pastille sur le bord du sélecteur le replie et le rouvre.
weavero-pref-annpane-types-title = Types d’annotation affichés dans le panneau
weavero-pref-annpane-types-desc = Un type décoché sort du panneau partout, mais reste sur la page.
weavero-pref-annpane-type-highlight =
    .label = Surlignages
weavero-pref-annpane-type-underline =
    .label = Soulignements
weavero-pref-annpane-type-note =
    .label = Notes
weavero-pref-annpane-type-image =
    .label = Images
weavero-pref-annpane-type-ink =
    .label = Annotations manuscrites
weavero-pref-annpane-type-text =
    .label = Texte
weavero-pref-about-title = À propos
weavero-pref-about-homepage = Page d’accueil — GitHub
weavero-pref-about-bug-report = Signaler un bug / demander une fonctionnalité

# ---- Menus (localisation slice 2, 2026-11-11) ---------------------------
weavero-menu-copy-as =
    .label = Copier comme
weavero-menu-copy-as-citation =
    .label = Citation
weavero-menu-copy-as-bibliography =
    .label = Bibliographie
weavero-menu-copy-as-citation-key =
    .label = Clé de citation
weavero-menu-copy-as-select-link =
    .label = { $collection ->
        [yes] Lien zotero://select (avec la collection)
       *[no] Lien zotero://select
    }
weavero-menu-copy-as-select-links-separate =
    .label = { $collection ->
        [yes] Liens zotero://select (un lien par document) (avec la collection)
       *[no] Liens zotero://select (un lien par document)
    }
weavero-menu-copy-as-open-links-separate =
    .label = { $target ->
        [note] Liens zotero://note (un lien par document)
       *[open] Liens zotero://open (un lien par document)
    }
weavero-menu-copy-as-open-link =
    .label = { $target ->
        [external] Lien zotero://open (application externe)
        [note] Lien zotero://note
       *[open] Lien zotero://open
    }
weavero-menu-copy-as-online-link =
    .label = Lien vers la bibliothèque en ligne
weavero-menu-copy-as-bbt-bibtex =
    .label = [BBT] BibTeX
weavero-menu-copy-as-bbt-biblatex =
    .label = [BBT] BibLaTeX
weavero-menu-copy-as-tip-formatted = Collé avec sa mise en forme si le programme la prend en charge, sinon en texte brut.
weavero-menu-copy-as-tip-more = et { $count } de plus
weavero-menu-items-add-related =
    .label = { $count ->
        [one] Ajouter un document connexe…
        [many] Ajouter des documents connexes…  ({ $count } documents)
       *[other] Ajouter des documents connexes…  ({ $count } documents)
    }
weavero-menu-open-external-viewer =
    .label = Ouvrir dans une visionneuse externe
weavero-menu-items-open-in =
    .label = { $type ->
        [pdf] { $count ->
            [one] Ouvrir le PDF dans
            [many] Ouvrir les PDF dans
           *[other] Ouvrir les PDF dans
        }
        [epub] { $count ->
            [one] Ouvrir l’EPUB dans
            [many] Ouvrir les EPUB dans
           *[other] Ouvrir les EPUB dans
        }
        [snapshot] { $count ->
            [one] Ouvrir la capture dans
            [many] Ouvrir les captures dans
           *[other] Ouvrir les captures dans
        }
        [image] { $count ->
            [one] Ouvrir l’image dans
            [many] Ouvrir les images dans
           *[other] Ouvrir les images dans
        }
        [video] { $count ->
            [one] Ouvrir la vidéo dans
            [many] Ouvrir les vidéos dans
           *[other] Ouvrir les vidéos dans
        }
        [audio] Ouvrir l’audio dans
        [text] Ouvrir le texte dans
        [file] { $count ->
            [one] Ouvrir le fichier dans
            [many] Ouvrir les fichiers dans
           *[other] Ouvrir les fichiers dans
        }
        [note] { $count ->
            [one] Ouvrir la note dans
            [many] Ouvrir les notes dans
           *[other] Ouvrir les notes dans
        }
       *[mixed] Ouvrir dans
    }
weavero-menu-items-open-several =
    .label = Ouvrir { $count } { $kind ->
        [pdf] { $count ->
            [one] PDF
           *[other] PDFs
        }
        [epub] { $count ->
            [one] EPUB
           *[other] EPUBs
        }
        [snapshot] { $count ->
            [one] capture
           *[other] captures
        }
        [note] { $count ->
            [one] note
           *[other] notes
        }
        [attachment] { $count ->
            [one] pièce jointe
           *[other] pièces jointes
        }
       *[item] { $count ->
            [one] document
           *[other] documents
        }
    } { $where ->
        [tabs] { $count ->
            [one] dans un nouvel onglet
           *[other] dans de nouveaux onglets
        }
        [window] { $count ->
            [one] dans une nouvelle fenêtre
           *[other] dans une seule nouvelle fenêtre
        }
       *[windows] { $count ->
            [one] dans une nouvelle fenêtre
           *[other] dans des fenêtres séparées
        }
    }
weavero-menu-group-unnamed =
    .label = Groupe
weavero-menu-new-group =
    .label = Nouveau groupe
weavero-menu-collection-open-new-window =
    .label = Ouvrir dans une nouvelle fenêtre
    .acceltext = Clic du milieu
weavero-menu-collection-copy-link =
    .label = Copier le lien de la collection
weavero-menu-collection-copy-search-link =
    .label = Copier le lien de la recherche enregistrée
weavero-menu-collection-copy-links =
    .label = Copier les liens des collections
weavero-menu-collection-copy-search-links =
    .label = Copier les liens des recherches enregistrées
weavero-menu-colpick-show-column =
    .label = Afficher la colonne
weavero-menu-colpick-auto-tag-count =
    .label = Nombre de marqueurs automatiques
weavero-menu-file-new-tab =
    .label = Nouvel onglet…
weavero-menu-file-new-reader-window =
    .label = Nouvelle fenêtre de lecteur…
weavero-menu-file-new-main-window =
    .label = Nouvelle fenêtre principale
weavero-menu-file-people =
    .label = Chercheurs
weavero-menu-file-suggested =
    .label = Articles suggérés
weavero-menu-edit-advanced-search-new-window =
    .label = Recherche avancée dans une nouvelle fenêtre
    .acceltext = Maj+clic
weavero-menu-advsearch-open =
    .label = Ouvrir la recherche avancée
weavero-menu-advsearch-open-new-window =
    .label = Ouvrir dans une nouvelle fenêtre
    .acceltext = Maj+clic / clic du milieu
weavero-menu-advsearch-open-new-tab =
    .label = Ouvrir dans un nouvel onglet
    .acceltext = { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    }
weavero-menu-hid-hide-several =
    .label = { $what ->
        [collections] Masquer { $count } collections
        [searches] Masquer { $count } recherches enregistrées
        [collections-searches] Masquer { $count } collections et recherches enregistrées
        [feeds] Masquer { $count } flux
        [groups] Masquer { $count } bibliothèques de groupe
       *[libraries] Masquer { $count } bibliothèques
    }
weavero-menu-hid-manage =
    .label = Gérer les éléments masqués…
weavero-menu-hid-show =
    .label = { $what ->
        [collections-libraries] Afficher les collections et bibliothèques masquées
        [libraries] Afficher les bibliothèques masquées
        [groups] Afficher les bibliothèques de groupe masquées
        [feeds] Afficher les flux masqués
       *[collections] Afficher les collections masquées
    }
weavero-menu-hid-show-all =
    .label = Tout afficher ({ $count })
weavero-menu-hid-saved-search =
    .label = { $name } (recherche enregistrée)
weavero-menu-hid-all-windows =
    .label = { $name } (toutes les fenêtres)
weavero-menu-hidmgr-new-subcollection =
    .label = Nouvelle sous-collection…
weavero-menu-hidmgr-rename =
    .label = Renommer
weavero-menu-hidmgr-hide =
    .label = { $count ->
        [one] Masquer →
        [many] Masquer { $count } →
       *[other] Masquer { $count } →
    }
weavero-menu-hidmgr-show =
    .label = { $count ->
        [one] ← Afficher
        [many] ← Afficher { $count }
       *[other] ← Afficher { $count }
    }
weavero-menu-hidmgr-delete-collections =
    .label = { $count ->
        [one] Supprimer la collection…
        [many] Supprimer les collections…
       *[other] Supprimer les collections…
    }
weavero-menu-hidmgr-delete-searches =
    .label = { $count ->
        [one] Supprimer la recherche…
        [many] Supprimer les recherches…
       *[other] Supprimer les recherches…
    }
weavero-menu-hidmgr-delete-collections-items =
    .label = { $count ->
        [one] Supprimer la collection et ses documents…
        [many] Supprimer les collections et leurs documents…
       *[other] Supprimer les collections et leurs documents…
    }
weavero-menu-hidmgr-export =
    .label = Exporter…
weavero-menu-reader-ann-add-to-bookmarks =
    .label = { $count ->
        [one] Ajouter aux marque-pages
        [many] Ajouter aux marque-pages  ({ $count } annotations)
       *[other] Ajouter aux marque-pages  ({ $count } annotations)
    }
weavero-menu-reader-ann-copy-text =
    .label = { $type ->
        [highlight] { $count ->
            [one] Copier le texte surligné
            [many] Copier le texte surligné  ({ $count } annotations)
           *[other] Copier le texte surligné  ({ $count } annotations)
        }
        [underline] { $count ->
            [one] Copier le texte souligné
            [many] Copier le texte souligné  ({ $count } annotations)
           *[other] Copier le texte souligné  ({ $count } annotations)
        }
       *[mixed] { $count ->
            [one] Copier le texte de l’annotation
            [many] Copier le texte des annotations  ({ $count } annotations)
           *[other] Copier le texte des annotations  ({ $count } annotations)
        }
    }
weavero-menu-reader-ann-copy-select-link =
    .label = { $count ->
        [one] Copier le lien zotero://select
        [many] Copier les liens zotero://select  ({ $count } annotations)
       *[other] Copier les liens zotero://select  ({ $count } annotations)
    }
weavero-menu-reader-ann-copy-open-link =
    .label = { $count ->
        [one] Copier le lien zotero://open
        [many] Copier les liens zotero://open  ({ $count } annotations)
       *[other] Copier les liens zotero://open  ({ $count } annotations)
    }
weavero-menu-reader-ann-add-related =
    .label = { $count ->
        [one] Ajouter un document connexe…
        [many] Ajouter des documents connexes…  ({ $count } annotations)
       *[other] Ajouter des documents connexes…  ({ $count } annotations)
    }
weavero-menu-reader-copy-link-selection =
    .label = Copier le lien vers le texte sélectionné
weavero-menu-reader-copy-link-page =
    .label = Copier le lien vers cette page
weavero-menu-reader-copy-link-position =
    .label = Copier le lien vers cette position
weavero-menu-reader-copy-link-location =
    .label = Copier le lien vers cet emplacement
weavero-menu-tab-view-online =
    .label = Afficher en ligne
weavero-menu-tab-show-file =
    .label = { $platform ->
        [mac] Afficher dans Finder
       *[other] Localiser le fichier
    }
weavero-menu-tab-pin =
    .label = { $action ->
        [unpin] { $count ->
            [one] Désépingler l’onglet
            [many] Désépingler { $count } onglets
           *[other] Désépingler { $count } onglets
        }
       *[pin] { $count ->
            [one] Épingler l’onglet
            [many] Épingler { $count } onglets
           *[other] Épingler { $count } onglets
        }
    }
weavero-menu-tab-pin-name =
    .label = Afficher le nom de l’onglet
weavero-menu-tab-move-tabs =
    .label = Déplacer les onglets
weavero-menu-tab-close =
    .label = { $count ->
        [one] Fermer l’onglet
        [many] Fermer { $count } onglets
       *[other] Fermer { $count } onglets
    }
weavero-menu-tab-duplicate =
    .label = { $count ->
        [one] Dupliquer l’onglet
        [many] Dupliquer { $count } onglets
       *[other] Dupliquer { $count } onglets
    }
weavero-menu-tab-group-tabs =
    .label = { $count ->
        [one] Grouper l’onglet
        [many] Grouper les onglets
       *[other] Grouper les onglets
    }
weavero-menu-tab-reopen-closed-group =
    .label = Rouvrir le groupe fermé
weavero-menu-tab-reopen-closed-window =
    .label = { $count ->
        [one] Rouvrir la fenêtre fermée
        [many] Rouvrir la fenêtre fermée ({ $count } onglets)
       *[other] Rouvrir la fenêtre fermée ({ $count } onglets)
    }
weavero-menu-window-rename =
    .label = Renommer la fenêtre…
weavero-menu-window-convert =
    .label = { $to ->
        [main] Convertir en fenêtre principale
       *[reader] Convertir en fenêtre de lecteur
    }
weavero-menu-window-save-close =
    .label = Enregistrer et fermer la fenêtre
weavero-menu-window-move-to =
    .label = Déplacer la fenêtre vers
weavero-menu-tab-move-to-session =
    .label = Déplacer vers une session
weavero-menu-window-reopen =
    .label = Rouvrir la fenêtre
weavero-menu-window-delete-saved =
    .label = Supprimer la fenêtre enregistrée
weavero-menu-session-unnamed =
    .label = Session
weavero-menu-window-delete-from-session =
    .label = Supprimer la fenêtre de la session
weavero-menu-session-switch =
    .label = Passer à cette session
weavero-menu-session-rename =
    .label = Renommer…
weavero-menu-session-delete =
    .label = Supprimer
weavero-menu-session-rename-current =
    .label = Renommer la session…
weavero-menu-session-sort =
    .label = { $sort ->
        [name] Nom
        [lastUsed] Dernière utilisation
       *[created] Date de création
    }
weavero-menu-default-hint = (par défaut)
weavero-menu-move-target-here =
    .label = { $name }  (ici)
weavero-menu-group-target-window =
    .label = { $where ->
        [group-home] { $name }  (le groupe est ici)
       *[this-window] { $name }  (cette fenêtre)
    }
weavero-menu-move-new-window =
    .label = Nouvelle fenêtre
weavero-menu-group-rename =
    .label = Renommer le groupe…
weavero-menu-group-move-to =
    .label = { $saved ->
        [yes] Ouvrir le groupe dans
       *[no] Déplacer le groupe vers
    }
weavero-menu-group-save-close =
    .label = Enregistrer et fermer le groupe
weavero-menu-group-delete =
    .label = Supprimer le groupe
weavero-menu-tab-remove-from-group =
    .label = { $count ->
        [one] Retirer du groupe d’onglets
        [many] Retirer { $count } onglets du groupe
       *[other] Retirer { $count } onglets du groupe
    }
weavero-menu-groupeditor-move-to =
    .label = Déplacer le groupe vers
weavero-menu-groupeditor-copy-links =
    .label = { $count ->
        [one] Copier { $count } lien du groupe
        [many] Copier les { $count } liens du groupe
       *[other] Copier les { $count } liens du groupe
    }
weavero-menu-groupeditor-save-close =
    .label = Enregistrer et fermer le groupe
weavero-menu-groupeditor-ungroup =
    .label = Dissocier les onglets
weavero-menu-groupeditor-delete =
    .label = Supprimer le groupe
weavero-reader-toolbar-more =
    .label = Plus d’outils
weavero-menu-split-add =
    .label = Ajouter une vue scindée
weavero-menu-split-open =
    .label = Ouvrir en vue scindée
weavero-menu-split-separate =
    .label = Séparer la vue scindée
weavero-menu-split-reverse =
    .label = Inverser les onglets
weavero-menu-split-separate-tabs =
    .label = Séparer les onglets
weavero-menu-split-close-both =
    .label = Fermer les deux onglets
weavero-menu-items-open-split =
    .label = { $type ->
        [pdf] Ouvrir le PDF en vue scindée
        [epub] Ouvrir l’EPUB en vue scindée
        [snapshot] Ouvrir la capture en vue scindée
       *[note] Ouvrir la note en vue scindée
    }
weavero-menu-split-follow =
    .label = Suivre le document sélectionné
weavero-menu-split-keep =
    .label = Garder le document dans un nouvel onglet
weavero-split-follow-open = Ouvrir
    .title = Ouvrir dans le lecteur de Zotero, ici, pour lire et annoter (ou double-cliquez sur l’aperçu)
weavero-split-follow-failed = Aucun aperçu pour ce document. Cliquez sur son onglet pour l’ouvrir.
weavero-menu-lock-tab =
    .label = { $action ->
        [unlock] Déverrouiller l’onglet
       *[lock] Verrouiller l’onglet
    }
weavero-menu-lock-collapse =
    .label = { $collapsed ->
        [yes] Développer l’onglet verrouillé
       *[no] Réduire l’onglet verrouillé
    }
weavero-dock-tab-tip = { $collapsed ->
        [yes] Onglet verrouillé, réduit. Cliquez pour le développer.
       *[no] Onglet verrouillé. Cliquez pour le réduire.
    }
weavero-menu-note-fold-section =
    .label = { $folded ->
        [yes] Déplier la section
       *[no] Replier la section
    }
weavero-menu-note-fold-all =
    .label = Tout replier
weavero-menu-note-unfold-all =
    .label = Tout déplier
weavero-menu-note-heading-link =
    .label = { $kind ->
        [open] Copier le lien zotero://note vers le titre
       *[select] Copier le lien zotero://select vers le titre
    }
weavero-menu-note-heading-link-readonly =
    .label = { $kind ->
        [open] Copier le lien zotero://note vers le titre
       *[select] Copier le lien zotero://select vers le titre
    }
    .tooltiptext = Cette note est en lecture seule, et le titre n’a pas encore d’ancre de lien.
weavero-menu-outline-toggle =
    .label = { $shut ->
        [yes] Développer
       *[no] Réduire
    }
weavero-menu-outline-expand-all =
    .label = Tout développer
weavero-menu-outline-collapse-all =
    .label = Tout réduire
weavero-open-card-foot = Clic pour ouvrir · { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    } : à côté · Maj+clic : nouvelle fenêtre · Clic du milieu : onglet en arrière-plan (une note : au premier plan) · Clic droit pour plus d’options
weavero-open-card-foot-library = Clic : ouvrir dans la bibliothèque · { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    } : à côté · Maj+clic : nouvelle fenêtre · Clic du milieu : onglet en arrière-plan (une note : au premier plan)
weavero-menu-notelink-open-split =
    .label = Ouvrir le lien en vue scindée
weavero-menu-notelink-copy =
    .label = Copier le lien
weavero-menu-notelink-edit =
    .label = Modifier le lien…
weavero-menu-notelink-unlink =
    .label = Délier
weavero-menu-ref-copy-link =
    .label = Copier le lien
weavero-menu-ref-show-in-source =
    .label = Montrer dans la source
weavero-menu-ref-add-related =
    .label = Ajouter comme document connexe
weavero-menu-open-type-in =
    .label = { $type ->
        [pdf] { $where ->
            [window] Ouvrir le PDF dans une nouvelle fenêtre
           *[tab] Ouvrir le PDF dans un nouvel onglet
        }
        [epub] { $where ->
            [window] Ouvrir l’EPUB dans une nouvelle fenêtre
           *[tab] Ouvrir l’EPUB dans un nouvel onglet
        }
        [snapshot] { $where ->
            [window] Ouvrir la capture dans une nouvelle fenêtre
           *[tab] Ouvrir la capture dans un nouvel onglet
        }
        [note] { $where ->
            [window] Ouvrir la note dans une nouvelle fenêtre
           *[tab] Ouvrir la note dans un nouvel onglet
        }
       *[attachment] { $where ->
            [window] Ouvrir la pièce jointe dans une nouvelle fenêtre
           *[tab] Ouvrir la pièce jointe dans un nouvel onglet
        }
    }
weavero-menu-open-annotation-in =
    .label = { $type ->
        [pdf] { $where ->
            [window] Ouvrir dans le PDF, dans une nouvelle fenêtre
           *[tab] Ouvrir dans le PDF, dans un nouvel onglet
        }
        [epub] { $where ->
            [window] Ouvrir dans l’EPUB, dans une nouvelle fenêtre
           *[tab] Ouvrir dans l’EPUB, dans un nouvel onglet
        }
        [snapshot] { $where ->
            [window] Ouvrir dans la capture, dans une nouvelle fenêtre
           *[tab] Ouvrir dans la capture, dans un nouvel onglet
        }
        [note] { $where ->
            [window] Ouvrir dans la note, dans une nouvelle fenêtre
           *[tab] Ouvrir dans la note, dans un nouvel onglet
        }
       *[other] { $where ->
            [window] Ouvrir dans le lecteur, dans une nouvelle fenêtre
           *[tab] Ouvrir dans le lecteur, dans un nouvel onglet
        }
    }
weavero-menu-related-show-file =
    .label = Localiser le fichier
weavero-menu-related-copy-select-link =
    .label = Copier le lien zotero://select
weavero-menu-related-copy-open-link =
    .label = { $target ->
        [external] Copier le lien zotero://open (application externe)
        [note] Copier le lien zotero://note
       *[open] Copier le lien zotero://open
    }
weavero-menu-related-add-related =
    .label = Ajouter un document connexe…
weavero-menu-related-remove-relation =
    .label = Supprimer la relation
weavero-menu-bm-pick-item =
    .label = Choisir un document dans la bibliothèque…
weavero-menu-bm-add-link =
    .label = Ajouter un lien…
weavero-menu-bm-add-bookmark =
    .label = Ajouter un marque-page
weavero-menu-bm-sort-manual =
    .label = Ordre manuel
weavero-menu-bm-sort-name =
    .label = Nom
weavero-menu-bm-sort-date =
    .label = Date d’ajout
weavero-menu-bm-sort-ascending =
    .label = Croissant
weavero-menu-bm-sort-descending =
    .label = Décroissant
weavero-menu-bm-edit =
    .label = Modifier le marque-page…
weavero-menu-bm-reset-name =
    .label = Rétablir le nom par défaut
weavero-menu-bm-delete =
    .label = Supprimer le marque-page
weavero-menu-bm-new-folder =
    .label = Nouveau dossier…
weavero-menu-bm-rename-folder =
    .label = Renommer le dossier…
weavero-menu-bm-new-subfolder =
    .label = Nouveau sous-dossier…
weavero-menu-bm-delete-folder =
    .label = Supprimer le dossier
weavero-menu-bm-collection =
    .label = { $what ->
        [library] { $bookmarked ->
            [yes] Retirer le marque-page de la bibliothèque
           *[no] Ajouter la bibliothèque aux marque-pages
        }
        [session] { $bookmarked ->
            [yes] Retirer le marque-page de la session
           *[no] Ajouter la session aux marque-pages
        }
       *[collection] { $bookmarked ->
            [yes] Retirer le marque-page de la collection
           *[no] Ajouter la collection aux marque-pages
        }
    }
weavero-menu-bm-collections =
    .label = { $what ->
        [library] { $bookmarked ->
            [yes] Retirer les marque-pages des bibliothèques
           *[no] Ajouter les bibliothèques aux marque-pages
        }
       *[collection] { $bookmarked ->
            [yes] Retirer les marque-pages des collections
           *[no] Ajouter les collections aux marque-pages
        }
    }
weavero-menu-bm-bookmark-session =
    .label = Ajouter une session aux marque-pages
weavero-menu-bm-session-current =
    .label = Session actuelle
weavero-menu-items-default-attachment =
    .label = { $marked ->
        [yes] { $glyph }Retirer la pièce jointe par défaut
       *[no] { $glyph }Définir comme pièce jointe par défaut
    }
weavero-menu-section-reset-filters =
    .label = Rétablir les filtres par défaut
weavero-menu-tab-add-to-group =
    .label = { $count ->
        [one] Ajouter l’onglet au groupe
        [many] Ajouter { $count } onglets au groupe
       *[other] Ajouter { $count } onglets au groupe
    }
weavero-menu-tab-open-notes =
    .label = Ouvrir les notes
weavero-menu-tab-move-to-main-window =
    .label = Déplacer vers la fenêtre principale
weavero-menu-group-unnamed-add =
    .label = Groupe sans nom
weavero-menu-group-saved-hint = enregistré
weavero-menu-reader-copy-citation =
    .label = Copier la citation
weavero-menu-reader-copy-bibliography =
    .label = Copier la bibliographie
weavero-menu-hamburger-new-tab =
    .label = Nouvel onglet
weavero-menu-reader-add-selection-outline =
    .label = Ajouter le texte sélectionné à la table des matières
weavero-menu-reader-add-selection-bookmarks =
    .label = Ajouter le texte sélectionné aux marque-pages
weavero-menu-reader-add-position-bookmarks =
    .label = { $scope ->
        [library] Ajouter cette position aux marque-pages de la bibliothèque
       *[document] Ajouter cette position aux marque-pages
    }
weavero-menu-reader-add-page-bookmarks =
    .label = { $scope ->
        [library] Ajouter cette page aux marque-pages de la bibliothèque
       *[document] Ajouter cette page aux marque-pages
    }
weavero-menu-reader-add-position-outline =
    .label = Ajouter cette position à la table des matières…
weavero-menu-reader-page-anchor =
    .label = { $anchor ->
        [bottom] Bas de la page { $page }
       *[top] Haut de la page { $page }
    }
weavero-menu-ctx-open =
    .label = Ouvrir
weavero-menu-ctx-open-new-window =
    .label = Ouvrir dans une nouvelle fenêtre
weavero-menu-ctx-rename =
    .label = Renommer…
weavero-menu-ctx-delete =
    .label = Supprimer
weavero-menu-ctx-edit-region =
    .label = Modifier la zone…
weavero-menu-ctx-select-text =
    .label = Sélectionner du texte…
weavero-menu-ctx-pin-spot =
    .label = Épingler un endroit…
weavero-menu-bm-sort-location =
    .label = Emplacement
weavero-menu-outline-redetect-region =
    .label = Redétecter la zone à partir du titre
weavero-menu-outline-fix-spacing =
    .label = Corriger l’espacement
weavero-menu-outline-spacing-correct =
    .label = L’espacement est correct
weavero-menu-outline-edit-position-pages =
    .label = Modifier la position…
weavero-menu-outline-edit-position =
    .label = Modifier la position
weavero-menu-outline-reset-original =
    .label = Rétablir le nom et la zone d’origine
weavero-menu-outline-not-box =
    .label = Pas un encadré (section)
weavero-menu-outline-mark-box =
    .label = Marquer comme encadré / encart
weavero-menu-outline-delete-entries =
    .label = Supprimer { $count } entrées
weavero-menu-outline-export-pdf =
    .label = Exporter le PDF avec la table des matières…
weavero-menu-outline-delete-weavero =
    .label = Supprimer la table des matières modifiée…
weavero-menu-bm-copy-to-outline =
    .label = { $count ->
        [one] Copier dans la table des matières
        [many] Copier { $count } marque-pages dans la table des matières
       *[other] Copier { $count } marque-pages dans la table des matières
    }
weavero-menu-bm-show-parent =
    .label = Montrer le parent dans la bibliothèque
weavero-menu-maxspan-pair =
    .label = Agrandir sur { $first } + { $second }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
weavero-menu-maxspan-all =
    .label = { $count ->
        [3] Agrandir sur les trois écrans
       *[other] Agrandir sur les { $count } écrans
    }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
weavero-menu-maxspan-range =
    .label = Agrandir de { $first } à { $last }
    .tooltiptext = { $mixed ->
        [yes] { weavero-maxspan-tip-mixed }
       *[no] { weavero-maxspan-tip }
    }
weavero-maxspan-monitor = { $position ->
        [left] gauche
        [middle] milieu
        [right] droite
        [top] haut
        [bottom] bas
       *[number] écran { $number }
    }
weavero-maxspan-tip = La fenêtre remplit ces écrans en laissant la barre des tâches libre. Restaurer, ou un double-clic sur la barre de titre, la remet en place.
weavero-maxspan-tip-mixed = La fenêtre remplit ces écrans en laissant la barre des tâches libre. Restaurer, ou un double-clic sur la barre de titre, la remet en place. Ces écrans utilisent des échelles d’affichage différentes : la fenêtre est dessinée à l’échelle de l’un d’eux.

# ---- Shared words (all interface text into Fluent, 2026-11-19) -----------
weavero-common-cancel = Annuler
weavero-common-save = Enregistrer
weavero-common-close = Fermer
weavero-common-done = Terminé
weavero-common-loading = Chargement…
weavero-common-untitled = (sans titre)
weavero-common-clear-search = Effacer la recherche
weavero-common-alt-click-exclude = Alt+clic pour exclure
weavero-key-ctrl = Ctrl
weavero-key-shift = Maj
weavero-key-alt = Alt
weavero-key-win = Win
weavero-key-left = Gauche
weavero-key-right = Droite
weavero-key-up = Haut
weavero-key-down = Bas
weavero-key-page-up = Page préc.
weavero-key-page-down = Page suiv.
weavero-reader-tip-key = { $words } ({ $key })

# ---- Backlinks and Item Links (backlinks.ts, links.ts) ----
weavero-bl-ref-title = { $kind ->
        [links] { $count ->
            [one] { $count } lien de document
            [many] { $count } liens de document
           *[other] { $count } liens de document
        }
       *[backlinks] { $count ->
            [one] { $count } rétrolien
            [many] { $count } rétroliens
           *[other] { $count } rétroliens
        }
    }
weavero-bl-internal-tip = Lien interne : les deux extrémités sont dans « { $title } »
weavero-bl-page = p. { $page }
weavero-bl-note-pos = { $at ->
        [line] ligne { $value }
        [section] #{ $value }
       *[heading] titre
    }
weavero-bl-att-kind = { $kind ->
        [pdf] PDF
        [epub] EPUB
        [snapshot] capture
        [file] fichier
       *[attachment] pièce jointe
    }
weavero-bl-row-label = { $ref ->
        [citation] { $paged ->
            [yes] Citation de note p. { $page }
           *[no] Citation de note
        }
        [quote] { $paged ->
            [yes] Citation de note, annotation p. { $page }{ $file }
           *[no] Citation de note, annotation{ $file }
        }
       *[link] Lien Zotero
    }
weavero-bl-kind = { $kind ->
        [cite] Citation de note
       *[zotero] Lien Zotero
    }
weavero-bl-action = { $action ->
        [select] Montrer dans la bibliothèque
        [annotation] Ouvrir à l’annotation
        [page] Ouvrir à la page { $page }
       *[open] Ouvrir
    }
weavero-bl-action-open-note = { $at ->
        [line] Ouvrir la note à la ligne { $value }
        [section] Ouvrir la note à la section { $value }
        [heading] Ouvrir la note au titre
       *[none] Ouvrir la note
    }
weavero-bl-action-quote = { $form ->
        [page-cited] annotation p. { $page }, citée p. { $cited }
        [page] annotation p. { $page }
        [cited] annotation, citée p. { $cited }
        [gone] annotation, p. { $page }
       *[plain] annotation
    }
weavero-bl-chip = { $to ->
        [here] → { weavero-bl-note-pos }
        [annotation] → annotation{ $file }
        [annotation-page] → annotation p. { $page }{ $file }
        [note] → note
        [note-pos] → note { weavero-bl-note-pos }
        [attachment-page] → { weavero-bl-att-kind } p. { $page }
       *[attachment] → { weavero-bl-att-kind }
    }
weavero-bl-broken = { $why ->
        [library] Bibliothèque absente de ce profil
       *[item] Document introuvable
    }
weavero-bl-broken-why = { $why ->
        [library] Le lien désigne une bibliothèque de groupe qui n’est pas dans ce profil.
       *[item] Aucun document de la bibliothèque n’a cette clé : il a été supprimé, ou le lien est erroné.
    }
weavero-bl-card-page = Page
weavero-bl-card-comment = commentaire : { $text }
weavero-bl-card-note = Note

# ---- Hover cards (backlinks.ts) ----
weavero-card-side-source = Source
weavero-card-side-target = Cible
weavero-card-side-item = Document
weavero-card-side-related = Connexe
weavero-coll-card-items = { $count ->
        [0] Aucun document
        [one] { $count } document
       *[other] { $count } documents
    }
weavero-coll-card-foot = Cliquer pour la montrer dans la bibliothèque

# ---- Annotation comments (annotation.ts) ----
weavero-ann-comment-popup = Fenêtre contextuelle du commentaire

# ---- Default attachment (attachments.ts) ----
weavero-defatt-legacy-title = Pièces jointes par défaut trouvées
weavero-defatt-legacy-running = { $count ->
        [one] L’extension Default Attachment de PikaPei est active et a { $count } pièce jointe par défaut enregistrée dans Ma bibliothèque.
        [many] L’extension Default Attachment de PikaPei est active et a { $count } pièces jointes par défaut enregistrées dans Ma bibliothèque.
       *[other] L’extension Default Attachment de PikaPei est active et a { $count } pièces jointes par défaut enregistrées dans Ma bibliothèque.
    }
weavero-defatt-legacy-running-offer = Weavero peut faire de même, aussi pour les liens et les notes, avec son propre marqueur.
weavero-defatt-legacy-leftover = { $count ->
        [one] { $count } pièce jointe par défaut trouvée dans Ma bibliothèque, laissée par l’extension Default Attachment de PikaPei, qui n’est pas active.
        [many] { $count } pièces jointes par défaut trouvées dans Ma bibliothèque, laissées par l’extension Default Attachment de PikaPei, qui n’est pas active.
       *[other] { $count } pièces jointes par défaut trouvées dans Ma bibliothèque, laissées par l’extension Default Attachment de PikaPei, qui n’est pas active.
    }
weavero-defatt-legacy-leftover-offer = Weavero peut les reprendre et stocker chacune sous forme d’un marqueur qui lui est propre, ou les laisser telles quelles.
weavero-defatt-legacy-question = Que voulez-vous faire ?
weavero-defatt-legacy-import = Importer dans Weavero
weavero-defatt-legacy-skip = Ne pas importer
weavero-defatt-legacy-keep = Continuer à utiliser l’extension Default Attachment
weavero-defatt-result-title = Pièces jointes par défaut
weavero-defatt-imported = { $count ->
        [one] { $count } choix importé sous forme du marqueur { $tag }.
        [many] { $count } choix importés sous forme du marqueur { $tag }.
       *[other] { $count } choix importés sous forme du marqueur { $tag }.
    }
weavero-defatt-imported-note = Les données de l’extension Default Attachment n’ont pas été modifiées. Comment les supprimer à la main : https://mjthoraval.github.io/Weavero/features/default-attachment
weavero-defatt-other-off = La fonctionnalité de pièce jointe par défaut de Weavero est maintenant désactivée.
weavero-defatt-other-keeps = L’extension Default Attachment continue de fonctionner exactement comme avant ; Weavero n’a modifié aucune de ses données.
weavero-defatt-other-back = Vous pouvez réactiver la version de Weavero dans Paramètres → Weavero → Liens et fichiers → Fichiers et pièces jointes.
weavero-defatt-skipped = Les données de l’extension Default Attachment ont été laissées telles quelles.
weavero-defatt-skipped-hint = Définissez une pièce jointe par défaut à tout moment par un clic droit sur un élément enfant.

# ---- Split view (tab-split.ts) ----
weavero-split-splitter-label = Redimensionner les onglets de la vue scindée
weavero-split-footer-more =
    .title = Vue scindée
    .aria-label = Menu de la vue scindée
weavero-split-picker-title = Ajouter une vue scindée
weavero-split-picker-desc = Choisissez un onglet à afficher à côté de celui-ci.
weavero-split-picker-search = Rechercher dans les onglets ouverts
weavero-split-picker-empty = Aucun autre onglet ouvert.
weavero-split-tab-tip = { $side ->
        [left] { $label }, vue scindée à gauche
       *[right] { $label }, vue scindée à droite
    }

# ---- Settings pane, written by its script (prefs/index.ts) ----
weavero-pref-section-toggle = Réduire ou développer cette section
weavero-pref-outline-key-none = Aucun
weavero-pref-outline-key-press = Appuyez sur les touches…
weavero-pref-outline-key-esc-hint = Échap pour annuler
weavero-pref-outline-key-taken = { $keys } est déjà utilisé par { $owner }.
weavero-pref-outline-key-saved = Enregistré.
weavero-pref-outline-key-removed = Supprimé.

# ---- misc (index.ts, pane.ts) ----
weavero-notice-label = Weavero
weavero-notice-name = Ajouté par Weavero
weavero-dialog-title = Weavero
weavero-misc-toast-dismiss = Cliquez pour fermer
weavero-misc-link-toast-title = Lien rompu
weavero-misc-link-group-no-access = Ce lien pointe vers une bibliothèque de groupe à laquelle vous n’avez pas accès (groupe n° { $group }).
weavero-misc-link-group-unresolved = Ce lien pointe vers une bibliothèque de groupe qui n’a pas pu être résolue.
weavero-misc-link-collection-missing = La collection liée n’existe plus (clé { $key }).
weavero-misc-link-collection-trashed = La collection liée est dans la corbeille (clé { $key }).
weavero-misc-link-search-missing = La recherche enregistrée liée n’existe plus (clé { $key }).
weavero-misc-link-scope-collection-missing = La collection de ce lien n’existe plus (clé { $key }) — sélection du ou des documents sans elle.
weavero-misc-link-scope-collection-trashed = La collection de ce lien est dans la corbeille (clé { $key }) — sélection du ou des documents sans elle.
weavero-misc-link-scope-search-missing = La recherche enregistrée de ce lien n’existe plus (clé { $key }) — sélection du ou des documents sans elle.
weavero-misc-link-items-missing-all = Aucun des { $count } documents liés n’existe plus ({ $keys }).
weavero-misc-link-item-missing = Le document lié n’existe plus (clé { $key }).
weavero-misc-link-items-missing-some = { $count } des { $total } documents liés n’existent plus ({ $keys }) — les autres ont été sélectionnés.
weavero-misc-link-items-trashed = { $count } des documents liés sont dans la corbeille ({ $keys }).
weavero-misc-link-item-trashed = Le document lié est dans la corbeille (clé { $key }).
weavero-misc-link-file-missing = Le fichier vers lequel pointe ce lien n’existe plus (clé { $key }).
weavero-misc-link-file-trashed = La pièce jointe du fichier lié est dans la corbeille (clé { $key }) — ouverte quand même.
weavero-misc-link-note-missing = La note vers laquelle pointe ce lien n’existe plus (clé { $key }).
weavero-misc-link-note-trashed = La note liée est dans la corbeille (clé { $key }) — ouverte quand même.
weavero-misc-link-refused-zotero = Ce type de lien Zotero ne s’ouvre pas depuis une note ou un commentaire : { $url }
weavero-misc-link-refused-remote-file = Un lien vers un fichier situé sur un autre ordinateur ({ $host }) n’a pas été ouvert.
weavero-misc-open-remote-file-title = Ouvrir un fichier situé sur un autre ordinateur ?
weavero-misc-open-remote-file-message = Ce lien mène à un autre ordinateur, « { $host } » :

    { $target }

    L’ouvrir établit une connexion avec cet ordinateur. Ne l’ouvrez que si vous êtes sûr de la provenance du lien. Weavero ne redemandera pas pour ce lien.
weavero-misc-open-remote-file-button = Ouvrir
weavero-misc-open-local-file-title = Ouvrir un fichier situé sur cet ordinateur ?
weavero-misc-open-local-file-message = Ce lien ouvre un fichier situé sur cet ordinateur :

    { $target }

    Il s’ouvrira dans l’application que votre ordinateur utilise pour ce type de fichier. Ne l’ouvrez que si vous êtes sûr de la provenance du lien. Weavero ne redemandera pas pour ce lien.
weavero-misc-open-local-file-button = Ouvrir
weavero-misc-open-app-link-title = Ouvrir un lien dans une autre application ?
weavero-misc-open-app-link-from-group = Ce lien provient de la bibliothèque de groupe « { $library } » :
weavero-misc-open-app-link-from-feed = Ce lien provient du flux « { $library } » :
weavero-misc-open-app-link-from-unknown = Weavero ne peut pas déterminer de quelle bibliothèque provient ce lien :
weavero-misc-open-app-link-readable = Plus lisible : { $link }
weavero-misc-open-app-link-with = Il s’ouvrira dans { $app }.
weavero-misc-open-app-link-with-default = Il s’ouvrira dans l’application que votre ordinateur utilise pour les liens « { $scheme } ».
weavero-misc-open-app-link-trust = Ne l’ouvrez que si vous êtes sûr de la provenance du lien. Weavero ne redemandera pas pour ce lien.
weavero-misc-open-app-link-button = Ouvrir
weavero-misc-link-local-file-not-opened = « { $name } » n’a pas été ouvert.
weavero-misc-link-local-file-missing = « { $name } » n’a pas été ouvert : ce fichier n’existe pas sur cet ordinateur.
weavero-misc-link-local-file-failed = « { $name } » n’a pas pu être ouvert.
weavero-misc-item-gone = Ce document n’est plus dans vos bibliothèques.
weavero-misc-reference-not-found = Cette référence est introuvable dans le PDF.
weavero-misc-link-refused-title = Lien non ouvert
weavero-misc-link-refused-runnable = « { $name } » n’a pas été ouvert : les fichiers de ce type peuvent exécuter des programmes sur votre ordinateur.
weavero-misc-open-external-title = Ouvrir dans une autre application ?
weavero-misc-open-external-message = Zotero ne peut pas afficher « { $name } » : il s’ouvrirait dans l’application que votre ordinateur utilise pour ce type de fichier. Ne l’ouvrez que si vous êtes sûr de sa provenance.
weavero-misc-open-external-button = Ouvrir
weavero-misc-reader-window = { $number ->
        [1] Fenêtre de lecteur
       *[other] Fenêtre de lecteur { $number }
    }
weavero-misc-update-installed = Actuellement installé : Zotero { $version }
weavero-misc-update-other-instance = Un autre Zotero de cette installation est ouvert (un autre profil ou un autre utilisateur). Zotero attend sa fermeture pour rechercher et installer les mises à jour.

# ---- count (count-popups.ts, index.ts, pane.ts) ----
weavero-count-related = { $count } connexes
weavero-count-title-tags = { $count ->
        [one] { $count } marqueur
        [many] { $count } marqueurs
       *[other] { $count } marqueurs
    }
weavero-count-title-manual-tags = { $count ->
        [one] { $count } marqueur manuel
        [many] { $count } marqueurs manuels
       *[other] { $count } marqueurs manuels
    }
weavero-count-title-auto-tags = { $count ->
        [one] { $count } marqueur automatique
        [many] { $count } marqueurs automatiques
       *[other] { $count } marqueurs automatiques
    }
weavero-count-title-backlinks = { $count ->
        [one] { $count } rétrolien
        [many] { $count } rétroliens
       *[other] { $count } rétroliens
    }
weavero-count-title-item-links = { $count ->
        [one] { $count } lien de document
        [many] { $count } liens de document
       *[other] { $count } liens de document
    }
weavero-count-title-ext-links = { $count ->
        [one] { $count } lien externe
        [many] { $count } liens externes
       *[other] { $count } liens externes
    }
weavero-count-this-item = Ce document
weavero-count-page = p. { $page }
weavero-count-tag-filter-tip = Filtrer la liste par ce marqueur
weavero-count-empty = Plus rien ici.

# ---- scope (pane-scope.ts) ----
weavero-scope-toggle-hint = { $state ->
        [only] Seuls ceux-ci sont affichés · cliquer à nouveau : tout afficher
        [hidden] Ceux-ci sont masqués · clic : les afficher
       *[off] Clic : n’afficher que ceux-ci · Alt+clic : masquer ceux-ci
    }
weavero-type-row-more = Plus
weavero-type-row-more-tip = Tous les types, avec leur nombre
weavero-type-row-all = Tous les types
weavero-type-row-add = { $platform ->
        [mac] ⌘-clic
       *[other] Ctrl+clic
    } : afficher aussi celui-ci, ou le retirer
weavero-type-row-box = Un clic sur sa case fait de même
weavero-type-row-todo-tip = Ce qui manque, et dans combien d’articles
weavero-scope-count-own = { $prep ->
        [in] Dans ce document : { $count }
        [to] Vers ce document : { $count }
       *[on] Sur ce document : { $count }
    }
weavero-scope-count-att = { $prep ->
        [in] Dans ses pièces jointes : { $count }
        [to] Vers ses pièces jointes : { $count }
       *[on] Sur ses pièces jointes : { $count }
    }
weavero-scope-count-note = { $prep ->
        [in] Dans ses notes : { $count }
        [to] Vers ses notes : { $count }
       *[on] Sur ses notes : { $count }
    }
weavero-scope-count-ann = { $prep ->
        [in] Dans ses annotations : { $count }
        [to] Vers ses annotations : { $count }
       *[on] Sur ses annotations : { $count }
    }
weavero-scope-count-zotero-links = Liens Zotero : { $count }
weavero-scope-count-note-citations = Citations de note : { $count }
weavero-scope-count-internal = { $what ->
        [backlinks] Rétroliens internes : { $count } sur { $total } (les deux extrémités dans le même document)
       *[links] Liens internes : { $count } sur { $total } (les deux extrémités dans le même document)
    }
weavero-scope-count-broken = Liens rompus : { $count } (le document a disparu, ou sa bibliothèque de groupe n’est pas dans ce profil)

# ---- hid (pane.ts, hidden collections) ----
weavero-hid-hide = Masquer
weavero-hid-section = { $section ->
        [feeds] Flux
       *[groups] Bibliothèques de groupe
    }
weavero-hid-dot-collections = { $count ->
        [one] { $count } collection ou recherche enregistrée masquée
        [many] { $count } collections ou recherches enregistrées masquées
       *[other] { $count } collections ou recherches enregistrées masquées
    }
weavero-hid-dot-groups = { $count ->
        [one] { $count } bibliothèque de groupe masquée
        [many] { $count } bibliothèques de groupe masquées
       *[other] { $count } bibliothèques de groupe masquées
    }
weavero-hid-dot-libraries = { $count ->
        [one] { $count } bibliothèque masquée
        [many] { $count } bibliothèques masquées
       *[other] { $count } bibliothèques masquées
    }
weavero-hid-dot-feeds = { $count ->
        [one] { $count } flux masqué
        [many] { $count } flux masqués
       *[other] { $count } flux masqués
    }
weavero-hid-dot-section = la section { $section }
weavero-hid-dot-here = Dans cette fenêtre : { $list }
weavero-hid-dot-everywhere = Masqués dans toutes les fenêtres (paramètre de Zotero) : { $count }
weavero-hid-dot-tip = { $list } — clic droit pour afficher
weavero-hid-mgr-title = Gestionnaire des collections et bibliothèques
weavero-hid-mgr-title-window = Gestionnaire des collections et bibliothèques — { $window }
weavero-hid-mgr-filter = Filtrer les collections
weavero-hid-mgr-shown = Affichés
weavero-hid-mgr-hidden = Masqués
weavero-hid-mgr-hide-button = Masquer →
weavero-hid-mgr-show-button = ← Afficher
weavero-hid-mgr-show-all-button = ← Tout afficher
weavero-hid-mgr-show-all-tip = Afficher tout ce qui est masqué dans cette fenêtre (et ce que masque le paramètre propre de Zotero)
weavero-hid-mgr-empty = Rien de masqué
weavero-hid-mgr-why-groups-section = La section Bibliothèques de groupe ne peut être masquée que si Ma bibliothèque est affichée
weavero-hid-mgr-why-last-library = La dernière bibliothèque affichée ne peut pas être masquée : affichez d’abord une autre bibliothèque
weavero-hid-mgr-why-heading-hide = Un titre : sélectionnez les bibliothèques en dessous pour les masquer
weavero-hid-mgr-why-heading-show = Un titre : sélectionnez les bibliothèques masquées en dessous pour les afficher
weavero-hid-mgr-why-not-hidden = Non masqué : affiché ici pour les entrées masquées qu’il contient
weavero-hid-mgr-hint-groups-section = Masqué avec la section Bibliothèques de groupe : Afficher rétablit la section
weavero-hid-mgr-hint-feeds-section = Masqué avec la section Flux : Afficher rétablit la section
weavero-hid-mgr-hint-library = Masqué avec sa bibliothèque : Afficher rétablit la bibliothèque
weavero-hid-mgr-hint-parent = Masqué avec sa collection parente : Afficher rétablit le parent
weavero-hid-mgr-global-tip = Masqué dans toutes les fenêtres par le paramètre propre de Zotero : Afficher le rétablit partout
weavero-hid-mgr-all-windows = (toutes les fenêtres)

# ---- pane (pane.ts) ----
weavero-pane-open-in-new-main-window = Nouvelle fenêtre principale
weavero-pane-open-in-new-group-window = Un nouveau groupe dans une nouvelle fenêtre principale
weavero-pane-toggle-collections = Masquer/afficher le panneau des collections
weavero-pane-tags-handle-expand = Développer le sélecteur de marqueurs
weavero-pane-tags-handle-expand-tag = Développer le sélecteur de marqueurs (la liste est filtrée par le marqueur « { $tag } »)
weavero-pane-tags-handle-expand-tags = Développer le sélecteur de marqueurs (la liste est filtrée par { $count } marqueurs)
weavero-pane-tags-handle-collapse = Réduire le sélecteur de marqueurs (faire glisser pour redimensionner)
weavero-pane-added-by = Ajouté par { $name }
weavero-pane-url-menu-copy-link = Copier le lien
weavero-pane-url-menu-open-split = Ouvrir le lien en vue scindée
weavero-pane-related-card-foot = Clic : montrer dans la bibliothèque · Clic droit pour plus d’options

# ---- col (pane.ts, items-list columns) ----
weavero-col-annotations = Annotations
weavero-col-tags = Marqueurs
weavero-col-related = Connexe
weavero-col-backlinks = Rétroliens
weavero-col-item-links = Liens de document
weavero-col-ext-links = Liens externes

# ---- pm (pane.ts, Plugins Manager) ----
weavero-pm-window-title = Gestionnaire d’extensions
weavero-pm-search-placeholder = Rechercher dans les extensions installées  ({ $shortcut })
weavero-pm-search-clear = Effacer
weavero-pm-time-unknown = inconnue
weavero-pm-time-just-now = à l’instant
weavero-pm-time-minutes = il y a { $count } min
weavero-pm-time-hours = { $count ->
        [one] il y a { $count } heure
        [many] il y a { $count } heures
       *[other] il y a { $count } heures
    }
weavero-pm-time-days = { $count ->
        [one] il y a { $count } jour
        [many] il y a { $count } jours
       *[other] il y a { $count } jours
    }
weavero-pm-card-meta = v{ $version } · mise à jour : { $when }
weavero-pm-recent-frame-tip = Période couverte par Mises à jour récentes
weavero-pm-recent-frame = { $days ->
        [0] Tout
        [one] Dernier jour
        [many] { $days } derniers jours
       *[other] { $days } derniers jours
    }
weavero-pm-recent-frame-default = { $frame } (par défaut)
weavero-pm-recent-heading = Mises à jour récentes

# ---- Items-list filter: toolbar, chip bar, rows (filter.ts) ----
weavero-filter-tb-button-tip = Filtrer les documents
weavero-filter-chevron-revealed-tip = Tous les enfants de ce conteneur sont affichés. Cliquez pour réappliquer le filtre.
weavero-filter-chevron-hidden-tip = { $count ->
        [one] { $count } autre élément masqué par le filtre. Cliquez pour l’afficher.
        [many] { $count } autres éléments masqués par le filtre. Cliquez pour les afficher.
       *[other] { $count } autres éléments masqués par le filtre. Cliquez pour les afficher.
    }
weavero-filter-added-by-tip = Ajouté par { $name }
weavero-filter-chip-order = { $field } { $op } { $value }
weavero-filter-chip-op-is = est
weavero-filter-chip-op-is-not = n’est pas
weavero-filter-chip-op-includes = inclut
weavero-filter-chip-op-includes-all = inclut tous
weavero-filter-chip-op-includes-any = inclut l’un de
weavero-filter-chip-op-excludes-any = exclut
weavero-filter-chip-op-has = a
weavero-filter-chip-op-has-none-of = n’a aucun de
weavero-filter-chip-op-has-any-of = a l’un de
weavero-filter-chip-op-has-no = sans
weavero-filter-chip-source-embedded = Intégrée au PDF
weavero-filter-chip-source-zotero = Créée dans Zotero
weavero-filter-chip-tip = Cliquez pour modifier — ouvre la fenêtre de filtres sur ce groupe.
weavero-filter-chip-remove-tip = Retirer le filtre
weavero-filter-bar-or = OU
weavero-filter-bar-add = + Filtre
weavero-filter-bar-add-tip = Ajouter un filtre au groupe courant (ET avec les pastilles existantes de ce groupe).
weavero-filter-bar-add-group = + Groupe OU
weavero-filter-bar-add-group-tip = Commencer un nouveau groupe OU — ses filtres sont combinés par ET, et les résultats du groupe s’ajoutent à ceux des autres (union).
weavero-filter-bar-clear-all = Tout effacer
weavero-filter-bar-clear-all-tip = Retirer tous les filtres actifs et revenir à un seul groupe vide.
weavero-filter-dim-annotation-color = Couleur d’annotation
weavero-filter-dim-annotation-type = Type d’annotation
weavero-filter-dim-has-comment = A un commentaire
weavero-filter-dim-annotation-source = Source de l’annotation
weavero-filter-dim-tag = Marqueur
weavero-filter-dim-author = Auteur
weavero-filter-dim-item-type = Type de document
weavero-filter-dim-attachment-file-type = Type de fichier joint
weavero-filter-dim-added-by = Ajouté par
weavero-filter-dim-has-related = A des documents connexes
weavero-filter-dim-has-external-link = A un lien externe
weavero-filter-dim-has-item-links = A des liens de document
weavero-filter-dim-has-bookmarks = A des marque-pages
weavero-filter-dim-has-backlinks = A des rétroliens
weavero-filter-dim-has-tag = A un marqueur
weavero-filter-dim-item-note = Note de document
weavero-filter-dim-standalone-note = Note indépendante
weavero-filter-dim-standalone-attachment = Pièce jointe indépendante
weavero-filter-dim-has-abstract = A un résumé
weavero-filter-dim-has-doi = A un DOI
weavero-filter-dim-has-pmid = A un PMID
weavero-filter-dim-has-pmcid = A un PMCID
weavero-filter-dim-retracted = Rétracté
weavero-filter-dim-has-url = A une URL
weavero-filter-dim-has-attachment = A une pièce jointe
weavero-filter-dim-item-files = Document
weavero-filter-dim-has-annotations = A des annotations
weavero-filter-dim-has-outline = A une table des matières modifiée
weavero-filter-dim-has-embedded-annotations = A des annotations intégrées
weavero-filter-dim-publication = Publication
weavero-filter-dim-read-status = Statut de lecture
weavero-filter-dim-in-other-library = Dans plusieurs bibliothèques
weavero-filter-color-yellow = Jaune
weavero-filter-color-red = Rouge
weavero-filter-color-green = Vert
weavero-filter-color-blue = Bleu
weavero-filter-color-purple = Violet
weavero-filter-color-magenta = Magenta
weavero-filter-color-orange = Orange
weavero-filter-color-gray = Gris
weavero-filter-color-black = Noir
weavero-filter-ann-type-highlight = Surlignage
weavero-filter-ann-type-underline = Soulignement
weavero-filter-ann-type-note = Note
weavero-filter-ann-type-image = Image
weavero-filter-ann-type-ink = Annotation manuscrite
weavero-filter-ann-type-text = Texte
weavero-filter-file-type-snapshot = Capture
weavero-filter-file-type-image = Image
weavero-filter-file-type-video = Vidéo
weavero-filter-file-type-web-link = Lien Web
weavero-filter-file-type-linked-file = Fichier lié
weavero-filter-file-type-other-file = Autre fichier
weavero-filter-file-type-pdf-tip = PDF — pièces jointes PDF. Alt+clic : pièces jointes de tout autre type. Pour les documents sans PDF, utiliser la ligne sous le trombone.
weavero-filter-read-status-none = Sans statut
weavero-filter-read-status-tip = { $status }

# ---- Collection set (filter.ts): several collections selected ----
weavero-filter-collset-header = { $header } — { $mode ->
        [all] dans toutes
       *[not-all] pas dans toutes
    }
weavero-filter-collset-tip-all = { $kind ->
        [collections] Documents présents dans TOUTES les collections sélectionnées — cliquez pour tout afficher à nouveau (union)
        [searches] Documents présents dans TOUTES les recherches enregistrées sélectionnées — cliquez pour tout afficher à nouveau (union)
       *[sources] Documents présents dans TOUTES les sources sélectionnées — cliquez pour tout afficher à nouveau (union)
    }
weavero-filter-collset-tip-not-all = { $kind ->
        [collections] Documents présents dans certaines collections sélectionnées mais PAS dans toutes — cliquez pour tout afficher à nouveau (union)
        [searches] Documents présents dans certaines recherches enregistrées sélectionnées mais PAS dans toutes — cliquez pour tout afficher à nouveau (union)
       *[sources] Documents présents dans certaines sources sélectionnées mais PAS dans toutes — cliquez pour tout afficher à nouveau (union)
    }
weavero-filter-collset-tip-off = { $kind ->
        [collections] N’afficher que les documents présents dans TOUTES les collections sélectionnées (intersection). Alt+clic : documents présents dans certaines mais pas toutes.
        [searches] N’afficher que les documents présents dans TOUTES les recherches enregistrées sélectionnées (intersection). Alt+clic : documents présents dans certaines mais pas toutes.
       *[sources] N’afficher que les documents présents dans TOUTES les sources sélectionnées (intersection). Alt+clic : documents présents dans certaines mais pas toutes.
    }
weavero-filter-collset-tip-counts = Dans toutes : { $all ->
        [one] { $all } document
        [many] { $all } documents
       *[other] { $all } documents
    } · dans certaines mais pas toutes : { $some ->
        [one] { $some } document
        [many] { $some } documents
       *[other] { $some } documents
    }

# ---- Filter popup (filter.ts) ----
weavero-filter-popup-title = Filtrer la bibliothèque
weavero-filter-popup-clear = Effacer
weavero-filter-popup-clear-tip = Effacer tous les filtres (garder cette fenêtre ouverte)
weavero-filter-popup-clear-aria = Effacer tous les filtres
weavero-filter-popup-clear-close = Effacer et fermer
weavero-filter-kind-parent = Parent
weavero-filter-kind-attachment = Pièce jointe
weavero-filter-kind-note = Note
weavero-filter-kind-annotation = Annotation
weavero-filter-kind-standalone-note-text = Texte des notes indépendantes
weavero-filter-kind-item-note-text = Texte des notes de document
weavero-filter-kind-annotation-comment = Commentaire d’annotation
weavero-filter-seltarget-label = Cible de sélection :
weavero-filter-seltarget-tip = Les types de lignes que Ctrl+A sélectionne (les lignes hors cible sont estompées). Laissez vide pour le choix automatique : tous les types — ou seulement celui ou ceux que visent vos filtres actifs (filtres d’annotation → annotations ; filtres de type de document → documents ; les deux → les deux). Cliquez sur un type pour imposer votre choix.
weavero-filter-seltarget-parent-tip = Les documents ordinaires seront sélectionnables avec Ctrl+A.
weavero-filter-seltarget-attachment-tip = Les lignes de pièces jointes (indépendantes comprises) seront sélectionnables avec Ctrl+A.
weavero-filter-seltarget-note-tip = Les notes (indépendantes et notes de document) seront sélectionnables avec Ctrl+A.
weavero-filter-seltarget-annotation-tip = Les lignes d’annotation seront sélectionnables avec Ctrl+A.
weavero-filter-seltarget-auto-tip = { $tip }  •  Auto : vos filtres actifs ne visent que ce type, c’est donc lui que Ctrl+A sélectionne. Cliquez sur un type pour le choisir vous-même.
weavero-filter-show-nonmatching-annotations = Afficher les annotations qui ne correspondent pas
weavero-filter-show-nonmatching-annotations-tip = Reflète « Masquer les annotations qui ne correspondent pas » de Zotero (menu Affichage). Désactivé, seules les annotations qui correspondent à la recherche ou au filtre courant apparaissent sous les fichiers trouvés.
weavero-filter-show-nonmatching-attachments = Afficher les pièces jointes qui ne correspondent pas
weavero-filter-show-nonmatching-attachments-tip = Désactivé, seules les pièces jointes qui correspondent à la recherche ou au filtre courant apparaissent sous les parents trouvés. Les pièces jointes masquées emportent leurs annotations avec elles.
weavero-filter-mode-trigger-tip = Choisir ce qu’il faut filtrer
weavero-filter-tag-empty-all = Aucun marqueur dans cette bibliothèque
weavero-filter-tag-empty-match = Aucun marqueur correspondant
weavero-filter-publication-empty-all = Aucune publication dans cette bibliothèque
weavero-filter-publication-empty-match = Aucune publication correspondante
weavero-filter-author-empty-all = Aucun auteur d’annotation dans cette bibliothèque
weavero-filter-author-empty-match = Aucun auteur correspondant
weavero-filter-added-by-empty-all = Aucun créateur enregistré dans cette bibliothèque
weavero-filter-added-by-empty-match = Aucun utilisateur correspondant
weavero-filter-collection-empty-all = Aucune collection dans cette bibliothèque
weavero-filter-collection-empty-match = Aucune collection correspondante
weavero-filter-saved-search-empty-all = Aucune recherche enregistrée dans cette bibliothèque
weavero-filter-saved-search-empty-match = Aucune recherche enregistrée correspondante
weavero-filter-suggest-more = +{ $count } autres
weavero-filter-collection-collapse = Réduire
weavero-filter-collection-expand = Développer
weavero-filter-pill-tip = { $exclude ->
        [yes] Sauf { $kind } : { $value }
       *[no] { $kind } : { $value }
    }
weavero-filter-pill-kind = { $exclude ->
        [yes] Sauf { $kind } :
       *[no] { $kind } :
    }
weavero-filter-pill-remove = Retirer
weavero-filter-tag-scope-tip = Choisir à quelles catégories le filtre Marqueur s’applique — documents parents, pièces jointes, notes, annotations (commun avec A un marqueur).
weavero-filter-line-all-of = Tous
weavero-filter-line-any-publication = Une publication parmi
weavero-filter-line-any-added-by = Ajouté par l’un de
weavero-filter-itype-trigger = Type de document
weavero-filter-itype-trigger-tip = Type de document — cliquez pour choisir
weavero-filter-itype-not = Sauf { $type }
weavero-filter-itype-empty = Aucun type de document disponible
weavero-filter-itype-mru-tip = { $type } — utilisé récemment.
weavero-filter-qs-scope-tip = Restreindre la recherche rapide à : — choisissez quels types de lignes la recherche rapide de la barre d’outils peut faire apparaître dans les résultats. Tout coché (par défaut) signifie aucune restriction.
weavero-filter-qs-scope-aria = Restreindre la recherche rapide à
weavero-filter-scope-apply-to = Appliquer à
weavero-filter-scope-arrow-tip = Choisir à quelles catégories ce filtre s’applique — documents parents, pièces jointes, notes, annotations
weavero-filter-has-tag-tip = A un marqueur — documents portant au moins un marqueur. ▾ pour restreindre par type de ligne.
weavero-filter-has-related-tip = A des documents connexes — documents avec au moins une relation vers un document connexe. ▾ pour restreindre par type de ligne.
weavero-filter-has-external-link-tip = A un lien externe — documents dont le commentaire d’annotation ou le texte de note contient un lien qui sort de Zotero (https://, mailto:, liens d’application). Un lien zotero:// relève de A des liens de document. ▾ pour choisir le ou les textes à analyser.
weavero-filter-has-item-links-tip = A des liens de document — documents dont les notes ou les commentaires d’annotation pointent vers un autre document Zotero (liens Zotero et citations de note), sur le document, une note ou une annotation. Une simple URL web relève de A un lien externe. ▾ pour choisir où le lien est écrit.
weavero-filter-has-backlinks-tip = A des rétroliens — documents vers lesquels pointe un autre commentaire d’annotation ou une autre note (liens Zotero et citations de note), sur le document, un enfant ou une annotation. ▾ pour choisir ce qui est lié : le document, ses pièces jointes, ses notes ou ses annotations.
weavero-filter-in-other-library-tip = Dans plusieurs bibliothèques — documents ordinaires qui appartiennent aussi à une autre bibliothèque (une copie liée existe, par exemple glissée vers ou depuis un groupe). La section Bibliothèques et collections du panneau du document indique lesquelles.
weavero-filter-retracted-tip = Rétracté — documents ordinaires que Zotero marque comme rétractés (avis de rétractation rouge dans le panneau du document), dans la collection ou la recherche courante.
weavero-filter-has-doi-tip = A un DOI — documents ordinaires ayant un DOI.
weavero-filter-has-pmid-tip = A un PMID — documents ordinaires ayant un PMID (champ ou Extra).
weavero-filter-has-pmcid-tip = A un PMCID — documents ordinaires ayant un PMCID (champ ou Extra).
weavero-filter-has-url-tip = A une URL — documents ordinaires ayant un champ URL.
weavero-filter-has-abstract-tip = A un résumé — documents ordinaires ayant un résumé non vide.
weavero-filter-has-attachment-tip = A une pièce jointe — documents ordinaires ayant au moins une pièce jointe (PDF, EPUB, capture, etc.). À distinguer de Note de document — les notes de document sont aussi des lignes de niveau pièce jointe mais ont leur propre vignette dans le groupe Pièce jointe.
weavero-filter-itemhas-label = Le document a :
weavero-filter-itemhas-label-tip = Clic : le document a l’un de ces fichiers. Alt+clic : le document n’a aucun de ces fichiers.
weavero-filter-itemhas-show-tip = Afficher la ligne qui filtre par types de fichiers d’un document
weavero-filter-itemhas-hide-tip = Masquer cette ligne
weavero-filter-itemhas-on-tip = Actif : { $filters }. Cliquer pour afficher la ligne.
weavero-filter-itemhas-pdf-tip = PDF — documents ayant au moins un fichier PDF. Alt+clic : documents sans fichier PDF.
weavero-filter-itemhas-epub-tip = EPUB — documents ayant au moins un fichier EPUB. Alt+clic : documents sans fichier EPUB.
weavero-filter-itemhas-snapshot-tip = Capture — documents ayant au moins une capture. Alt+clic : documents sans capture.
weavero-filter-itemhas-image-tip = Image — documents ayant au moins un fichier image. Alt+clic : documents sans fichier image.
weavero-filter-itemhas-video-tip = Vidéo — documents ayant au moins un fichier vidéo. Alt+clic : documents sans fichier vidéo.
weavero-filter-itemhas-other-tip = Autre fichier — documents ayant au moins un fichier d’un autre type. Alt+clic : documents sans fichier d’un autre type.
weavero-filter-linked-file-tip = Fichier lié — pièces jointes stockées sous forme de liens vers des fichiers externes (tout type de contenu).
weavero-filter-standalone-attachment-tip = Pièce jointe indépendante — n’afficher que les pièces jointes de premier niveau (sans parent).
weavero-filter-has-bookmarks-tip = A des marque-pages — documents dont la ou les pièces jointes ont des marque-pages de lecteur enregistrés.
weavero-filter-has-annotations-tip = A des annotations — pièces jointes de fichier ayant au moins une annotation.
weavero-filter-has-embedded-annotations-tip = A des annotations intégrées — pièces jointes de fichier portant au moins une annotation intégrée au PDF par un lecteur externe.
weavero-filter-has-outline-tip = A une table des matières modifiée — pièces jointes avec une table des matières que vous avez modifiée dans l’onglet Table des matières du lecteur (entrées renommées, vos propres ajouts). PAS la table des matières intégrée ou extraite du document : celle-ci ne peut être connue qu’en ouvrant chaque fichier.
weavero-filter-has-comment-tip = A un commentaire — annotations dont le commentaire n’est pas vide.
weavero-filter-annotation-source-tip = Source de l’annotation — intégrée au PDF par un lecteur externe (importée à la première ouverture du fichier par Zotero). Alt+clic : créée dans le lecteur de Zotero.
weavero-filter-standalone-note-tip = Note indépendante — n’afficher que les notes de premier niveau (sans parent). Avec Note de document : l’un ou l’autre type de note (OU).
weavero-filter-item-note-tip = Note de document — n’afficher que les notes rattachées à un document ordinaire. Avec Note indépendante : l’un ou l’autre type de note (OU).

# ---- Item count breakdown in the item pane (filter.ts) ----
weavero-filter-count-top-level = Premier niveau
weavero-filter-count-children = Enfants
weavero-filter-count-annotations = Annotations
weavero-filter-count-unread = Non lus
weavero-filter-count-read = Lus
weavero-filter-count-match = Correspondances
weavero-filter-count-context = Contexte
weavero-filter-count-rows = Lignes
weavero-filter-count-narrowed = restreint par { $sources }
weavero-filter-count-source = { $source ->
        [filter] filtre
        [quick] recherche rapide
       *[advanced] recherche avancée
    }

# ---- Filter popup search box menu (filter.ts) ----
weavero-menu-filter-mode-tag =
    .label = Marqueur
weavero-menu-filter-mode-publication =
    .label = Publication
weavero-menu-filter-mode-author =
    .label = Auteur
weavero-menu-filter-mode-added-by =
    .label = Ajouté par
weavero-menu-filter-mode-collection =
    .label = Collection
weavero-menu-filter-mode-saved-search =
    .label = Recherche enregistrée

# ---- Bookmarks, shared by the reader's Bookmarks pane and the library's Bookmarks dropdown (bookmarks.ts, reader-panels.ts) ----
weavero-bm-title = Marque-pages
weavero-bm-search-tip = Rechercher dans les marque-pages
weavero-bm-search-placeholder = Rechercher dans les marque-pages…
weavero-bm-filter-tip = Filtrer les marque-pages
# The same button's tooltip while a chip of that popup is on (the bookmarks
# tools of the library window). $parts: what is filtered, one part per row of
# the popup, each worded by weavero-cf-part and joined with " · ".
weavero-bm-filter-tip-on = Filtre des marque-pages : { $parts }
# A bookmark kind's name in that tooltip. $kind: as in
# weavero-bm-filter-kind-tip below, the same names.
weavero-bm-filter-kind-name = { $kind ->
        [library] Bibliothèques
        [collection] Collections
        [search] Recherches enregistrées
        [special] Lignes spéciales
        [pin] Épingles
        [page] Marque-pages de page
        [text] Sélections de texte
        [annotation] Annotations
        [item] Documents
        [session] Sessions
       *[link] Liens
    }
weavero-bm-search-no-match = Aucun marque-page ne correspond à « { $query } ».
weavero-bm-filter-no-match = Aucun marque-page ne correspond au filtre actuel.
weavero-bm-sort-tip = { $field ->
        [location] { $dir ->
            [asc] Trié par emplacement (croissant) — cliquez pour changer (l’ordre manuel est conservé)
           *[desc] Trié par emplacement (décroissant) — cliquez pour changer (l’ordre manuel est conservé)
        }
        [alpha] { $dir ->
            [asc] Trié par nom (croissant) — cliquez pour changer (l’ordre manuel est conservé)
           *[desc] Trié par nom (décroissant) — cliquez pour changer (l’ordre manuel est conservé)
        }
        [date] { $dir ->
            [asc] Trié par date d’ajout (croissant) — cliquez pour changer (l’ordre manuel est conservé)
           *[desc] Trié par date d’ajout (décroissant) — cliquez pour changer (l’ordre manuel est conservé)
        }
       *[manual] Trier les marque-pages
    }
weavero-bm-sort-short = { $field ->
        [location] Emplacement
        [date] Date
       *[alpha] Nom
    }
weavero-bm-sort-reverse = Inverser l’ordre de tri
weavero-bm-filter-title = Filtrer les marque-pages
weavero-bm-filter-none = Aucun filtre disponible pour la liste de marque-pages actuelle.
weavero-bm-filter-chip-ann-tip = { $count ->
        [one] { $name } — { $count } annotation — Alt+clic pour exclure
        [many] { $name } — { $count } annotations — Alt+clic pour exclure
       *[other] { $name } — { $count } annotations — Alt+clic pour exclure
    }
weavero-bm-filter-chip-tag-tip = { $count ->
        [one] { $tag } — { $count } marque-page — Alt+clic pour exclure
        [many] { $tag } — { $count } marque-pages — Alt+clic pour exclure
       *[other] { $tag } — { $count } marque-pages — Alt+clic pour exclure
    }
weavero-bm-filter-type-tip = { $type ->
        [highlight] Surlignages
        [underline] Soulignements
        [note] Notes
        [text] Annotations de type texte
        [image] Annotations de type image
       *[ink] Annotations manuscrites
    } — { $count } — Alt+clic pour exclure
weavero-bm-filter-kind-tip = { $kind ->
        [library] Bibliothèques
        [collection] Collections
        [search] Recherches enregistrées
        [special] Lignes spéciales
        [pin] Épingles
        [page] Marque-pages de page
        [text] Sélections de texte
        [annotation] Annotations
        [item] Documents
        [session] Sessions
       *[link] Liens
    } — { $count } — Alt+clic pour exclure
weavero-bm-filter-place-tip = { $count ->
        [one] { $name } — { $count } marque-page — Alt+clic pour exclure
        [many] { $name } — { $count } marque-pages — Alt+clic pour exclure
       *[other] { $name } — { $count } marque-pages — Alt+clic pour exclure
    }
weavero-bm-page-name = { $anchor ->
        [bottom] Page { $page } (bas)
       *[top] Page { $page }
    }
weavero-bm-library-fallback = Bibliothèque { $id }
weavero-bm-unnamed = Marque-page
weavero-bm-folder-unnamed = Dossier
weavero-bm-folder-default-name = Nouveau dossier
weavero-bm-prompt-new-folder = Nouveau dossier
weavero-bm-prompt-new-subfolder = Nouveau sous-dossier
weavero-bm-prompt-rename-folder = Renommer le dossier
weavero-bm-prompt-new-bookmark = Nouveau marque-page
weavero-bm-prompt-name = Nom :
weavero-bm-delete-folder-title = Supprimer le dossier
weavero-bm-delete-folder-confirm = { $count ->
        [one] Supprimer « { $name } » et son contenu ({ $count } élément) ?
        [many] Supprimer « { $name } » et son contenu ({ $count } éléments) ?
       *[other] Supprimer « { $name } » et son contenu ({ $count } éléments) ?
    }
weavero-bm-sublabel-in = {" "}— dans { $title }
weavero-bm-edit-title = Modifier le marque-page
weavero-bm-edit-comment-caption = Commentaire

# ---- Bookmarks, the library's dropdown (bookmarks.ts) ----
weavero-bm-add-bookmarks-tip = Ajouter des marque-pages…
weavero-bm-new-folder-tip = Nouveau dossier…
weavero-bm-empty-library = Aucun marque-page pour l’instant. Utilisez ＋ Ajouter des marque-pages…
weavero-bm-folder-empty = (vide)
weavero-bm-row-in-tip = { $label } — dans { $title }
weavero-bm-missing-tip-library = La cible de ce marque-page n’existe plus. Clic droit → Supprimer le marque-page pour le retirer.
weavero-bm-missing-suffix = { $text } — la cible n’existe plus
weavero-bm-edit-title-caption = Titre
weavero-bm-edit-default-title = Titre par défaut :
weavero-bm-edit-reset-default = Rétablir la valeur par défaut
weavero-bm-comment-kept = Votre texte est encore dans la fenêtre « Modifier le marque-page » : copiez-le avant de la fermer.
weavero-bm-add-link-title = Ajouter un marque-page de lien
weavero-bm-unsaved = Weavero n’a pas pu lire vos marque-pages au démarrage de Zotero : les modifications faites maintenant ne sont pas enregistrées. Le fichier est intact. Redémarrez Zotero pour réessayer.
weavero-outline-unsaved = Weavero n’a pas pu lire vos tables des matières au démarrage de Zotero : les modifications faites maintenant ne sont pas enregistrées. Le fichier est intact. Redémarrez Zotero pour réessayer.
weavero-ann-order-unsaved = Weavero n’a pas pu lire le tri, l’ordre, le filtre et les dates choisis pour vos annotations : les modifications faites maintenant ne sont pas enregistrées. Le fichier est intact. Redémarrez Zotero pour réessayer.

# ---- Bookmarks, the reader's Bookmarks pane (reader-panels.ts) ----
weavero-bm-scope = { $scope ->
        [document] Document
       *[library] Bibliothèque
    }
weavero-bm-scope-tip = Clic : changer de portée. Ctrl+clic : fusionner les deux portées (les afficher ensemble).
weavero-bm-section = { $section ->
        [local] Ce document
        [global] Ailleurs
       *[library] Globaux
    }
weavero-bm-empty-section = { $section ->
        [local] Faites un clic droit dans la page, ou glissez une annotation ici.
        [global] Utilisez + pour mettre en marque-page un document, une collection ou un lien.
       *[library] Utilisez + pour mettre en marque-page un document, une collection, une bibliothèque ou une recherche enregistrée — ils apparaissent ici dans chaque document.
    }
weavero-bm-add-tip = Ajouter un marque-page
weavero-bm-new-folder-section-tip = Nouveau dossier dans cette section
weavero-bm-add-library-tip = Ajouter un marque-page à la bibliothèque
weavero-bm-new-folder-library-tip = Nouveau dossier dans la bibliothèque
weavero-bm-missing-tip-reader = La cible de ce marque-page n’existe plus. Clic droit → Supprimer pour le retirer.
weavero-bm-delete-selected-confirm = { $count ->
        [one] Supprimer { $count } marque-page sélectionné ? Les dossiers sont supprimés avec leur contenu.
        [many] Supprimer { $count } marque-pages sélectionnés ? Les dossiers sont supprimés avec leur contenu.
       *[other] Supprimer { $count } marque-pages sélectionnés ? Les dossiers sont supprimés avec leur contenu.
    }
weavero-bm-link-dialog-text = Texte
weavero-bm-link-dialog-apply = Appliquer
weavero-bm-hover-kind = { $kind ->
        [location] Emplacement
        [text] Texte sélectionné
        [collection] Collection
        [library] Bibliothèque
        [search] Recherche enregistrée
        [missing] Document (introuvable)
        [session] Session
       *[item] Document
    }
weavero-bm-hover-page = Page { $page }
weavero-bm-hover-source = dans : { $title }
weavero-bm-hover-expand = { $state ->
        [expanded] Réduire ▴
       *[collapsed] Développer ▾
    }
weavero-bm-hover-meta = { $what ->
        [default] Par défaut : { $value }
        [created] Créé : { $value }
       *[bookmarked] Mis en marque-page : { $value }
    }
weavero-bm-note-pinned-page = Marque-page épinglé à la page { $page }. Faites glisser l’épingle pour ajuster.
weavero-bm-note-pinned = Marque-page épinglé. Faites glisser l’épingle pour ajuster.
weavero-bm-note-added-pin = Marque-page ajouté. Faites glisser l’épingle pour ajuster.
weavero-bm-note-added-selection = Marque-page ajouté depuis la sélection.
weavero-bm-note-text-not-located = Le texte mis en marque-page est introuvable.
weavero-bm-note-no-text-stayed = Pas de texte à cet endroit — le marque-page n’a pas bougé.
weavero-bm-note-copy-nothing = Rien à copier — aucune zone de sélection sur le marque-page.
weavero-bm-note-copied-outline = { $count ->
        [one] { $count } marque-page copié dans la table des matières.
        [many] { $count } marque-pages copiés dans la table des matières.
       *[other] { $count } marque-pages copiés dans la table des matières.
    }
weavero-menu-bm-add-bookmark-more =
    .label = Ajouter un marque-page…
weavero-menu-bm-add-library-bookmark =
    .label = Ajouter un marque-page de bibliothèque…
weavero-menu-bm-thumb-add-pages =
    .label = { $count ->
        [one] Ajouter cette page aux marque-pages
        [many] Ajouter ces { $count } pages aux marque-pages
       *[other] Ajouter ces { $count } pages aux marque-pages
    }

# ---- Reader panels, shared words (reader-panels.ts) ----
weavero-rpanel-selection-default = Sélection
weavero-rpanel-pinned-spot = Endroit épinglé
weavero-rpanel-anchor = { $anchor ->
        [point] Endroit épinglé
        [bottom] Bas de page
       *[top] Haut de page
    }
weavero-rpanel-page-short = p. { $page }
weavero-rpanel-pin-drag-tip = Faire glisser pour déplacer
weavero-rpanel-page-numbers = Numéros de page
weavero-rpanel-page-numbers-show = Afficher
weavero-rpanel-page-numbers-hide = Masquer
weavero-rpanel-sort-by = Trier par
weavero-rpanel-filter-clear = Effacer
    .title = Effacer tous les filtres (garder cette fenêtre ouverte)
    .aria-label = Effacer tous les filtres
weavero-rpanel-filter-clear-close = Effacer et fermer
weavero-rpanel-note-select-text = Sélectionnez du texte dans le document (Échap pour annuler).
weavero-rpanel-note-cancelled = Annulé.
weavero-rpanel-note-drop-pin = Placez-vous sur un endroit et cliquez pour déposer l’épingle (Échap pour annuler).
weavero-rpanel-note-pin-cancelled = Épingle annulée.
weavero-rpanel-note-no-text = Pas de texte à cet endroit.
weavero-rpanel-note-no-position = Impossible de lire cette position.
weavero-rpanel-note-rm-jump = Désactivez le mode lecture pour aller à cet emplacement.
weavero-rpanel-ann-kind = { $type ->
        [highlight] Surlignage
        [underline] Soulignement
        [note] Note
        [text] Annotation de type texte
        [image] Annotation de type image
        [ink] Annotation manuscrite
       *[other] Annotation
    }
weavero-rpanel-dialog-name = Nom
weavero-rpanel-dialog-reset-name = Rétablir
weavero-rpanel-dialog-position = Position
weavero-rpanel-dialog-ok = OK
weavero-rpanel-dialog-page = { $count ->
        [0] Page
       *[other] Page (1–{ $max })
    }
weavero-rpanel-dialog-default-name = Nom par défaut : { $name }
weavero-rpanel-layout-sidebar =
    .label = Barre latérale
weavero-rpanel-layout-outline =
    .label = Panneau du plan
weavero-rpanel-layout-context-pane =
    .label = Panneau de contexte
weavero-rpanel-layout-selector =
    .label = Sélecteur de couleurs et de marqueurs
weavero-rpanel-layout-menu =
    .label = Mise en page
weavero-rpanel-selector-handle-tip = { $state ->
        [folded-marked] Afficher le sélecteur de couleurs et de marqueurs (une sélection est active : elle filtre le panneau et le document)
        [folded-out] Afficher le sélecteur de couleurs et de marqueurs (une valeur est exclue : masquée dans le panneau et dans le document)
        [folded-both] Afficher le sélecteur de couleurs et de marqueurs (une sélection et une exclusion sont actives : elles filtrent le panneau et le document)
        [folded] Afficher le sélecteur de couleurs et de marqueurs
       *[open] Masquer le sélecteur de couleurs et de marqueurs
    }
weavero-annstrip-out = exclu
weavero-annstrip-out-tip = { $name } : exclu, masqué dans le panneau et dans le document · clic : afficher à nouveau
weavero-annstrip-hint = Clic : n’afficher que cela · Alt+clic : exclure
weavero-annstrip-menu-exclude = { $kind ->
        [colors] Exclure la couleur
        [tags] Exclure le marqueur
       *[authors] Exclure la personne
    }
weavero-annstrip-menu-clear = Effacer les exclusions
weavero-rpanel-thumb-copy-links =
    .label = { $count ->
        [one] Copier le lien vers cette page
        [many] Copier les liens vers { $count } pages
       *[other] Copier les liens vers { $count } pages
    }

# ---- Annotations pane: sort and dates (reader-panels.ts) ----
weavero-rpanel-ann-title = Annotations
weavero-rpanel-ann-sort-tip = Tri des annotations
weavero-rpanel-ann-sort-direction = Inverser le sens du tri
weavero-rpanel-ann-sort-field = { $field ->
        [position] Position
        [dateAdded] Date d’ajout
        [dateModified] Date de modification
        [manual] Manuel
       *[other] { $field }
    }
weavero-rpanel-ann-sort-manual-row = Manuel (faire glisser pour réordonner)
weavero-rpanel-ann-show-on-cards = Afficher sur les cartes
weavero-rpanel-ann-date-added = Ajoutée : { $date }
weavero-rpanel-ann-date-modified = Modifiée : { $date }
weavero-rpanel-ann-date-added-full = Date d’ajout : { $date }
weavero-rpanel-ann-date-modified-full = Date de modification : { $date }

# ---- Annotation filters: the reader's funnel and the annotations pane's (reader-panels.ts) ----
weavero-annfilter-toolbar-tip = Filtrer les annotations
weavero-annfilter-popup-title = { $kind ->
        [list] Filtrer le panneau des annotations
       *[reader] Filtrer les annotations
    }
weavero-annfilter-empty = Aucune annotation dans ce document.
weavero-annfilter-pane-tip-head = Filtrer le panneau des annotations (le document garde toutes les annotations)
weavero-annfilter-pane-tip-state = { $state ->
        [departs] { $hidden ->
            [0] Ce document s’écarte du filtre par défaut — toutes les annotations sont affichées
            [one] Ce document s’écarte du filtre par défaut — masque { $hidden } annotation ici
            [many] Ce document s’écarte du filtre par défaut — masque { $hidden } annotations ici
           *[other] Ce document s’écarte du filtre par défaut — masque { $hidden } annotations ici
        }
       *[default] { $hidden ->
            [0] Suit le filtre par défaut — toutes les annotations sont affichées
            [one] Suit le filtre par défaut — masque { $hidden } annotation ici
            [many] Suit le filtre par défaut — masque { $hidden } annotations ici
           *[other] Suit le filtre par défaut — masque { $hidden } annotations ici
        }
    }
weavero-annfilter-clear-all = Tout effacer
    .title = Afficher toutes les annotations de ce document. Choix propre à ce document : le filtre par défaut reste tel quel ; Rétablir le suit de nouveau.
weavero-annfilter-reset = Rétablir
    .title = Revenir au filtre par défaut
weavero-annfilter-back-close = Revenir au filtre par défaut et fermer
weavero-annfilter-count = { $hidden ->
        [0] Toutes les annotations sont affichées
        [one] { $hidden } sur { $total } masquée dans le panneau
        [many] { $hidden } sur { $total } masquées dans le panneau
       *[other] { $hidden } sur { $total } masquées dans le panneau
    }
    .title = Le document contient toujours toutes les annotations ; seul ce panneau est filtré.
weavero-annfilter-scope = { $scope ->
        [document] Ce document seulement
       *[default] Par défaut pour tous les documents
    }
    .title = { $scope ->
        [document] Ce document a son propre filtre ; les autres documents suivent le filtre par défaut.
       *[default] Ce filtre est le filtre par défaut dont part chaque document.
    }
weavero-annfilter-default-note = { $all ->
        [yes] { $hidden ->
            [0] Par défaut : tout · n’en masque aucune ici
           *[other] Par défaut : tout · en masque { $hidden } ici
        }
       *[no] { $hidden ->
            [0] Par défaut : { $parts } · n’en masque aucune ici
           *[other] Par défaut : { $parts } · en masque { $hidden } ici
        }
    }
weavero-annfilter-default-note-tip = Le filtre par défaut, que ce document n’utilise pas :
weavero-annfilter-default-shows-everything = (affiche tout)
weavero-annfilter-default-note-reset = Rétablir l’applique ici.
weavero-annfilter-use-default = Utiliser par défaut
    .title =
        Faire de ce filtre, exactement tel qu’il est, le filtre par défaut de chaque document
        Alt+clic pour AJOUTER ses pastilles au filtre par défaut existant au lieu de le remplacer
weavero-annfilter-clear-default = Effacer le filtre par défaut
    .title = Afficher de nouveau toutes les annotations dans tous les documents (efface le filtre par défaut, pas celui de ce document)
weavero-annfilter-part-of-default = Fait partie du filtre par défaut
weavero-annfilter-desc-not = sauf { $name }
weavero-annfilter-desc-person = { $who ->
        [added] ajoutée par { $name }
       *[modified] modifiée par { $name }
    }
weavero-annfilter-flag = { $flag ->
        [comment] { $has ->
            [yes] A un commentaire
           *[no] Sans commentaire
        }
        [tag] { $has ->
            [yes] A un marqueur
           *[no] Sans marqueur
        }
        [related] { $has ->
            [yes] A des documents connexes
           *[no] Sans document connexe
        }
        [link] { $has ->
            [yes] A un lien externe
           *[no] Sans lien externe
        }
        [itemLinks] { $has ->
            [yes] A des liens de document
           *[no] Sans lien de document
        }
       *[backlinks] { $has ->
            [yes] A des rétroliens
           *[no] Sans rétrolien
        }
    }
weavero-annfilter-unit-short = { $unit ->
        [m] min
        [h] h
        [y] a
       *[d] j
    }
weavero-annfilter-desc-date-last = { $field ->
        [added] { $neg ->
            [yes] Ajoutée : il y a plus de { $count } { weavero-annfilter-unit-short }
           *[no] Ajoutée : il y a moins de { $count } { weavero-annfilter-unit-short }
        }
       *[modified] { $neg ->
            [yes] Modifiée : il y a plus de { $count } { weavero-annfilter-unit-short }
           *[no] Modifiée : il y a moins de { $count } { weavero-annfilter-unit-short }
        }
    }
weavero-annfilter-desc-date-range = { $field ->
        [added] { $neg ->
            [yes] Ajoutée : hors période du { $from } au { $to }
           *[no] Ajoutée : du { $from } au { $to }
        }
       *[modified] { $neg ->
            [yes] Modifiée : hors période du { $from } au { $to }
           *[no] Modifiée : du { $from } au { $to }
        }
    }
weavero-annfilter-chip-tip = { $name }
weavero-annfilter-color-black = Noir
weavero-annfilter-tag-tip = Marqueur : { $tag }
weavero-annfilter-tile-tip = { $tile ->
        [comment] A un commentaire — annotations dont le commentaire n’est pas vide.
        [tag] A un marqueur — annotations ayant au moins un marqueur.
        [related] A des documents connexes — annotations ayant au moins une relation vers un document connexe.
        [link] A un lien externe — annotations dont le commentaire contient un lien qui sort de Zotero (https://, mailto:, liens d’application) ; un lien zotero:// relève de A des liens de document.
        [itemLinks] A des liens de document — annotations dont le commentaire pointe vers un autre document Zotero.
       *[backlinks] A des rétroliens — annotations vers lesquelles pointe un autre commentaire ou une note.
    }
weavero-annfilter-head = { $head ->
        [addedBy] Ajouté par
        [modifiedBy] Modifié par
       *[date] Date
    }
weavero-annfilter-person-tip = { $who ->
        [added] Ajoutée par { $name }
       *[modified] Modifiée par { $name }
    }
weavero-annfilter-date-field = { $field ->
        [added] Ajoutée
       *[modified] Modifiée
    }
weavero-annfilter-unit = { $unit ->
        [m] minutes
        [h] heures
        [y] ans
       *[d] jours
    }
weavero-annfilter-date-last = Depuis
weavero-annfilter-date-last-tip = { $field ->
        [added] Ajoutée il y a moins de N { weavero-annfilter-unit }
       *[modified] Modifiée il y a moins de N { weavero-annfilter-unit }
    }
weavero-annfilter-date-window-aria = { $field ->
        [added] Durée de la fenêtre d’ajout
       *[modified] Durée de la fenêtre de modification
    }
weavero-annfilter-unit-tip = Unité de la fenêtre
weavero-annfilter-date-custom = Personnalisé
weavero-annfilter-date-custom-tip = { $field ->
        [added] Plage personnalisée de dates d’ajout
       *[modified] Plage personnalisée de dates de modification
    }
weavero-annfilter-bound = { $bound ->
        [from] du
       *[to] au
    }
weavero-annfilter-range-aria = { $field ->
        [added] { $bound ->
            [from] Plage d’ajout, début
           *[to] Plage d’ajout, fin
        }
       *[modified] { $bound ->
            [from] Plage de modification, début
           *[to] Plage de modification, fin
        }
    }
weavero-annfilter-cal-head = { $field ->
        [added] { $bound ->
            [from] Ajoutée — du
           *[to] Ajoutée — au
        }
       *[modified] { $bound ->
            [from] Modifiée — du
           *[to] Modifiée — au
        }
    }
weavero-annfilter-bound-invalid = { $bound ->
        [from] Non appliquée — postérieure à la date de fin
       *[to] Non appliquée — antérieure à la date de début
    }
weavero-annfilter-bound-applied = { $bound ->
        [from] Filtre à partir du { $date }
       *[to] Filtre jusqu’au { $date }
    }
weavero-annfilter-bound-clear = { $bound ->
        [from] Effacer le début
       *[to] Effacer la fin
    }
weavero-annfilter-cal-conflict = Entrerait en conflit avec l’autre borne
weavero-annfilter-hide-reader = Masquer les annotations dans le lecteur
    .title = Masquer les marques d’annotation dans la vue du document (la liste de la barre latérale n’est pas affectée).

# ---- Outline: the reader's Outline pane (reader-panels.ts) ----
weavero-outline-title = Table des matières
weavero-outline-entry-tip = Table des matières (Weavero)
weavero-outline-add-tip = Ajouter une entrée à la table des matières
weavero-outline-source = { $source ->
        [embedded] Intégrée
        [weavero] Modifiée
        [zotero] Zotero
        [none] Aucune
        [readingMode] Mode lecture
       *[extracted] Extraite
    }
weavero-outline-source-head = { $switch ->
        [yes] Source de la table des matières (cliquez pour en changer) :
        [menu] Source de la table des matières (cliquez pour ouvrir le menu) :
       *[no] Source de la table des matières :
    }
weavero-outline-source-meaning = { $source ->
        [embedded] la table des matières enregistrée dans le fichier du document
        [weavero] votre copie modifiée de cette table des matières
        [zotero] la table des matières extraite par Zotero lui-même, telle quelle
        [zoteroSame] la table des matières extraite par Zotero lui-même, telle quelle — l’extraction de Weavero est identique pour ce PDF
        [embeddedSame] la table des matières enregistrée dans le fichier du document — l’extraction de Weavero est identique pour ce PDF
        [embeddedFirst] la table des matières enregistrée dans le fichier du document — affichée en premier : l’extraction de Weavero ne lui correspond pas
        [none] aucune table des matières n’a été trouvée dans ce document
        [readingMode] les titres du texte du mode lecture (mode lecture seulement)
       *[extracted] la table des matières de Weavero, construite à partir des données de structure de Zotero pour ce PDF
    }
weavero-outline-source-line = { $current ->
        [yes] ✓ { $label } : { $meaning }
       *[no] { $label } : { $meaning }
    }
weavero-outline-source-actions-hint = { $can ->
        [export] Clic droit pour exporter un PDF avec cette table des matières.
        [both] Clic droit pour exporter un PDF avec cette table des matières ou pour supprimer la table des matières modifiée.
       *[delete] Clic droit pour supprimer la table des matières modifiée.
    }
weavero-outline-pdf-ask-title = Exporter un PDF avec cette table des matières
weavero-outline-pdf-ask-new-file = Weavero écrit un nouveau PDF dans le dossier que vous choisissez. Le PDF dans Zotero n’est pas modifié.
weavero-outline-pdf-ask-entries = { $count ->
        [one] La table des matières a { $count } entrée.
       *[other] La table des matières a { $count } entrées.
    }
weavero-outline-pdf-ask-no-place = { $count ->
        [one] { $count } entrée n’a pas d’emplacement dans le PDF : elle est exportée sans lien.
       *[other] { $count } entrées n’ont pas d’emplacement dans le PDF : elles sont exportées sans lien.
    }
weavero-outline-pdf-ask-past-end = { $count ->
        [one] { $count } entrée pointe vers une page que ce PDF n’a pas : elle mène à la dernière page.
       *[other] { $count } entrées pointent vers des pages que ce PDF n’a pas : elles mènent à la dernière page.
    }
weavero-outline-pdf-ask-replaces = Ce PDF a déjà sa propre table des matières. Dans le nouveau PDF, celle-ci la remplace.
weavero-outline-pdf-ask-names = Les annotations d’une bibliothèque de groupe portent les noms des membres qui les ont faites.
weavero-outline-pdf-ask-annotations = Inclure les annotations de Zotero ({ $count })
weavero-outline-pdf-ask-ok = Choisir l’emplacement…
weavero-outline-pdf-untitled = Sans titre
weavero-outline-pdf-working = Exportation du PDF…
weavero-outline-pdf-done = Exporté : { $name }
weavero-outline-pdf-refused = Une table des matières ne peut pas être ajoutée à ce PDF sans risque.
weavero-outline-pdf-reason = { $why ->
        [encrypted] Il est chiffré : un mot de passe ou des restrictions le protègent.
        [signed] Il est signé numériquement. Après tout ajout, les lecteurs de PDF pourraient signaler qu’il a été modifié depuis sa signature.
        [certified] Il est certifié par son auteur, qui a limité les modifications permises.
        [xfa] C’est un formulaire XFA, dont les pages ne sont pas enregistrées comme dans les autres PDF.
        [damaged] Sa structure est endommagée. Les lecteurs de PDF ne peuvent l’ouvrir qu’en devinant, et chacun peut deviner autrement.
        [not-pdf] Le fichier n’est pas un PDF, ou sa fin manque.
        [too-large] Il est trop volumineux, ou construit de telle façon que certains lecteurs de PDF ne pourraient pas ouvrir le nouveau fichier.
        [missing] Son fichier n’est pas sur cet ordinateur.
       *[unsupported] Il utilise une fonction PDF que Weavero ne prend pas encore en charge.
    }
weavero-outline-pdf-failed = Le PDF n’a pas pu être exporté.
weavero-outline-pdf-not-written = { $why ->
        [full] Il n’y a pas assez d’espace libre sur ce disque.
        [access] Weavero n’a pas le droit d’écrire dans ce dossier.
       *[busy] « { $name } » n’a pas pu être remplacé. Il est peut-être ouvert dans un autre programme.
    }
weavero-outline-pdf-unchanged = Aucun PDF n’a été exporté, et le PDF d’origine est inchangé.
weavero-outline-pdf-place = { $why ->
        [original] C’est le PDF d’origine. Weavero ne l’écrase jamais.
        [linked] Ce fichier est lié dans Zotero. Weavero ne l’écrase jamais.
        [linked-folder] Ce dossier est dans le répertoire de base de vos fichiers liés, où Weavero n’écrit rien.
        [zotero-folder] Ce dossier est dans le répertoire de données de Zotero, où Weavero n’écrit rien.
        [unsure] Weavero n’a pas pu vérifier si ce fichier est lié dans Zotero : il ne l’écrase donc pas.
       *[exists] Un fichier nommé « { $name } » s’y trouve déjà.
    }
weavero-outline-pdf-place-again = Choisissez un autre emplacement ou un autre nom. Rien n’a été écrit.
weavero-outline-references = Références
weavero-outline-empty = { $state ->
        [curated] Votre table des matières est vide.
        [extracting] Extraction de la table des matières…
       *[none] Aucune table des matières pour ce document.
    }
weavero-outline-empty-hint = Sélectionnez du texte dans le document, puis clic droit → { weavero-menu-reader-add-selection-outline.label }.
weavero-outline-create-button = Créer une table des matières
    .title = Commencer une table des matières modifiable pour ce document
weavero-outline-search-no-match = Aucune entrée de la table des matières ne correspond à la recherche.

weavero-olv-views = Vues de la table des matières
weavero-olv-view = { $kind ->
    [figure] Figures
    [table] Tableaux
    [equation] Équations
   *[section] Sections
 }
weavero-olv-view-tip = { $kind ->
    [figure] Figures ({ $count })
    [table] Tableaux ({ $count })
    [equation] Équations ({ $count })
   *[section] Sections ({ $count })
 }
weavero-olv-tile-hint = { $state ->
    [on] Ceux-ci sont affichés · cliquer à nouveau : les retirer
   *[off] Clic : afficher aussi ceux-ci · Alt+clic : masquer ceux-ci
 }
weavero-olv-view-none = { $kind ->
    [figure] Aucune figure trouvée dans ce document
    [table] Aucun tableau trouvé dans ce document
    [equation] Aucune équation numérotée trouvée dans ce document
   *[section] Aucune section trouvée dans ce document
 }
weavero-olv-no-match = { $kind ->
    [figure] Aucune figure ne correspond à la recherche.
    [table] Aucun tableau ne correspond à la recherche.
    [several] Rien ne correspond à la recherche.
   *[equation] Aucune équation ne correspond à la recherche.
 }
weavero-menu-olv-copy-caption =
    .label = Copier la légende
weavero-menu-olv-mentions = Mentions trouvées dans le texte
weavero-olv-mentions-tip = Mentions trouvées dans le texte
weavero-olv-mentions-head = Mentions · { $count }
weavero-olv-came = Revenir à l’endroit d’où vous venez
weavero-olv-pages = p. { $pages }
weavero-looks-layers = Repères, liens et couleurs dans le PDF
weavero-looks-layers-tip = Les repères dans la marge, les liens que Weavero ajoute sur les mots, les couleurs et les badges des annotations. Les liens qui viennent avec Références restent.
weavero-looks-colors = Couleurs des sections, figures, tableaux et équations
weavero-looks-colors-tip = Les couleurs des mots qui nomment une section, une figure, un tableau ou une équation
weavero-looks-previews = Aperçus au survol
weavero-looks-previews-tip = Zotero ouvre ces fenêtres quand vous pointez une citation, une figure, une équation ou un lien. Weavero y ajoute les figures et équations entières, l’entrée citée surlignée et les fiches des références. Désactivé, aucune fenêtre ne s’ouvre
weavero-looks-own = Ajouté par Weavero
weavero-looks-zotero = Intégré à Zotero, enrichi par Weavero
weavero-olv-caption-more = { $state ->
    [less] Afficher moins
   *[more] Afficher plus
 }
weavero-olv-source-tip = { $to ->
    [paper] Ouvrir l’article cité
    [library] Afficher l’article cité dans la bibliothèque
   *[entry] Afficher dans la liste des références
 }
weavero-olv-modes = Affichage de la table des matières
weavero-olv-mode-tip = { $mode ->
    [graph] Vue graphique
   *[text] Vue texte
 }
weavero-olv-mode-none = Aucune figure, aucun tableau ni aucune équation numérotée trouvés dans ce document
weavero-olv-size-tip = { $platform ->
    [mac] ⌘
   *[other] Ctrl
 }+molette change la taille des figures
weavero-olv-all-hidden = Tout est masqué.
weavero-olv-show-all = Tout afficher
weavero-outline-row-tip = Double-cliquez pour renommer, clic droit pour plus d’options
weavero-outline-kind-box-tip = Encart / encadré
weavero-outline-pin-title = Épingle page { $page }
weavero-outline-entries-tree = Arborescence des entrées
weavero-outline-hint-dblclick = Double-clic, { $key }
weavero-outline-text-size = Taille du texte
weavero-outline-size = { $size ->
        [zotero] Table des matières Zotero
        [itemPane] Panneau du document Zotero
       *[fixed] Fixe
    }
weavero-outline-size-label = { $size ->
        [zotero] Table des matières Zotero, { $px } px
       *[itemPane] Panneau du document Zotero, { $px } px
    }
weavero-outline-reset-original-tip = { $exact ->
        [yes] Nom et zone rétablis à l’original : « { $name } ».
       *[no] Nom rétabli en « { $name } » ; la zone est de nouveau détectée à partir de ce nom.
    }
weavero-outline-revert-question = Supprimer la table des matières modifiée de ce document ?
weavero-outline-revert-detail = { $accel ->
        [none] Votre table des matières modifiée ({ $what }) est supprimée ; Annuler dans cet onglet la rétablit. La table des matières propre au document n’est pas modifiée.
       *[other] Votre table des matières modifiée ({ $what }) est supprimée ; Annuler ({ $accel }) dans cet onglet la rétablit. La table des matières propre au document n’est pas modifiée.
    }
weavero-outline-revert-count = { $what ->
        [renamed] { $count ->
            [one] { $count } renommée
            [many] { $count } renommées
           *[other] { $count } renommées
        }
        [added] { $count ->
            [one] { $count } ajoutée par vous
            [many] { $count } ajoutées par vous
           *[other] { $count } ajoutées par vous
        }
       *[entries] { $count ->
            [one] { $count } entrée
            [many] { $count } entrées
           *[other] { $count } entrées
        }
    }
weavero-outline-prompt-new-title = Titre de la nouvelle entrée de la table des matières :
weavero-outline-edit-position-title = Modifier la position
weavero-outline-region-save-text = Enregistrer la zone et le texte
weavero-outline-region-save = Enregistrer la zone
weavero-outline-note-region-editor = { $what ->
        [label] Faites glisser les poignées pour remodeler la zone — { weavero-outline-region-save-text } recharge aussi l’étiquette ; { weavero-outline-region-save } la conserve. (Entrée = { weavero-outline-region-save-text }, Échap = annuler.)
       *[title] Faites glisser les poignées pour remodeler la zone — { weavero-outline-region-save-text } recharge aussi le titre ; { weavero-outline-region-save } le conserve. (Entrée = { weavero-outline-region-save-text }, Échap = annuler.)
    }
weavero-outline-note-added-selection = « { $title } » ajouté depuis la sélection.
weavero-outline-note-added-selection-text = « { $title } » ajouté depuis la sélection ({ $text }).
weavero-outline-note-added-selection-plain = « { $title } » ajouté depuis la sélection.
weavero-outline-note-added-anchor = { $anchor ->
        [bottom] « { $title } » ajouté → bas de la page { $page }.
       *[top] « { $title } » ajouté → haut de la page { $page }.
    }
weavero-outline-note-position = { $anchor ->
        [bottom] Position : bas de la page { $page }.
       *[top] Position : haut de la page { $page }.
    }
weavero-outline-note-pinned = Épinglé. Tapez son titre (Entrée pour le garder) ; faites glisser l’épingle pour ajuster.
weavero-outline-note-target-pinned-page = Cible épinglée à la page { $page }. Faites glisser l’épingle pour ajuster.
weavero-outline-note-target-pinned = Cible épinglée. Faites glisser l’épingle pour ajuster.
weavero-outline-note-pin-saved = Position de l’épingle enregistrée.
weavero-outline-note-target-selection = Cible définie depuis la sélection.
weavero-outline-note-no-pin-rm = Impossible de placer des épingles en mode lecture.
weavero-outline-note-anchor-pdf-only = Les ancres de page sont réservées aux PDF.
weavero-outline-note-pin-gone = La cible de cette épingle n’est plus dans le document — la page s’est affichée différemment. Faites glisser une nouvelle épingle pour la réancrer.
weavero-outline-note-entry-gone = La cible de cette entrée n’est plus dans le document.
weavero-outline-note-outline-changed = La table des matières vient de changer — rien n’a été modifié.
weavero-outline-note-rm-not-found = Impossible de trouver cette entrée dans le texte du mode lecture.
weavero-outline-note-rm-not-ready = La vue du mode lecture n’est pas prête.
weavero-outline-note-rm-unmapped = Impossible de faire correspondre cette sélection au document.
weavero-outline-note-text-not-found-doc = Impossible de trouver ce texte dans le document — la zone n’a pas changé.
weavero-outline-note-text-not-found-page = Impossible de trouver ce texte sur la page — la zone n’a pas changé.
weavero-outline-note-no-anchor = Impossible de s’ancrer à ce texte.
weavero-outline-note-open-pdf-view = Ouvrez la vue PDF pour modifier la zone.
weavero-outline-note-no-selectable-text = Cette page n’a pas de texte sélectionnable sur lequel s’aligner.
weavero-outline-note-title-updated = Titre mis à jour. Pour déplacer le surlignage en conséquence, clic droit → { weavero-menu-outline-redetect-region.label }.
weavero-outline-note-spacing-cleaned = { $count ->
        [one] Espacement corrigé sur { $count } titre.
        [many] Espacement corrigé sur { $count } titres.
       *[other] Espacement corrigé sur { $count } titres.
    }
weavero-outline-note-spacing-unchanged = Rien n’a changé — si un titre est déjà correct, utilisez « { weavero-menu-outline-spacing-correct.label } » pour masquer la proposition.
weavero-outline-key-action = { $action ->
        [selection] Ajouter le texte sélectionné à la table des matières
        [pin] Épingler un endroit dans la table des matières
        [anchorTop] Ajouter le haut de la page à la table des matières
       *[anchorBottom] Ajouter le bas de la page à la table des matières
    }
weavero-outline-key-space = Espace
weavero-outline-key-owner = { $owner ->
        [hand] l’outil Main du lecteur (et le surlignage de la lecture à haute voix)
        [select] l’outil Sélection du lecteur
        [read-aloud] Lire à haute voix (soulignement)
        [next-page] page suivante
        [previous-page] page précédente
        [rotate] faire pivoter les pages
        [pdf-sidebar] la barre latérale du PDF
        [colors] les couleurs d’annotation
        [navigation] la lecture et la navigation dans le lecteur
        [text-selection] la sélection de texte dans le lecteur
        [annotation-tools] les outils d’annotation du lecteur
        [back-forward] Précédent / Suivant dans le lecteur
        [redo] Répéter
        [find-previous] Rechercher le précédent
        [reopen-tab] Rouvrir l’onglet fermé
        [select-all] Tout sélectionner
        [undo] Annuler
        [find] Rechercher
        [find-next] Rechercher le suivant
        [print] Imprimer
        [copy] Copier
        [cut] Couper
        [paste] Coller
        [close-tab] Fermer l’onglet
        [new-main-window] Nouvelle fenêtre principale
        [zoom-in] Zoomer
        [zoom-out] Dézoomer
        [reset-zoom] Réinitialiser le zoom
        [back] Précédent
        [forward] Suivant
        [next-tab] l’onglet suivant
        [switch-tabs] le changement d’onglet
       *[menu] un raccourci de menu de Zotero
    }
weavero-outline-key-owner-zotero = le raccourci « { $command } » de Zotero (Paramètres → Avancé → Raccourcis clavier)
weavero-outline-key-owner-menu-item = l’entrée de menu « { $label } »
weavero-outline-key-owner-action = « { $label } »

# ---- Undo: steps and the History menu (bookmarks.ts, reader-panels.ts) ----
weavero-undo-outline-entries = { $action ->
        [add] { $count ->
            [one] Ajouter une entrée de la table des matières
            [many] Ajouter { $count } entrées de la table des matières
           *[other] Ajouter { $count } entrées de la table des matières
        }
        [delete] { $count ->
            [one] Supprimer une entrée de la table des matières
            [many] Supprimer { $count } entrées de la table des matières
           *[other] Supprimer { $count } entrées de la table des matières
        }
        [rename] { $count ->
            [one] Renommer une entrée de la table des matières
            [many] Renommer { $count } entrées de la table des matières
           *[other] Renommer { $count } entrées de la table des matières
        }
        [move] { $count ->
            [one] Déplacer une entrée de la table des matières
            [many] Déplacer { $count } entrées de la table des matières
           *[other] Déplacer { $count } entrées de la table des matières
        }
       *[edit] { $count ->
            [one] Modifier une entrée de la table des matières
            [many] Modifier { $count } entrées de la table des matières
           *[other] Modifier { $count } entrées de la table des matières
        }
    }
weavero-undo-outline-mixed = Modifier la table des matières
weavero-undo-refs-choose = Choisir le document de la référence
weavero-undo-refs-decide = Laisser Weavero décider
weavero-undo-outline-create = Créer une table des matières modifiée
weavero-undo-outline-remove = Supprimer la table des matières modifiée
weavero-undo-bm-bookmarks = { $action ->
        [add] { $count ->
            [one] Ajouter un marque-page
            [many] Ajouter { $count } marque-pages
           *[other] Ajouter { $count } marque-pages
        }
        [delete] { $count ->
            [one] Supprimer un marque-page
            [many] Supprimer { $count } marque-pages
           *[other] Supprimer { $count } marque-pages
        }
        [rename] { $count ->
            [one] Renommer un marque-page
            [many] Renommer { $count } marque-pages
           *[other] Renommer { $count } marque-pages
        }
        [move] { $count ->
            [one] Déplacer un marque-page
            [many] Déplacer { $count } marque-pages
           *[other] Déplacer { $count } marque-pages
        }
       *[edit] { $count ->
            [one] Modifier un marque-page
            [many] Modifier { $count } marque-pages
           *[other] Modifier { $count } marque-pages
        }
    }
weavero-undo-bm-folders = { $action ->
        [add] { $count ->
            [one] Ajouter un dossier
            [many] Ajouter { $count } dossiers
           *[other] Ajouter { $count } dossiers
        }
        [delete] { $count ->
            [one] Supprimer un dossier
            [many] Supprimer { $count } dossiers
           *[other] Supprimer { $count } dossiers
        }
        [rename] { $count ->
            [one] Renommer un dossier
            [many] Renommer { $count } dossiers
           *[other] Renommer { $count } dossiers
        }
        [move] { $count ->
            [one] Déplacer un dossier
            [many] Déplacer { $count } dossiers
           *[other] Déplacer { $count } dossiers
        }
       *[edit] { $count ->
            [one] Modifier un dossier
            [many] Modifier { $count } dossiers
           *[other] Modifier { $count } dossiers
        }
    }
weavero-undo-bm-mixed = Modifier les marque-pages
weavero-undo-ann-kind = { $type ->
        [highlight] { $count ->
            [one] annotation de surlignage
            [many] annotations de surlignage
           *[other] annotations de surlignage
        }
        [underline] { $count ->
            [one] annotation de soulignement
            [many] annotations de soulignement
           *[other] annotations de soulignement
        }
        [note] { $count ->
            [one] annotation de type note
            [many] annotations de type note
           *[other] annotations de type note
        }
        [text] { $count ->
            [one] annotation de type texte
            [many] annotations de type texte
           *[other] annotations de type texte
        }
        [image] { $count ->
            [one] annotation de type image
            [many] annotations de type image
           *[other] annotations de type image
        }
        [ink] { $count ->
            [one] annotation manuscrite
            [many] annotations manuscrites
           *[other] annotations manuscrites
        }
       *[other] { $count ->
            [one] annotation
            [many] annotations
           *[other] annotations
        }
    }
weavero-undo-ann-step = { $action ->
        [add] { $count ->
            [one] Ajouter une { weavero-undo-ann-kind }
            [many] Ajouter { $count } { weavero-undo-ann-kind }
           *[other] Ajouter { $count } { weavero-undo-ann-kind }
        }
        [delete] { $count ->
            [one] Supprimer une { weavero-undo-ann-kind }
            [many] Supprimer { $count } { weavero-undo-ann-kind }
           *[other] Supprimer { $count } { weavero-undo-ann-kind }
        }
        [convert] { $count ->
            [one] Convertir une { weavero-undo-ann-kind }
            [many] Convertir { $count } { weavero-undo-ann-kind }
           *[other] Convertir { $count } { weavero-undo-ann-kind }
        }
        [merge] { $count ->
            [one] Fusionner une { weavero-undo-ann-kind }
            [many] Fusionner { $count } { weavero-undo-ann-kind }
           *[other] Fusionner { $count } { weavero-undo-ann-kind }
        }
        [move] { $count ->
            [one] Déplacer une { weavero-undo-ann-kind }
            [many] Déplacer { $count } { weavero-undo-ann-kind }
           *[other] Déplacer { $count } { weavero-undo-ann-kind }
        }
        [resize] { $count ->
            [one] Redimensionner une { weavero-undo-ann-kind }
            [many] Redimensionner { $count } { weavero-undo-ann-kind }
           *[other] Redimensionner { $count } { weavero-undo-ann-kind }
        }
       *[edit] { $count ->
            [one] Modifier une { weavero-undo-ann-kind }
            [many] Modifier { $count } { weavero-undo-ann-kind }
           *[other] Modifier { $count } { weavero-undo-ann-kind }
        }
    }
weavero-undo-ann-field = { $field ->
        [comment] le commentaire
        [tags] les marqueurs
        [text] le texte
        [pageNumber] le numéro de page
        [fontSize] la taille de police
       *[position] la position
    }
weavero-undo-ann-edit-field = { $count ->
        [one] Modifier { weavero-undo-ann-field } d’une { weavero-undo-ann-kind }
        [many] Modifier { weavero-undo-ann-field } de { $count } { weavero-undo-ann-kind }
       *[other] Modifier { weavero-undo-ann-field } de { $count } { weavero-undo-ann-kind }
    }
weavero-undo-ann-change-color = { $count ->
        [one] Changer la couleur d’une { weavero-undo-ann-kind }
        [many] Changer la couleur de { $count } { weavero-undo-ann-kind }
       *[other] Changer la couleur de { $count } { weavero-undo-ann-kind }
    }
weavero-undo-ann-change = Modification d’annotation
weavero-undo-plain = { $dir ->
        [undo] Annuler
       *[redo] Répéter
    }
weavero-undo-action = { $dir ->
        [undo] Annuler { $label }
       *[redo] Répéter { $label }
    }
weavero-undo-button-tip =
    { $action } ({ $accel })
    Clic droit : historique
weavero-undo-elsewhere = { $place ->
        [paper] { $label } (« { $title } »)
        [paper-library] { $label } (« { $title } », { $library })
       *[library] { $label } ({ $library })
    }
weavero-undo-note-done = { $dir ->
        [undo] Annulé : { $label }
       *[redo] Répété : { $label }
    }
weavero-undo-note-stopped = { $dir ->
        [undo] { $done ->
            [0] Arrêt : impossible d’annuler { $label }
            [one] Arrêt : impossible d’annuler { $label } ({ $done } effectuée)
            [many] Arrêt : impossible d’annuler { $label } ({ $done } effectuées)
           *[other] Arrêt : impossible d’annuler { $label } ({ $done } effectuées)
        }
       *[redo] { $done ->
            [0] Arrêt : impossible de répéter { $label }
            [one] Arrêt : impossible de répéter { $label } ({ $done } effectuée)
            [many] Arrêt : impossible de répéter { $label } ({ $done } effectuées)
           *[other] Arrêt : impossible de répéter { $label } ({ $done } effectuées)
        }
    }
weavero-undo-note-blocked = { $dir ->
        [undo] { $place ->
            [library] Impossible d’annuler { $label } pour l’instant. Annulez d’abord { $later } dans les marque-pages de la bibliothèque.
            [hidden] Impossible d’annuler { $label } pour l’instant. Cliquez d’abord sur Bibliothèque en haut de l’onglet Marque-pages, puis annulez-y { $later }.
            [off] Impossible d’annuler { $label } pour l’instant. Activez d’abord « Afficher l’onglet des marque-pages de la bibliothèque dans le lecteur » dans les réglages de Weavero, puis annulez { $later } dans les marque-pages de la bibliothèque.
            [document] Impossible d’annuler { $label } pour l’instant. Annulez d’abord { $later } dans les marque-pages de ce document.
            [other] Impossible d’annuler { $label } pour l’instant. Annulez d’abord { $later } dans les marque-pages de « { $title } ».
           *[none] Impossible d’annuler { $label } pour l’instant. Annulez d’abord { $later }.
        }
       *[redo] { $place ->
            [library] Impossible de répéter { $label } pour l’instant. Répétez d’abord { $later } dans les marque-pages de la bibliothèque.
            [hidden] Impossible de répéter { $label } pour l’instant. Cliquez d’abord sur Bibliothèque en haut de l’onglet Marque-pages, puis répétez-y { $later }.
            [off] Impossible de répéter { $label } pour l’instant. Activez d’abord « Afficher l’onglet des marque-pages de la bibliothèque dans le lecteur » dans les réglages de Weavero, puis répétez { $later } dans les marque-pages de la bibliothèque.
            [document] Impossible de répéter { $label } pour l’instant. Répétez d’abord { $later } dans les marque-pages de ce document.
            [other] Impossible de répéter { $label } pour l’instant. Répétez d’abord { $later } dans les marque-pages de « { $title } ».
           *[none] Impossible de répéter { $label } pour l’instant. Répétez d’abord { $later }.
        }
    }
weavero-undo-note-steps = { $dir ->
        [undo] Annulé : { $count } étapes
       *[redo] Répété : { $count } étapes
    }
weavero-undo-history = Historique
weavero-undo-history-list = { $dir ->
        [undo] Historique des annulations
       *[redo] Historique des répétitions
    }
weavero-undo-stack = { $stack ->
        [zotero] Bibliothèque
        [reader] Annotations
        [bookmarks-lib] Marque-pages (bibliothèque)
        [bookmarks-doc] Marque-pages (ce document)
        [refs] Références
       *[outline] Table des matières
    }
weavero-undo-ago = { $unit ->
        [now] à l’instant
        [min] il y a { $count } min
        [h] il y a { $count } h
       *[d] il y a { $count } j
    }
weavero-undo-row-reach = { $dir ->
        [undo] { $count ->
            [0] Annuler cette étape
            [one] Annuler cette étape et { $count } étape liée
            [many] Annuler cette étape et les { $count } étapes liées
           *[other] Annuler cette étape et les { $count } étapes liées
        }
       *[redo] { $count ->
            [0] Répéter cette étape
            [one] Répéter cette étape et { $count } étape liée
            [many] Répéter cette étape et les { $count } étapes liées
           *[other] Répéter cette étape et les { $count } étapes liées
        }
    }
weavero-undo-row-tip =
    { $stack } — { $reach }
    Ctrl+clic ou la case : la cocher
weavero-undo-row-tip-plain =
    { $reach }
    Ctrl+clic ou la case : la cocher
weavero-undo-row-dependent = { $kind ->
        [zotero] Zotero suit l’ordre de ses étapes : d’abord celles du dessus
        [reader] { $count ->
            [one] L’étape au-dessus a modifié la même annotation
            [many] Les étapes au-dessus ont modifié les mêmes annotations
           *[other] Les étapes au-dessus ont modifié les mêmes annotations
        }
       *[other] { $count ->
            [one] L’étape au-dessus a touché les mêmes entrées
            [many] Les étapes au-dessus ont touché les mêmes entrées
           *[other] Les étapes au-dessus ont touché les mêmes entrées
        }
    }
weavero-undo-tick-tip = { $state ->
        [auto] { $dir ->
            [undo] Nécessaire à votre choix : annulée avec lui
           *[redo] Nécessaire à votre choix : répétée avec lui
        }
        [on] Cochée
       *[off] { $dir ->
            [undo] Cocher pour annuler avec les autres
           *[redo] Cocher pour répéter avec les autres
        }
    }
weavero-undo-show-older = { $count ->
        [one] Afficher { $count } étape plus ancienne
        [many] Afficher { $count } étapes plus anciennes
       *[other] Afficher { $count } étapes plus anciennes
    }
weavero-undo-more = { $count } autres
weavero-undo-run-selected = { $dir ->
        [undo] Annuler la sélection ({ $count })
       *[redo] Répéter la sélection ({ $count })
    }
weavero-undo-run-tip = { $dir ->
        [undo] Annuler toutes les étapes cochées, dans l’ordre
       *[redo] Répéter toutes les étapes cochées, dans l’ordre
    }

# ---- Reader: comment popup, badges, standalone reader windows (reader.ts) ----
weavero-reader-copy-url = Copier
weavero-reader-copy-url-tip = Copier l’URL dans le presse-papiers
weavero-reader-comment-extra-links = Liens supplémentaires dans le commentaire :
weavero-reader-open-comment-tip = Ouvrir le commentaire
weavero-reader-am-add-comment = Ajouter un commentaire…
weavero-reader-move-to-tab-tip = Déplacer ce lecteur dans un onglet de la fenêtre principale de Zotero
weavero-reader-newtab = Nouvel onglet
weavero-reader-newtab-tip = Nouvel onglet — ouvrir un document de la bibliothèque ({ $shortcut })
weavero-reader-tablist-settings = Paramètres du menu des onglets
weavero-reader-tablist-filetype-tip = Filtrer les onglets par type de fichier joint. Cliquez dans la fenêtre pour filtrer, Alt+clic pour exclure.
weavero-reader-window-minimize = Réduire
weavero-reader-window-maximize = Agrandir
weavero-reader-window-restore = Restaurer
weavero-reader-window-close = Fermer
weavero-reader-app-menu = Ouvrir le menu de l’application
weavero-reader-convert-last-main-window = C’est la dernière fenêtre principale. Ouvrez d’abord une autre fenêtre principale, puis convertissez celle-ci.
weavero-reader-convert-no-documents = Aucun onglet de document à déplacer — une fenêtre de lecteur a besoin d’au moins un onglet PDF, EPUB ou capture ouvert.

# ---- Related items popup in the reader (reader.ts) ----
weavero-related-add-label = Ajouter un document connexe
weavero-related-add-tip = Ajouter un document connexe…
weavero-related-empty = Aucun document connexe.
weavero-related-remove = Retirer
weavero-related-different-libraries = Vous ne pouvez pas associer des documents de bibliothèques différentes.

# ---- Notes: note tabs in reader windows, link editor (reader.ts, note-editor.ts) ----
weavero-note-tab-fallback-title = Note
weavero-note-link-edit-text = Texte
weavero-note-link-edit-text-locked = Le texte reste tel quel : il contient plus que le texte brut d’un seul paragraphe (par exemple une citation, une image ou un passage cité).
weavero-note-link-edit-url = URL
weavero-note-link-edit-apply = Appliquer
weavero-note-link-edit-not-written = Le lien n’a pas été écrit : la note a peut-être changé pendant que ce panneau était ouvert. Copiez l’adresse, puis sélectionnez à nouveau le texte.

# ---- Note outline (note-nav.ts) ----
weavero-notenav-title = Plan
weavero-notenav-filter = Filtrer les titres
weavero-notenav-toggle = Afficher/masquer le plan
weavero-notenav-empty = Aucun titre dans cette note.
weavero-notenav-no-match = Aucun titre ne correspond à la recherche.
weavero-notenav-heading-link-readonly = Cette note est en lecture seule : son titre ne peut pas recevoir d’ancre de lien.
weavero-notenav-heading-link-failed = Le lien vers ce titre n’a pas pu être copié. Réessayez dans un instant.
weavero-notenav-heading-missing = Le titre vers lequel pointe ce lien n’est plus dans la note.

# ---- List All Tabs: libraries, filters, settings (tabs.ts) ----
weavero-tabs-tab-count = { $count ->
        [one] { $count } onglet
        [many] { $count } onglets
       *[other] { $count } onglets
    }
weavero-tabs-annotation-count = { $count ->
        [one] { $count } annotation
        [many] { $count } annotations
       *[other] { $count } annotations
    }
weavero-tabs-library-other = Autre
weavero-tabs-library-fallback = Bibliothèque { $id }
weavero-tabs-library-unnamed = Bibliothèque
weavero-tabs-library-tick = Cliquez pour filtrer sur cette bibliothèque, Alt+clic pour l’exclure. Cliquez à nouveau pour effacer.
weavero-tabs-filetype-button = Filtrer les onglets par type de fichier joint. Cliquez dans la fenêtre pour filtrer, Alt+clic pour exclure.
weavero-tabs-settings-button = Paramètres du menu des onglets
weavero-tabs-filter-clear = Effacer le filtre
weavero-tabs-filter-hint = Alt+clic pour exclure
weavero-tabs-filter-clear-all = Effacer
    .title = Effacer tous les filtres d’onglets (garder cette fenêtre ouverte)
    .aria-label = Effacer tous les filtres d’onglets
weavero-tabs-filter-clear-close = Effacer et fermer
weavero-tabs-filetype-option = { $type } — cliquez pour inclure.
weavero-tabs-filetype-note = Note
weavero-tabs-library-chip = { $name } — cliquez pour n’afficher que cette bibliothèque.
weavero-tabs-tag-chip = { $tag } ({ $count }) — cliquez pour n’afficher que les onglets avec ce marqueur.
weavero-tabs-tag-chip-colors = Couleurs, de gauche à droite : { $libraries }
weavero-tabs-tag-field =
    .placeholder = Filtrer les marqueurs
weavero-tabs-settings-sort-by-library = Trier les onglets par bibliothèque
weavero-tabs-settings-annotation-count = Afficher le nombre d’annotations
weavero-tabs-settings-search-all-sessions = Rechercher dans toutes les sessions
weavero-tabs-settings-search-saved = Rechercher dans les fenêtres et groupes enregistrés
weavero-tabs-settings-filter-tab-bar = Filtrer aussi la barre d’onglets

weavero-tabs-why-more = +{ $count }
weavero-tabs-why-listed-for = Affiché pour : { $labels }
weavero-tabs-why-separator = { ", " }
weavero-tabs-why-tag = marqueur « { $name } »
weavero-tabs-why-tag-parent = marqueur « { $name } » du document parent
weavero-tabs-why-tag-both = marqueur « { $name } » (document et document parent)
weavero-tabs-why-creator = créateur { $name }
weavero-tabs-why-year = année { $year }
weavero-tabs-why-title = titre « { $text } »
weavero-tabs-count-filtered = { $shown } sur { $total }

# ---- Windows: names, Manage Window, rename (tabs.ts, sessions.ts) ----
weavero-window-default-name = Fenêtre { $number }
weavero-window-reader-default-name = Fenêtre de lecteur
weavero-window-reader-default-name-numbered = Fenêtre de lecteur { $number }
weavero-window-anchor-name = { $name } (ancre)
weavero-window-count = { $count ->
        [one] { $count } fenêtre
        [many] { $count } fenêtres
       *[other] { $count } fenêtres
    }
weavero-window-editor-title = Gérer la fenêtre
weavero-window-editor-kind = { $kind ->
        [reader] Fenêtre de lecteur
        [anchor] Fenêtre principale (ancre)
       *[main] Fenêtre principale
    }
weavero-window-editor-active = Active
weavero-window-editor-name = Nom
weavero-window-editor-reset = Utiliser le nom par défaut ({ $name })
weavero-window-rename-title = Renommer la fenêtre
weavero-window-rename-default-title = Renommer
weavero-window-rename-ok = OK
weavero-window-save-no-tabs = Cette fenêtre n’a aucun onglet à enregistrer.
weavero-window-save-last-main = C’est la dernière fenêtre principale — ouvrez d’abord une autre fenêtre principale, puis enregistrez celle-ci.
weavero-window-save-no-documents = Cette fenêtre n’a aucun onglet de document à enregistrer.
weavero-window-move-no-tabs = Cette fenêtre n’a aucun onglet à déplacer.
weavero-window-move-last-main = C’est la dernière fenêtre principale — elle ne peut pas être déplacée vers une autre session.
weavero-window-move-no-documents = Cette fenêtre n’a aucun onglet de document à déplacer.
weavero-tab-move-session-last-window = C’est la seule fenêtre : son dernier onglet ne peut pas être déplacé vers une autre session.
weavero-tab-move-session-read-only = Le fichier des sessions d’onglets n’a pas pu être écrit : rien n’a été déplacé.
weavero-sessions-unsaved = Weavero n’a pas pu lire vos sessions d’onglets au démarrage de Zotero : les modifications faites maintenant ne sont pas enregistrées, et les onglets fermés en changeant de session ne sont conservés que jusqu’à la fermeture de Zotero. Le fichier est intact. Redémarrez Zotero pour réessayer.
weavero-windows-unread = Weavero n’a pas pu lire quelles fenêtres étaient ouvertes à la dernière fermeture de Zotero : elles n’ont donc pas été rouvertes. Leur liste est conservée. Redémarrez Zotero pour réessayer.
weavero-windows-unsaved = Weavero n’a pas pu enregistrer quelles fenêtres et quels onglets sont ouverts : leur fichier n’a pas pu être écrit. Tant que c’est le cas, le prochain démarrage de Zotero risque de ne pas tous les rouvrir.
weavero-session-coming = Des fenêtres et des onglets sont encore en cours de restauration. La session changera dès qu’ils seront tous là.
weavero-session-not-changed = La session n’a pas été changée : des fenêtres ou des onglets sont encore en cours de restauration. Rien n’a été fermé. Réessayez dans un instant.
weavero-session-not-recorded = La session n’a pas été changée : Weavero n’a pas pu enregistrer tous les onglets ouverts. Rien n’a été fermé. Réessayez dans un instant.
weavero-session-not-whole = La session n’a pas pu être ouverte entièrement. Rien de ce qu’elle contient n’est perdu : Weavero la conserve telle qu’elle était enregistrée. Ouvrez-la de nouveau pour réessayer.
weavero-window-stays-open = Cette fenêtre n’a pas pu être fermée : elle reste ouverte. Ses onglets sont aussi là où vous les avez déplacés ou enregistrés. Pour la fermer, réessayez.
weavero-reader-doc-not-open = { $known ->
        [yes] « { $title } » n’a pas pu être ouvert pendant la restauration de vos fenêtres. Weavero le garde avec sa fenêtre et réessaiera à la prochaine restauration de celle-ci.
       *[no] Un document n’a pas pu être ouvert pendant la restauration de vos fenêtres. Weavero le garde avec sa fenêtre et réessaiera à la prochaine restauration de celle-ci.
    }
weavero-reader-newtab-none = Rien que Zotero puisse ouvrir dans un onglet : { $titles }

# ---- Saved windows (tabs.ts) ----
weavero-savedwin-header = Fenêtres enregistrées
weavero-savedwin-reopen = Rouvrir cette fenêtre enregistrée
weavero-savedwin-remove-tab = Retirer cet onglet de la fenêtre enregistrée
weavero-savedwin-default-name = { $kind ->
        [reader] Fenêtre de lecteur
       *[main] Fenêtre
    }
weavero-savedwin-rename-title = Renommer la fenêtre enregistrée
weavero-savedwin-tab-gone = { $named ->
        [yes] { $title } (introuvable)
       *[no] Document introuvable
    }
weavero-savedwin-reopen-gone = Aucun des documents de cette fenêtre enregistrée n’existe plus.
weavero-savedwin-reopen-notes-only = Cette fenêtre enregistrée ne contient que des notes — une fenêtre de lecteur a besoin d’au moins un onglet de document.
weavero-savedwin-reopen-open = Chacun des documents de cette fenêtre enregistrée est déjà ouvert dans sa propre fenêtre. La fenêtre enregistrée reste dans la liste.
weavero-savedwin-reopen-failed = Cette fenêtre enregistrée n’a pas pu être ouverte. Elle reste dans la liste.
weavero-newreaderwin-nothing = Rien à ouvrir dans une fenêtre de lecteur : choisissez au moins un document avec un PDF, un EPUB ou une capture.

weavero-menu-view-recently-closed-windows =
    .label = Fenêtres récemment fermées
weavero-recently-closed-header = Récemment fermés
weavero-recently-closed-reopen = Rouvrir cette fenêtre ou ce groupe
weavero-menu-recently-closed-reopen-before-quit =
    .label = Rouvrir les { $count } fenêtres fermées avant de quitter
weavero-menu-recently-closed-remove =
    .label = Retirer de la liste des éléments récemment fermés
weavero-menu-recently-closed-clear =
    .label = Vider la liste des éléments récemment fermés

# ---- Tab sessions (sessions.ts) ----
weavero-session-default-name = Session { $date }
weavero-session-unnamed = Session
weavero-session-dot = S
weavero-session-current = Session actuelle
weavero-session-current-tip = Clic droit pour renommer cette session
weavero-bm-session-switch-title = Changer de session
weavero-bm-session-switch-confirm = Passer à « { $to } » ? Les onglets et fenêtres ouverts se ferment ; ils restent enregistrés dans « { $from } ».
weavero-bm-session-switch-button = Changer
weavero-bm-session-current-tip = Session actuelle
weavero-bm-session-off-tip = Les sessions d’onglets sont désactivées
weavero-bm-session-unreadable = Les sessions enregistrées n’ont pas pu être lues ; impossible de changer de session pour le moment.
weavero-session-created = Créée : { $date }
weavero-session-last-used = Dernière utilisation : { $date }
weavero-session-header = Sessions
weavero-session-sort-button = Trier les sessions
weavero-session-sort-direction = { $order } (cliquez pour inverser)
weavero-session-sort-order = { $order ->
        [oldest] Les plus anciennes d’abord
        [newest] Les plus récentes d’abord
        [az] De A à Z
        [za] De Z à A
        [leastRecent] Les moins récemment utilisées d’abord
        [mostRecent] Les plus récemment utilisées d’abord
        [ascending] Croissant
       *[descending] Décroissant
    }
weavero-session-new = Nouvelle session
    .title = Ouvrir un espace de travail vierge comme nouvelle session (la session actuelle reste enregistrée ci-dessous)
weavero-session-row-current = Session actuelle — se met à jour automatiquement quand vous ouvrez et fermez des onglets
weavero-session-row-switch = Passer à cette session
weavero-session-twisty = { $state ->
        [expanded] Réduire
       *[collapsed] Afficher les onglets
    }
weavero-session-untitled = Session sans titre
weavero-session-date-line = { $sort ->
        [created] Créée : { $date }
       *[lastUsed] Dernière utilisation : { $date }
    }
weavero-session-tab-untitled = Sans titre
weavero-session-auto-tag = auto
weavero-session-rename-title = Renommer la session
weavero-session-rename-label = Nom de la session :
weavero-session-delete-title = Supprimer la session
weavero-session-delete-confirm = { $saved ->
        [0] Supprimer la session enregistrée « { $name } » ?
        [one] Supprimer la session enregistrée « { $name } » ? Sa fenêtre enregistrée est conservée et s’affiche avec la session actuelle.
        [many] Supprimer la session enregistrée « { $name } » ? Ses { $saved } fenêtres enregistrées sont conservées et s’affichent avec la session actuelle.
       *[other] Supprimer la session enregistrée « { $name } » ? Ses { $saved } fenêtres enregistrées sont conservées et s’affichent avec la session actuelle.
    }
weavero-session-remove-window-confirm = { $count ->
        [one] Retirer cette fenêtre ({ $count } onglet) de « { $name } » ?
        [many] Retirer cette fenêtre ({ $count } onglets) de « { $name } » ?
       *[other] Retirer cette fenêtre ({ $count } onglets) de « { $name } » ?
    }

# ---- Tab groups (tab-groups.ts) ----
weavero-tabgroup-move-new-reader-window = Déplacer vers une nouvelle fenêtre de lecteur
weavero-tabgroup-move-new-group-reader-window = Déplacer vers un nouveau groupe dans une nouvelle fenêtre de lecteur
weavero-tabgroup-move-new-main-window = Déplacer vers une nouvelle fenêtre principale
weavero-tabgroup-move-new-group-main-window = Déplacer vers un nouveau groupe dans une nouvelle fenêtre principale
weavero-tabgroup-new-reader-window = Nouvelle fenêtre de lecteur
weavero-tabgroup-new-main-window = Nouvelle fenêtre principale
weavero-tabgroup-unnamed-short = Groupe
weavero-tabgroup-unnamed = Groupe sans nom
weavero-tabgroup-rename-title = Renommer le groupe d’onglets
weavero-tabgroup-rename-placeholder = Nom du groupe
weavero-tabgroup-name-placeholder = Exemple : revue de littérature
weavero-tabgroup-status = { $state ->
        [active] Actif
       *[saved] Enregistré
    }
weavero-tabgroup-home-window = dans { $name }
weavero-tabgroup-color = { $color ->
        [purple] violet
        [cyan] cyan
        [orange] orange
        [yellow] jaune
        [pink] rose
        [green] vert
        [gray] gris
        [red] rouge
       *[blue] bleu
    }
weavero-tabgroup-saved-header = Groupes d’onglets enregistrés
weavero-tabgroup-reopen = Rouvrir ce groupe enregistré

## ---- Added at the merge of refs, l10n and notecite into main (2026-11-20):
## references in your library, the split corner's Close Tab, the default
## attachment's marks, citations after Zotero links in notes.

weavero-pref-relations-references =
    .label = Marquer les références que vous avez dans les fenêtres de citation d’un PDF
weavero-pref-relations-references-desc = Marque les références présentes, avec des boutons pour les ouvrir.
weavero-pref-relations-references-marks =
    .label = Marquer les entrées de la liste de références
weavero-pref-relations-references-marks-desc = Un point près des références présentes, un anneau près des autres.
weavero-pref-relations-references-author =
    .label = Afficher l’affiliation et les références d’un auteur sur la première page
weavero-pref-relations-references-author-desc = Pointez un nom sous le titre, ou la marque à côté.
# The card on the mark beside an author's name. $names: "A. Lostrel, B. Mirov"; $n: how many are not named (2 or more).
weavero-mark-card-shared = Partagé avec { $names }
weavero-mark-card-shared-more = Partagé avec { $names } et { $n } autres
# The card on an author's name under the title: the paper's references by that name. $n: how many, $total: the whole list.
weavero-author-card-count = { $n } sur { $total } références à ce nom
weavero-author-card-none = Aucune référence à ce nom dans la liste de cet article.
# $n: references that print the last name alone.
weavero-author-card-maybe = { $n } possible(s), nom de famille seul
# $n: references whose list of authors is cut.
weavero-author-card-cut =
    { $n ->
        [one] { $n } autre finit par « et al. » et peut inclure cet auteur.
       *[other] { $n } autres finissent par « et al. » et peuvent inclure cet auteur.
    }
# $n: references that print the name where no author was read (an editor, a title, a list read in part).
weavero-author-card-unread =
    { $n ->
        [one] { $n } autre imprime ce nom hors des auteurs que Weavero a pu lire.
       *[other] { $n } autres impriment ce nom hors des auteurs que Weavero a pu lire.
    }
weavero-pref-relations-references-section =
    .label = « Références » dans le panneau du document du lecteur
weavero-pref-relations-references-section-desc = La liste des références de l’article et combien vous en avez.
weavero-pref-relations-references-citedby =
    .label = « Articles citants » dans le panneau du document
weavero-pref-relations-references-citedby-desc = Articles qui le citent ; son DOI est envoyé à OpenAlex. <a data-l10n-name="guide-link">En savoir plus</a>
# The section's name until 1.4.0-beta.3, for the search of Zotero's Settings only: never shown.
weavero-pref-relations-references-citedby-search = Cité par
weavero-pref-relations-references-setlists =
    .label = Listes pour une collection ou plusieurs documents
weavero-pref-relations-references-setlists-desc = Panneau du document : travaux communs, citants et absents.
weavero-pref-relations-references-citedby-auto =
    .label = Demander automatiquement les articles citants à OpenAlex
weavero-pref-relations-references-citedby-auto-desc = Aussi : articles semblables, citations, prépublications et références d’OpenAlex.
weavero-pref-relations-references-card-buttons = Boutons de la fiche de référence :
weavero-pref-relations-references-card-tab =
    .label = Nouvel onglet
weavero-pref-relations-references-card-split =
    .label = Vue scindée
weavero-pref-relations-references-card-window =
    .label = Nouvelle fenêtre
weavero-pref-relations-references-card-external =
    .label = Visionneuse externe
weavero-pref-relations-references-card-online =
    .label = Afficher en ligne
weavero-pref-relations-references-card-buttons-desc = Les boutons sous la carte d’un article, dans Références et Flux.
# Build Zotero's structure data for all PDFs (modules/sdt-build.ts, citations M5).
weavero-pref-relations-references-sdt-build =
    .label = Construire les données de structure de Zotero pour tous les PDF
weavero-pref-relations-references-sdt-build-desc = Prépare la structure des PDF en votre absence. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-sdt-build-warn-title = Construire les données de structure de tous vos PDF ?
weavero-sdt-build-warn-intro =
    { $count ->
        [0] Chaque PDF a déjà ses données de structure.
        [one] Zotero va construire les données de structure de { $count } PDF qui n’en a pas.
       *[other] Zotero va construire les données de structure des { $count } PDF qui n’en ont pas.
    }
weavero-sdt-build-warn-time = Durée : environ { $time } en arrière-plan, seulement quand vous n’utilisez pas l’ordinateur.
weavero-sdt-build-warn-disk = Disque : environ { $disk } de plus, dans un fichier à côté de chaque PDF.
weavero-sdt-build-warn-sync = Rien n’est synchronisé ni envoyé : chaque ordinateur construit les siennes.
weavero-sdt-build-warn-cache = Le cache de Zotero lui-même (.zotero-sdt-cache), supprimable à tout moment.
weavero-sdt-build-warn-ok = Construire
weavero-sdt-build-dur =
    { $unit ->
        [minutes] { $lo } à { $hi } minutes
        [days] { $lo } à { $hi } jours
       *[hours] { $lo } à { $hi } heures
    }
weavero-sdt-build-dur-one =
    { $unit ->
        [minutes] { $n ->
            [0] { $n } minutes
            [one] { $n } minute
           *[other] { $n } minutes
        }
        [days] { $n ->
            [0] { $n } jours
            [one] { $n } jour
           *[other] { $n } jours
        }
       *[hours] { $n ->
            [0] { $n } heures
            [one] { $n } heure
           *[other] { $n } heures
        }
    }
weavero-sdt-build-size =
    { $lo } à { $hi } { $unit ->
        [GB] Go
       *[MB] Mo
    }
weavero-sdt-build-size-one =
    { $n } { $unit ->
        [KB] Ko
        [GB] Go
       *[MB] Mo
    }
weavero-sdt-build-status-counting = Décompte de vos PDF : { $done } sur { $total }…
weavero-sdt-build-status-run =
    { $wait ->
        [reader] En attente pendant l’ouverture d’un PDF : { $done } PDF sur { $total }, reste environ { $left }.
        [busy] En attente pendant que Zotero lit un autre PDF : { $done } PDF sur { $total }, reste environ { $left }.
        [memory] En attente tant que la mémoire est faible : { $done } PDF sur { $total }, reste environ { $left }.
        [active] En attente tant que vous utilisez l’ordinateur : { $done } PDF sur { $total }, reste environ { $left }.
       *[none] Construction : { $done } PDF sur { $total }, reste environ { $left }.
    }
weavero-sdt-build-status-start = En attente de démarrage.
weavero-sdt-build-status-paused = En pause.
weavero-sdt-build-status-zotero = Zotero construit lui-même les données de structure de vos PDF.
weavero-sdt-build-pause = Mettre en pause
weavero-sdt-build-resume = Reprendre
weavero-sdt-build-stop = Arrêter
weavero-sdt-build-status-uptodate = Les données de structure sont à jour
weavero-sdt-build-status-later =
    { $n ->
        [one] { $n } PDF reste pour la prochaine passe.
       *[other] { $n } PDF restent pour la prochaine passe.
    }
weavero-sdt-build-details = Détails…
weavero-sdt-stats-title = Vos bibliothèques
weavero-sdt-stats-pdfs = PDF : { $n }
weavero-sdt-stats-built = Avec données de structure : { $n }
weavero-sdt-stats-failed = Illisibles par Zotero : { $n }
weavero-sdt-stats-other = Non construits pour une autre raison : { $n }
weavero-sdt-stats-todo = Pas encore construits : { $n }
weavero-sdt-stats-disk = Espace disque utilisé : { $size }
weavero-sdt-stats-missing = PDF sans données de structure : { $n }
weavero-sdt-stats-time = Durée estimée pour les construire : { $time }
weavero-sdt-stats-space = Espace disque estimé : { $size }
weavero-sdt-det-title = Construction des données de structure
weavero-sdt-det-progress = Progression
weavero-sdt-det-off = La construction est désactivée.
weavero-sdt-det-run = Cette passe : { $done } PDF examinés sur { $total }, { $built } construits.
weavero-sdt-det-current = En cours : { $title }
weavero-sdt-det-left = Temps restant : environ { $left }
weavero-sdt-det-failed-title = PDF que Zotero n’a pas pu lire
weavero-sdt-det-other-title = PDF non construits pour une autre raison
weavero-sdt-det-none = Aucun.
weavero-sdt-det-more =
    { $n ->
        [one] … et { $n } PDF de plus.
       *[other] … et { $n } PDF de plus.
    }
weavero-sdt-det-why =
    { $why ->
        [file] son fichier n’est pas sur cet ordinateur
        [library] dans une bibliothèque exclue de la construction
        [slow] non construit en { $min } minutes
       *[other] pas encore construit
    }
weavero-sdt-det-why-after = { " " }— { $why }
weavero-sdt-det-show = Montrer dans la bibliothèque
# Remove Built Data (modules/sdt-build.ts): see en-US.
weavero-pref-relations-references-sdt-clean-desc = Supprime données construites et caches ; refaits au besoin.
weavero-sdt-clean-measuring = Mesure des données construites…
weavero-sdt-clean-size =
    { $index ->
        [yes] { $count ->
            [0] Données construites : { $size } (« Articles citants »)
            [1] Données construites : { $size } ({ $count } document, « Articles citants »)
           *[other] Données construites : { $size } ({ $count } documents, « Articles citants »)
        }
       *[no] { $count ->
            [0] Données construites : { $size }
            [1] Données construites : { $size } ({ $count } document)
           *[other] Données construites : { $size } ({ $count } documents)
        }
    }
weavero-sdt-clean-button = Supprimer les données construites…
weavero-sdt-clean-running = Suppression des données construites : { $done } documents sur { $total }…
weavero-sdt-clean-done =
    { $count ->
        [0] Données construites supprimées : { $size }.
        [1] Données construites supprimées : { $size } ({ $count } document).
       *[other] Données construites supprimées : { $size } ({ $count } documents).
    }
weavero-sdt-clean-done-failed =
    { $failed ->
        [1] Données construites supprimées : { $size }. { $failed } fichier n’a pas pu être supprimé : un autre programme l’utilise peut-être. Réessayez plus tard.
       *[other] Données construites supprimées : { $size }. { $failed } fichiers n’ont pas pu être supprimés : un autre programme les utilise peut-être. Réessayez plus tard.
    }
weavero-sdt-clean-warn-title = Supprimer les données construites ?
weavero-sdt-clean-warn-intro =
    { $count ->
        [0] { $size } seront supprimés : les caches de Weavero et l’index « Articles citants ».
        [1] { $size } seront supprimés : le fichier .zotero-sdt-cache de { $count } document et l’index « Articles citants ».
       *[other] { $size } seront supprimés : les fichiers .zotero-sdt-cache de { $count } documents et l’index « Articles citants ».
    }
weavero-sdt-clean-warn-back = Rien n’est perdu : tout est reconstruit quand vous l’ouvrez dans son lecteur.
weavero-sdt-clean-warn-off = « Construire les données de structure de Zotero pour tous les PDF » est désactivé.
weavero-sdt-clean-warn-kept = Vos propres données restent : plans, marque-pages, groupes d’onglets, sessions.
weavero-sdt-clean-warn-ok = Supprimer
# Cited by paused for the free space on the disk of Zotero's data directory ($free,
# $min: sizes as Settings writes them), or writes of its index that failed lately
# ($count files): Settings' note under Remove Built Data (cited-by.ts
# _wvCbDiskNoteL10n; code review safety-5).
weavero-citedby-low-disk = « Articles citants » est en pause : { $free } libres, moins de { $min }.
weavero-citedby-write-failed =
    { $count ->
        [one] « Articles citants » n’a pas pu enregistrer récemment { $count } fichier de son index. Vérifiez l’espace libre et les permissions du répertoire de données de Zotero.
       *[other] « Articles citants » n’a pas pu enregistrer récemment { $count } fichiers de son index. Vérifiez l’espace libre et les permissions du répertoire de données de Zotero.
    }
weavero-menu-split-close-tab =
    .label = Fermer l’onglet
weavero-refs-act-tab =
    .title = Ouvrir dans un nouvel onglet
weavero-refs-act-window =
    .title = Ouvrir dans une nouvelle fenêtre
weavero-refs-act-split =
    .title = Ouvrir en vue scindée
# New Tab / Split View greyed: Zotero is set to open this kind of file in another
# application (Settings > General > Reader, "Open PDFs using"); a tab cannot show it.
weavero-refs-act-external =
    .title = Zotero ouvre ce fichier dans une autre application (Paramètres → Général → Lecteur)
weavero-refs-act-library =
    .title = Montrer dans la bibliothèque
weavero-refs-act-viewer =
    .title = Ouvrir avec une visionneuse externe
weavero-refs-act-online =
    .title = Afficher en ligne
weavero-refs-act-more =
    .title = Plus
weavero-open-go-tab = Aller à l’onglet ouvert « { $title } »
weavero-open-go-tab-in = Aller à l’onglet ouvert « { $title } » dans { $window }
weavero-open-go-reader-window = Aller à sa fenêtre de lecture, { $window }
weavero-open-beside-go = Affiché à côté de cet article : aller à « { $title } »
weavero-open-split-move = Placer l’onglet ouvert « { $title } » à côté de cet article
weavero-open-also = Aussi ouvert dans { $places }
weavero-open-this-window = cette fenêtre
weavero-menu-refs-show-in =
    .label = Montrer dans { $library }
weavero-menu-refs-show-in-current =
    .label = Montrer dans { $library } (la bibliothèque de cet article)
weavero-refs-bibmark =
    .title = { $where ->
        [other] { $others ->
            [0] Seulement dans { $library }
            [1] Seulement dans { $library } et une autre bibliothèque
           *[other] Seulement dans { $library } et { $others } autres bibliothèques
        }
       *[here] Dans vos bibliothèques ({ $library })
    }, { $pdf ->
        [yes] { $file ->
            [epub] avec un EPUB
           *[pdf] avec un PDF
        }.{ "\u000A" }Cliquez pour ses détails et où l’ouvrir.
       *[no] sans PDF.{ "\u000A" }Cliquez pour ses détails.
    }
weavero-menu-refs-more =
    .label = Afficher { $count } de plus
weavero-menu-refs-attachments =
    .label = { $count ->
        [one] Pièce jointe
       *[other] Pièces jointes
    }
weavero-menu-refs-notes =
    .label = { $count ->
        [one] Note
       *[other] Notes
    }
weavero-refs-att-missing = Fichier introuvable
weavero-refs-header =
    .label = { $state ->
        [counted] { $total ->
            [one] { $total } référence
           *[other] { $total } références
        }
       *[none] Références
    }
weavero-refs-sidenav =
    .tooltiptext = Références (Weavero)
weavero-refs-sec-fulltext = D’après le texte intégral du PDF. Ouvrez le PDF pour la liste exacte.
weavero-refs-sec-fulltext-open = D’après le texte intégral du PDF. Cliquez pour ouvrir le PDF et obtenir la liste exacte.
weavero-refs-sec-notext = Le texte de ce PDF est illisible, ses références ne peuvent donc pas être listées.
weavero-refs-sec-reading = Zotero lit ce PDF…
weavero-refs-sec-reading-percent = Zotero lit ce PDF : { $percent } %…
weavero-refs-sec-library = Les références de ce PDF s’afficheront ici dès que Weavero aura lu votre bibliothèque.
weavero-refs-sec-library-failed = Weavero n’a pas pu lire votre bibliothèque ; les références de ce PDF ne peuvent donc pas être affichées. Pour réessayer, sélectionnez ou ouvrez de nouveau l’article dans une minute.
weavero-refs-online-nopdf = Ce document n’a pas de PDF où lire ses références.
weavero-refs-online-get = Obtenir les références auprès de Crossref
weavero-refs-online-busy = Demande à Crossref…
weavero-refs-online-get-tip = Envoie à Crossref le DOI du document, puis les DOI de ses références, pour leurs titres et leurs auteurs.
weavero-refs-online-failed =
    { $why ->
        [http] Crossref a répondu par une erreur (HTTP { $status }).
        [timeout] Crossref n’a pas répondu à temps.
        [offline] Crossref est injoignable.
       *[other] Crossref n’a pas répondu.
    }
weavero-refs-online-notitles = Crossref n’a pas envoyé les titres manquants.
weavero-refs-online-unsure = Certains DOI n’ont pas pu être vérifiés et sont omis.
weavero-refs-online-kept = De Crossref, { $date }.
weavero-refs-online-none = Crossref ne liste aucune référence pour cet article ({ $date }).
weavero-refs-online-unknown = Crossref n’a pas cet article ({ $date }).
weavero-refs-online-again-tip = La liste de Crossref est conservée 30 jours. Cliquez pour la redemander maintenant.
weavero-refs-cited-on = Citée p.
weavero-refs-cited-page = Montrer la p. { $page } dans le PDF
weavero-refs-cites-col =
    .title = Où cet article cite cette référence : les endroits du texte que Zotero relie à elle
weavero-refs-cites-col-head = Citée · { $count }
weavero-refs-cites-col-place = { $n ->
        [1] p. { $page }
       *[other] p. { $page } ({ $n })
    }
weavero-refs-cites-row-place = { $n ->
        [1] { $page }
       *[other] { $page } ({ $n })
    }
weavero-refs-cites-more-place = { $place } · { $sentence }
weavero-refs-web-tip =
    .title = { $how ->
        [link] Introuvable dans vos bibliothèques.{ "\u000A" }Cliquez pour l’ouvrir dans votre navigateur : { $url }
       *[lookup] Introuvable dans vos bibliothèques.{ "\u000A" }Cliquez pour la chercher en ligne (Crossref, sinon une recherche Google Scholar).
    }
weavero-citedby-header =
    .label = { $state ->
        [counted] { $count ->
            [one] { $count } article citant
           *[other] { $count } articles citants
        }
       *[none] Articles citants
    }
weavero-citedby-part = Décompte d’OpenAlex : { $count }. Chargés dans cette liste : { $listed }.
weavero-citedby-sidenav =
    .tooltiptext = Articles citants (Weavero)
weavero-conn-header =
    .label = Connexions
weavero-conn-sidenav =
    .tooltiptext = Connexions (Weavero)
weavero-conn-window =
    .tooltiptext = Ouvrir la fenêtre Connexions
weavero-conn-menu-four =
    .label = Afficher en quatre sections
weavero-conn-menu-one =
    .label = Afficher en une seule section
weavero-conn-unknown = { $state ->
        [reading] { $kind ->
            [references] … Références
            [citing] … Articles citants
            [links] … Liens de document
           *[backlinks] … Rétroliens
        }
       *[failed] { $kind ->
            [references] Références
            [citing] Articles citants
            [links] Liens de document
           *[backlinks] Rétroliens
        }
    }
weavero-conn-note = { $what ->
        [noindex] pas encore prêt
        [off] désactivé
        [reading] lecture du PDF
        [part] pour l’instant
        [yours] d’après vos PDF
       *[failed] lecture impossible
    }
weavero-conn-note-why = { $why ->
        [pdfs] Il peut y en avoir d’autres : Weavero lit encore vos PDF ({ $done } sur { $total }).
        [asking] Il peut y en avoir d’autres : la liste des articles citants d’OpenAlex est en cours de chargement.
        [asked] D’autres vont suivre : la liste des articles citants d’OpenAlex est en cours de chargement ({ $done } sur { $total }).
       *[list] Il y en a d’autres : { $done } des { $total } articles citants sont chargés.
    }
weavero-conn-page = { $more ->
        [yes] À la page { $page } : { $shown } sur { $count }
       *[no] À la page { $page }
    }
weavero-conn-nothing = Ni référence, ni article citant, ni lien.
weavero-conn-all = Tout afficher ({ $count })
weavero-conn-suggested =
    { $count ->
        [1] 1 suggestion
       *[other] { $count } suggestions
    }
weavero-conn-suggested-base =
    { $alone ->
        [yes] Cet article seul
       *[no] { $count ->
            [1] Cet article et le vôtre qui lui est lié
           *[other] Cet article et vos { $count } qui lui sont liés
        }
    }
weavero-conn-suggested-all-tip = Les affiche tous dans l’onglet Suggestions
weavero-conn-suggested-tab = Ouvrir dans l’onglet Suggestions
weavero-conn-less = Afficher moins
weavero-conn-links-order = { $kind ->
        [links] Dans cet ordre : ceux de ses notes, puis ceux de ses annotations
       *[backlinks] Dans cet ordre : ceux vers le document lui-même, puis vers ses fichiers et leurs annotations, puis vers ses notes
    }
weavero-conn-over-refs =
    { $count ->
        [1] 1 référence
       *[other] { $count } références
    }
weavero-conn-over-citing =
    { $count ->
        [1] 1 article citant
       *[other] { $count } articles citants
    }
weavero-conn-over-papers =
    { $count ->
        [1] 1 article
       *[other] { $count } articles
    }
weavero-conn-over-of = de { $what }
weavero-conn-over-list =
    { $kind ->
        [references] références
       *[citing] articles citants
    }
weavero-conn-over-way =
    { $kind ->
        [references] cités
       *[citing] citants
    }
weavero-conn-over-this = { $year }, cet article
weavero-conn-over-before =
    { $form ->
        [short] < { $year }
       *[long] avant { $year }
    }
weavero-conn-over-part =
    { $part ->
        [journal] Revues
       *[author] Auteurs
    }
weavero-conn-over-more = { $count } de plus
weavero-conn-over-lacks = Inconnu : { $what }
weavero-conn-over-lack =
    { $part ->
        [year] année de { $count }
        [journal] revue de { $count }
       *[author] auteurs de { $count }
    }
weavero-conn-over-gone =
    { $count ->
        [1] 1 article rétracté, compté aussi parmi les autres.
       *[other] { $count } articles rétractés, comptés aussi parmi les autres.
    }
weavero-conn-over-early =
    { $count ->
        [1] 1 article citant est daté d’avant { $year }
       *[other] { $count } articles citants sont datés d’avant { $year }
    }
weavero-conn-over-partly = Tous les articles citants ne sont pas listés : { $shown } sur { $count }
weavero-conn-shown = { $shown } sur { $name }
weavero-conn-from = { $where ->
        [comment-page] { $mine ->
            [yes] dans votre commentaire p. { $page }
           *[no] dans un commentaire p. { $page }
        }
        [comment] { $mine ->
            [yes] dans votre commentaire
           *[no] dans un commentaire
        }
        [here] dans cette note
       *[note] dans la note « { $note } »
    }
weavero-conn-back = { $what ->
        [note-to] une note, lien vers { $to }
        [comment] un commentaire dans { $paper }
       *[note] une note
    }
weavero-pref-connections-window =
    .label = Fenêtre Connexions
weavero-pref-connections-window-desc = Articles cités et citants, sur une carte ; les DOI vont à OpenAlex. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-suggested-tab =
    .label = Onglet Suggestions
weavero-pref-suggested-tab-desc = Des articles proches des vôtres ; les DOI ne vont à OpenAlex que sur un clic.
weavero-pref-library-overview =
    .label = Onglet Vue d’ensemble (essai)
weavero-pref-library-overview-desc = Nouveau, peut changer ; compté sur votre ordinateur. <a data-l10n-name="guide-link">Envoyer vos retours</a>
weavero-pref-connections-title = Références, articles citants et liens dans le panneau du document
weavero-pref-connections-one =
    .label = Une seule section : Connexions
weavero-pref-connections-one-desc = Un résumé des quatre ; chaque liste complète est à un clic.
weavero-pref-connections-four =
    .label = Quatre sections
weavero-pref-connections-four-desc = Références, Articles citants, Liens de document et Rétroliens, au complet.
weavero-citedby-row = { $title }
    Cliquez pour ouvrir cet article à sa référence au document.
weavero-citedby-uncertain = Plusieurs documents de vos bibliothèques pourraient être celui que cet article cite. Choisissez-le depuis la référence, dans l’article.
# Citing Papers of a book: the paper cites a chapter of it, not the book. A line of the tooltips and of the card.
weavero-citedby-chapter = Cite un chapitre de ce livre
weavero-citedby-building = Lecture des listes de références de vos PDF en cours : { $done } sur { $total }…
weavero-citedby-more = Afficher { $count } de plus
weavero-citedby-more-yours = Afficher { $count } de plus ({ $left } restants, dont { $mine } dans vos bibliothèques)
weavero-citedby-online-find = Afficher les articles citants présents seulement en ligne
weavero-citedby-online-busy = Recherche des articles citants sur OpenAlex…
weavero-citedby-online-next = Obtenir les { $count } suivants auprès d’OpenAlex
weavero-citedby-kept = Selon { $source }, { $date }.
weavero-citedby-kept-part = Selon { $source }, { $date } : { $read } sur { $count }.
weavero-citedby-again = Redemander
weavero-citedby-asking = Demande en cours…
weavero-citedby-again-tip = La réponse d’OpenAlex est conservée 30 jours. Cliquez pour la redemander maintenant.
weavero-citedby-online-nodoi = Pas de DOI, donc pas de comparaison avec OpenAlex.
# SciX, the new name of NASA ADS, asked with the user's own key after OpenAlex: the line that asks it by a press; what it gave or why not, after OpenAlex's own words
# in the last line ($count: how many papers it alone lists).
weavero-citedby-ads-find = Demander aussi à SciX (NASA ADS)
weavero-citedby-ads =
    { $state ->
        [more] SciX (NASA ADS) : { $count } de plus ({ $date }).
        [key] SciX (NASA ADS) a refusé votre clé : vérifiez-la dans les paramètres.
        [budget] SciX (NASA ADS) : les requêtes du jour sont épuisées.
        [rate] SciX (NASA ADS) est occupé : réessayez plus tard.
        [busy] Demande à SciX (NASA ADS)…
       *[failed] SciX (NASA ADS) n’a pas répondu.
    }
weavero-citedby-source-pdf = Listes de références de vos PDF
weavero-citedby-source-tip =
    { $source ->
        [pdf] Articles dont la liste de références, lue dans un PDF de vos bibliothèques, contient ce document
        [ads] Articles que SciX (NASA ADS) indique comme citant ce document
       *[openalex] Articles qui citent ce document selon OpenAlex
    }
weavero-citedby-sources =
    { $count ->
        [1] Source : { $sources }
       *[other] Sources : { $sources }
    }
weavero-citedby-online-failed =
    { $why ->
        [http] OpenAlex a répondu par une erreur (HTTP { $status }).
        [timeout] OpenAlex n’a pas répondu à temps.
        [offline] OpenAlex est injoignable.
       *[other] OpenAlex n’a pas répondu.
    }
weavero-citedby-online-capped = Sans clé, OpenAlex ne donne que les { $read } premiers de ces { $count } articles citants.
weavero-citedby-online-unknown = OpenAlex n’a pas cet article ({ $date }).
weavero-citedby-online-zero = OpenAlex ne liste aucun article citant ({ $date }).
weavero-citedby-online-allyours = Tous les articles citants d’OpenAlex sont dans vos bibliothèques ({ $date }).
weavero-citedby-online-limit = OpenAlex est occupé ou a atteint sa limite du jour. Réessayez plus tard.
weavero-citedby-oa-lag = OpenAlex ne liste pour l’instant que { $listed } de ces { $cited } articles citants : sa liste est en retard sur son décompte.
weavero-citedby-oa-more =
    { $listed ->
        [0] OpenAlex ne liste aujourd’hui aucun article citant.
        [one] OpenAlex liste aujourd’hui { $listed } article citant.
       *[other] OpenAlex liste aujourd’hui { $listed } articles citants.
    }
weavero-citedby-also = aussi dans { $libraries }
weavero-citedby-also-label = Aussi dans
weavero-setlists-head = { $kind ->
        [common] { $state ->
            [counted] { $count } en commun
           *[none] En commun
        }
        [missing] { $state ->
            [counted] { $count ->
                [one] { $count } absent
               *[other] { $count } absents
            }
           *[none] Absents de cette collection
        }
       *[citers] { $state ->
            [counted] { $count ->
                [one] { $count } article citant
               *[other] { $count } articles citants
            }
           *[none] Articles citants
        }
    }
weavero-setlists-busy = Comptage…
# In the one section Connections: the start of the tooltip of a list’s name; after “28 Suggested”, muted.
weavero-setlists-conn-tip = { $kind ->
        [common] Travaux cités par au moins deux de ces { $count } articles.
       *[citers] Articles qui citent au moins un de ces { $count } articles.
    }
weavero-setlists-conn-from = à partir de ces { $count }
weavero-setlists-group = { $which ->
        [in] Dans vos bibliothèques : { $count }
       *[out] Absents de vos bibliothèques : { $count }
    }
weavero-setlists-citedby = Cité par { $count } sur { $total }
weavero-setlists-cites = Cite { $count } sur { $total }
weavero-setlists-member = L’un de ces articles
weavero-setlists-in-collection = Dans cette collection
weavero-setlists-names-more = et { $count } autres
weavero-setlists-read = Références lues dans { $count } sur { $total }
weavero-setlists-asked = { $nodoi ->
        [0] OpenAlex interrogé pour { $count } sur { $total }
        [1] OpenAlex interrogé pour { $count } sur { $total }, 1 n’a pas de DOI
       *[other] OpenAlex interrogé pour { $count } sur { $total }, { $nodoi } n’ont pas de DOI
    }
weavero-setlists-inside = { $state ->
        [shown] { $count } dans cette collection
       *[hidden] { $count } de plus dans cette collection
    }
weavero-setlists-inside-tip = { $state ->
        [shown] Cliquer pour masquer les travaux qui sont dans « { $name } »
       *[hidden] Cités par plusieurs de ces articles et déjà dans « { $name } ». Cliquer pour les afficher aussi.
    }
weavero-setlists-citers-pdf = { $count ->
        [one] Les listes de références de vos PDF donnent { $count } article citant.
       *[other] Les listes de références de vos PDF donnent { $count } articles citants.
    }
weavero-setlists-citers-day = { $count ->
        [one] La réponse d’OpenAlex est conservée pour { $count } article, du { $date }.
       *[other] Les réponses d’OpenAlex sont conservées pour { $count } articles, la plus ancienne du { $date }.
    }
weavero-setlists-citers-part = { $count ->
        [one] Pour { $count } article, seule la première page des articles citants d’OpenAlex est lue.
       *[other] Pour { $count } articles, seule la première page des articles citants d’OpenAlex est lue.
    }
weavero-setlists-citers-unknown = OpenAlex n’a pas { $count } de ces articles.
weavero-setlists-citers-nodoi = { $count ->
        [one] { $count } article n’a pas de DOI : OpenAlex ne peut pas être interrogé à son sujet.
       *[other] { $count } articles n’ont pas de DOI : OpenAlex ne peut pas être interrogé à leur sujet.
    }
weavero-setlists-unsure = { $count ->
        [one] { $count } référence correspond à plusieurs de vos documents et n’est pas comptée.
       *[other] { $count } références correspondent à plusieurs de vos documents et ne sont pas comptées.
    }
weavero-setlists-unread = { $why ->
        [nopdf] { $count ->
                [one] { $count } n’a pas de PDF.
               *[other] { $count } n’ont pas de PDF.
            }
        [nolist] { $count ->
                [one] { $count } a un PDF sans liste de références lisible.
               *[other] { $count } ont un PDF sans liste de références lisible.
            }
       *[wait] { $count ->
                [one] { $count } a un PDF qui n’est pas encore lu.
               *[other] { $count } ont un PDF qui n’est pas encore lu.
            }
    }
weavero-setlists-ask = { $state ->
        [first] { $count ->
                [one] Interroger OpenAlex pour { $count } article
               *[other] Interroger OpenAlex pour { $count } articles
            }
       *[more] { $count ->
            [1] Interroger pour l’autre
           *[other] Interroger pour les { $count } autres
        }
    }
weavero-setlists-ask-tip = Demande les articles qui citent chacun d’eux. Seuls leurs DOI sont envoyés. Les réponses sont conservées 30 jours, 7 quand aucun article ne le cite.
weavero-setlists-ask-most = OpenAlex est interrogé pour { $count } articles au plus : Weavero ne conserve pas plus de réponses.
weavero-setlists-stop = Arrêter
weavero-setlists-floor = Cités par { $count } ou plus
weavero-setlists-floor-tip = Choisir combien de ces articles doivent citer un travail pour qu’il soit listé
weavero-setlists-floor-item =
    .label = { $count } ou plus
weavero-setlists-read-none = Aucune référence lue dans ces { $total } articles.
weavero-setlists-common-none = Aucun travail n’est cité par deux de ces articles ou plus.
weavero-setlists-missing-none = Tous ces travaux sont dans « { $name } ».
weavero-setlists-citers-none = { $asked ->
        [yes] Aucun article citant trouvé, ni dans vos bibliothèques ni sur OpenAlex.
       *[no] Aucun article de vos bibliothèques ne cite ces articles. OpenAlex n’a pas été interrogé.
    }
weavero-setlists-file-menu = { $state ->
        [out] { $count ->
            [1] Retirer de « { $name } »
           *[other] Retirer { $count } articles de « { $name } »
        }
       *[in] { $count ->
            [1] Ajouter à « { $name } »
           *[other] Ajouter { $count } articles à « { $name } »
        }
    }
weavero-setlists-file-tip = { $state ->
        [file] Ajouter cet article à la collection « { $name } »
        [copy] Copier cet article dans la bibliothèque de la collection « { $name } » et l’y ajouter
       *[filed] Ajouté à la collection « { $name } ». Cliquer pour le retirer.
    }
weavero-setlists-menu-collection =
    .label = Articles en commun, citants, absents
weavero-setlists-menu-items =
    .label = Articles en commun, citants
weavero-lf-toggle =
    .tooltiptext = Rechercher
weavero-lf-filter-toggle =
    .tooltiptext = Trier et filtrer
weavero-lf-placeholder =
    .placeholder = { $kind ->
        [references] { $count ->
            [one] Rechercher dans { $count } référence…
           *[other] Rechercher dans les { $count } références…
        }
        [citedBy] { $count ->
            [one] Rechercher dans { $count } article…
           *[other] Rechercher dans les { $count } articles…
        }
       *[other] Rechercher dans les { $count } lignes…
    }
weavero-lf-count = { $shown } sur { $total }
weavero-lf-busy = Filtrage en cours…
weavero-lf-source-tip = Filtrer par source
weavero-lf-sort-short = { $field ->
        [mine] Les vôtres
        [paper] Article
        [set] Nombre
        [year] Année
        [cited] Par les vôtres
        [total] Par tous
        [relevance] Pertinence
        [title] Titre
        [author] Auteur
       *[added] Ajout
    }
weavero-lf-sort-button =
    .title = Ordre de tri
weavero-lf-sort-heading =
    .label = Trier par
weavero-lf-sort =
    .label = { $field ->
        [mine] Dans vos bibliothèques d’abord, puis plus récents d’abord
        [paper] Ordre dans l’article
        [set] Nombre
        [year] Année
        [cited] Citations dans vos bibliothèques
        [total] Cité en tout (OpenAlex)
        [relevance] Pertinence
        [title] Titre
        [author] Premier auteur
       *[added] Date d’ajout
    }
weavero-lf-sort-dir =
    .title = { $order ->
        [mostset] Plus grand nombre d’abord
        [fewset] Plus petit nombre d’abord
        [newest] Plus récents d’abord
        [oldest] Plus anciens d’abord
        [most] Plus cités d’abord
        [least] Moins cités d’abord
        [morerel] Plus pertinents d’abord
        [lessrel] Moins pertinents d’abord
        [az] De A à Z
       *[za] De Z à A
    }
weavero-lf-n-yours =
    { $state ->
        [none] Absent de vos bibliothèques : le nombre de vos articles qui le citent n’est pas compté.
       *[counted] { $count ->
            [one] Cité par { $count } article de vos bibliothèques
           *[other] Cité par { $count } articles de vos bibliothèques
        }
    }
weavero-lf-n-total =
    { $count ->
        [1] Cité une fois en tout (OpenAlex, { $date })
       *[other] Cité { $count } fois en tout (OpenAlex, { $date })
    }
weavero-lf-n-why =
    { $why ->
        [failed] Citations en tout : OpenAlex n’a pas répondu.
        [old] Citations en tout : pas encore connues pour cette liste. « Redemander » les récupère.
       *[list] Citations en tout : inconnues, il n’est pas dans la liste des articles citants d’OpenAlex.
    }
weavero-lf-n-order = La liste est dans l’ordre de l’article.
weavero-lf-n-again =
    { $why ->
        [failed] Choisissez à nouveau « Cité en tout (OpenAlex) » pour redemander.
       *[click] Choisissez à nouveau « Cité en tout (OpenAlex) » pour demander pour cet article : « Demander automatiquement les articles citants à OpenAlex » est désactivé.
    }
weavero-lf-relevance-busy = Calcul de la pertinence de chaque article…
weavero-lf-relevance-failed = La pertinence n’a pas pu être calculée. Choisissez à nouveau « Pertinence » pour réessayer.
weavero-lf-relevance-part = Trie seulement les articles chargés ici : { $listed } sur { $count }.
weavero-lf-relevance-title = { $count ->
        [one] { $count } article est évalué sans son résumé.
       *[other] { $count } articles sont évalués sans leur résumé.
    }{ $again ->
        [yes] { " " }« Redemander » récupère ce qui manque.
       *[no] { "" }
    }
weavero-lf-relevance-row = Pertinence : { $score }
weavero-lf-chip = { $chip ->
        [since] Depuis { $year }
        [pdf] Avec PDF
        [in] Dans vos bibliothèques
       *[out] Introuvable dans vos bibliothèques
    }
weavero-lf-chip-tip =
    .title = { $on ->
        [yes] Cliquer pour tout afficher à nouveau
       *[no] Cliquer pour n’afficher que ceux-ci
    }
weavero-lf-none = { $kind ->
        [references] Aucune référence ne correspond au filtre.
        [citedBy] Aucun article ne correspond au filtre.
       *[other] Rien ne correspond au filtre.
    }
weavero-refs-chip =
    .title = { $kind ->
        [pdf] Dans vos bibliothèques, avec un PDF ou un EPUB : { $count }
        [nopdf] Dans vos bibliothèques, sans PDF : { $count }
        [away] Seulement dans une autre bibliothèque que celle de cet article : { $count }
       *[web] Introuvables dans vos bibliothèques : { $count }
    }
weavero-refs-act-web-busy =
    .title = Recherche de la référence en ligne…
weavero-menu-refs-web =
    .label = Ouvrir dans le navigateur
weavero-refs-ring-tip =
    .title = { $places ->
        [yes] Introuvable dans vos bibliothèques.{ "\u000A" }Cliquez pour voir où elle est citée.
       *[no] Introuvable dans vos bibliothèques.{ "\u000A" }Cliquez pour les détails.
    }
weavero-refs-card-notlib = Introuvable dans vos bibliothèques
# A reference to a chapter, matched to the book it is in: a line of the mark's and the row's tooltip, and of the card.
weavero-refs-inbook = Vous avez le livre dont ce chapitre fait partie.
# One of several works under one number, its authors printed once, before the first: a line of the row's tooltip. $text: its words in the paper.
weavero-refs-printed = L’article imprime ce travail sans ses auteurs : « { $text } »
# A retracted paper: the line of its card, and the tooltip of its mark (when, replaced, who says so, what a click does).
weavero-retracted-line =
    { $dated ->
        [yes] Rétracté le { $date }
       *[no] Rétracté
    }
# On the card of an item of the user, when the reference cites another version of it (its preprint, its published version).
weavero-retracted-cited =
    { $dated ->
        [yes] La version citée ici a été rétractée le { $date }
       *[no] La version citée ici a été rétractée
    }
weavero-retracted-tip =
    { $dated ->
        [yes] Cet article a été rétracté le { $date }.
       *[no] Cet article a été rétracté.
    }
weavero-retracted-replaced = Rétracté et remplacé : une nouvelle version est publiée dans la même revue.
weavero-retracted-source = Source : Retraction Watch, par Zotero
weavero-retracted-open = Cliquez pour ouvrir l’avis de rétractation.
weavero-pubver-line = Version publiée : { $place }
weavero-pubver-tip = Cette prépublication a une version publiée : { $place }
weavero-pubver-source = Source : OpenAlex
weavero-pubver-open = Cliquez pour ouvrir la version publiée.
weavero-pubver-retracted = La version publiée a été rétractée.
weavero-pubver-cites = La référence cite la prépublication de cet article
weavero-pubver-mine = Le document de vos bibliothèques est la version publiée.
weavero-menu-refs-web-lookup = cherche dans Crossref, puis Google Scholar
weavero-menu-refs-web-many =
    .label = { $count ->
        [0] Ouvrir dans le navigateur
       *[other] Ouvrir { $count } dans le navigateur
    }
weavero-menu-refs-web-many-lookup = { $count } à chercher dans Crossref
weavero-refs-web-many-ask = { $kind ->
        [upto] Ouvrir jusqu’à { $count } pages dans le navigateur ?
       *[all] Ouvrir { $count } pages dans le navigateur ?
    }
weavero-refs-web-many-done = Pages ouvertes : { $opened }{ $none ->
        [0] { "" }
       *[other] { " " }; sans page : { $none }
    }{ $down ->
        [0] { "" }
       *[other] { " " }; sans réponse de Crossref : { $down }
    }
weavero-menu-search-in =
    .label = Rechercher dans
weavero-search-in-site = { $site ->
        [cnki] CNKI
        [wanfang] Wanfang
        [vip] VIP
       *[baidu] Baidu Scholar
    }
weavero-menu-refs-goto =
    .label = Aller à la référence dans « { $paper } »
weavero-menu-refs-report =
    .label = Signaler un problème avec cette référence…
weavero-refs-report-tip =
    .title = Ouvre dans votre navigateur un formulaire GitHub où sont déjà remplis cette référence, l’article qui la cite et vos versions de Zotero et de Weavero. Vous pouvez tout modifier ou supprimer avant de l’envoyer.
weavero-refs-card-et-al = et al.
weavero-refs-card-library = { $where ->
        [other] Seulement dans { $library }
       *[here] Dans { $library }
    }
weavero-refs-card-library-more = { $where ->
        [other] Seulement dans { $library } et { $others }
       *[here] Dans { $library } et { $others }
    }
weavero-refs-card-library-others = { $count ->
        [one] { $count } autre bibliothèque
        [many] { $count } autres bibliothèques
       *[other] { $count } autres bibliothèques
    }
# The library button's second part, with several libraries (DEC-55): how many more.
weavero-refs-card-libs-more = +{ $count }
# The heading of that part's menu of the libraries.
weavero-refs-card-libs-caption =
    .label = Montrer dans la bibliothèque
weavero-refs-card-libs-current = cette bibliothèque
weavero-refs-libname = « { $name } »
weavero-refs-uncertain = Plusieurs documents de vos bibliothèques pourraient correspondre à cette référence ; Weavero affiche le premier :
weavero-refs-uncertain-item = { $year ->
        [none] « { $title } » ({ $type })
       *[other] « { $title } » ({ $type }, { $year })
    }
weavero-refs-choice-hint = { $count ->
        [one] { $count } document possible dans vos bibliothèques – choisissez celui que cette référence désigne
       *[other] { $count } documents possibles dans vos bibliothèques – choisissez celui que cette référence désigne
    }
weavero-refs-choice-hint-change = Choisi par vous – choisissez un autre document, ou laissez Weavero décider
weavero-refs-choice-use =
    .label = Utiliser ce document
weavero-refs-choice-by-you = Choisi par vous
weavero-refs-choice-by-you-tip = Choisi par vous sur cet ordinateur. Sur un autre ordinateur, les documents possibles s’affichent à nouveau.
weavero-refs-choice-not-saved = Votre choix n’a pas pu être enregistré sur le disque. Il reste valable jusqu’à la fermeture de Zotero.
weavero-refs-choice-change =
    .label = Modifier
weavero-refs-choice-decide =
    .label = Laisser Weavero décider
weavero-refs-choice-chosen = ✓ Choisi
weavero-refs-choice-more = { $count ->
        [one] { $count } autre document possible
       *[other] { $count } autres documents possibles
    }
weavero-refs-card-more = Plus
weavero-refs-card-less = Moins
weavero-refs-card-image =
    .title = { $title } : cliquez pour ouvrir
weavero-defatt-mark-pick =
    .title = Pièce jointe par défaut : s’ouvre au double-clic
weavero-defatt-mark-auto =
    .title = Choix automatique : ce que Zotero ouvre quand aucune pièce jointe par défaut n’est définie
weavero-pref-notes-citations =
    .label = Citations après les liens Zotero dans les notes
weavero-pref-notes-citations-desc = Clic droit sur un lien <code data-l10n-name="scheme">zotero://</code> d’une note : ajoute sa citation.
weavero-menu-note-cite-link =
    .label = Ajouter une citation après le lien
weavero-menu-note-cite-sel =
    .label = Ajouter des citations après les liens de la sélection ({ $n })
weavero-menu-note-cite-all =
    .label = Ajouter des citations après tous les liens ({ $n })
weavero-menu-note-addr-plain =
    .label = Garder en texte brut
weavero-menu-note-addr-clickable =
    .label = Rendre cliquable
weavero-menu-note-addr-sel-plain =
    .label = Garder les adresses de la sélection en texte brut ({ $n })
weavero-menu-note-addr-sel-clickable =
    .label = Rendre cliquables les adresses de la sélection ({ $n })
weavero-note-addr-unsaved = Weavero n’a pas pu lire la liste des adresses gardées en texte brut au démarrage de Zotero : les modifications faites maintenant ne sont pas enregistrées. Le fichier est intact. Redémarrez Zotero pour réessayer.
weavero-note-addr-unsaved-newer = La liste des adresses gardées en texte brut a été écrite par une version plus récente de Weavero : les modifications faites maintenant ne sont pas enregistrées. Le fichier est intact. Mettez Weavero à jour pour modifier la liste.
weavero-note-cite-why-readonly = Cette note est en lecture seule.
weavero-note-cite-why-noitem = Ce lien ne désigne aucun document.
weavero-note-cite-why-note = Une note ne peut pas être citée.
weavero-note-cite-why-nolibrary = La bibliothèque liée n’est pas dans ce Zotero.
weavero-note-cite-why-otherlibrary = Une note ne cite que des documents de sa propre bibliothèque, comme « Ajouter une citation » de Zotero.
weavero-note-cite-why-missing = Le document lié n’est pas dans la bibliothèque.
weavero-note-cite-why-noparent = Un fichier sans document parent ne peut pas être cité.
weavero-note-cite-why-notcitable = Ce document ne peut pas être cité.
weavero-note-cite-why-cited = Déjà cité juste après le lien.
weavero-note-cite-why-notloaded = La bibliothèque liée n’a pas pu être chargée.
weavero-note-cite-not-added =
    { $n ->
        [one] La citation n’a pas été ajoutée
       *[other] { $n } citations n’ont pas été ajoutées
    }

## Flux (modules/feeds.ts) : colonne Pertinence, section « Pourquoi pertinent »,
## marque et filtre « dans votre bibliothèque », Paramètres -> Weavero -> Flux.

weavero-feeds-col = Pertinence
weavero-feeds-libcol = Dans vos bibliothèques
weavero-feeds-header =
    .label = Pourquoi pertinent
weavero-feeds-sidenav =
    .tooltiptext = Pourquoi pertinent (Weavero)
weavero-feeds-inlib-tip = Déjà dans vos bibliothèques
weavero-feeds-inlib = Déjà dans vos bibliothèques
weavero-feeds-card-tip = Déjà dans { $library } — cliquez pour sa fiche
weavero-feeds-scoring = Pas encore évalué…
weavero-feeds-related = En lien, dans vos bibliothèques
weavero-feeds-reason-lib = { $count ->
        [0] Proche d’articles de vos bibliothèques
        [one] Proche de { $count } article de vos bibliothèques
       *[other] Proche de { $count } articles de vos bibliothèques
    }
weavero-feeds-reason-near-row = { $level ->
        [strong] Très proche d’un article de vos bibliothèques
        [moderate] Proche d’un article de vos bibliothèques
       *[weak] Vaguement lié à un article de vos bibliothèques
    }
weavero-feeds-reason-own-row = Proche de l’un de vos articles
weavero-feeds-reltag-near = { $level ->
        [strong] Très proche
        [moderate] Proche
       *[weak] Vaguement lié
    }
weavero-feeds-reltag-own = Votre article
weavero-feeds-relscore-tip = Proximité du texte avec cet élément du flux (0 à 99)
weavero-feeds-reason-author = Auteurs présents dans vos bibliothèques : { $names }
weavero-feeds-reason-followed = Auteur suivi : { $names }
weavero-feeds-reason-cited = Alerte de citation : { $names }
weavero-feeds-reason-watched = Un article que vous suivez
weavero-feeds-reason-watched-row = Proche d’un article que vous suivez
weavero-feeds-reltag-watched = Article suivi
weavero-feeds-reason-alert = Alerte : { $queries }
weavero-feeds-reason-journal = { $count ->
        [one] Une revue que vous lisez : { $journal } ({ $count } article)
       *[other] Une revue que vous lisez : { $journal } ({ $count } articles)
    }
weavero-feeds-kind-followed = Suivi
weavero-feeds-kind-cited = Alerte de citation
weavero-feeds-kind-author = Dans vos bibliothèques
weavero-feeds-kind-lib = { $count ->
        [one] Article que vous avez
       *[other] Articles que vous avez
    }
weavero-feeds-kind-alert = Alerte par mots-clés
weavero-feeds-kind-watched = Suivi
weavero-feeds-why-this = Cet article
weavero-feeds-kind-journal = { $count ->
        [one] { $count } article
       *[other] { $count } articles
    }
weavero-feeds-why-head = { $count ->
        [one] Pertinence { $score }, { $count } raison
       *[other] Pertinence { $score }, { $count } raisons
    }
weavero-feeds-why-doc = Comment la pertinence est calculée : ouvrir le guide en ligne
weavero-feeds-why-weight = { $level ->
        [most] Compte le plus dans la pertinence
        [much] Compte beaucoup dans la pertinence
       *[little] Compte un peu dans la pertinence
    }
weavero-feeds-why-go = { $to ->
        [page] Cliquez pour ouvrir sa page dans Chercheurs
        [papers] Cliquez pour montrer ses articles dans votre bibliothèque
        [alerts] Cliquez pour voir les alertes par mots-clés
       *[below] Cliquez pour le trouver dans la liste ci-dessous
    }
weavero-ga-header =
    .label = Résumé graphique
weavero-ga-sidenav =
    .tooltiptext = Résumé graphique (Weavero)
weavero-ga-failed = L’image n’a pas pu être chargée.
weavero-ga-open =
    .title = Cliquer pour voir l’image en taille réelle
weavero-ga-close =
    .title = Cliquer ou appuyer sur Échap pour fermer
weavero-filter-dim-feed-not-in-library = Introuvable dans vos bibliothèques
weavero-filter-feed-not-in-library-tip = Introuvable dans vos bibliothèques — les éléments de flux qu’aucune de vos bibliothèques ne contient encore (même DOI, sinon même titre) : cliquez pour masquer ceux que vous avez déjà. Alt+clic pour n’afficher qu’eux.
weavero-pref-feeds-enable =
    .aria-label = Activer la pertinence dans les flux
weavero-pref-info-feeds = Éléments de flux, par proximité avec vos bibliothèques.
weavero-pref-feeds-journals =
    .label = Les revues que vous lisez le plus comptent dans la note
# Feeds: the right-click of the Feeds row and the Feeds tab (DEC-48, SE1).
weavero-feeds-menu-rank =
    .label = Trier par pertinence
weavero-feeds-menu-features =
    .label = Critères de pertinence
weavero-feeds-menu-journals =
    .label = Revues que vous lisez
weavero-feeds-menu-followed =
    .label = Chercheurs suivis
weavero-feeds-menu-own =
    .label = Vos articles
weavero-feeds-menu-keywords =
    .label = Alertes par mots-clés
# The Feeds row's and Feeds tab's right-click (DEC-48, page state SE1): the window, the alerts file.
weavero-feeds-menu-alerts =
    .label = Alertes par mots-clés et articles suivis…
# An item's right-click (DEC-48 Q12): a checkbox entry, ticked when the item is a watched paper.
weavero-feeds-menu-watch =
    .label = Suivre les citations
weavero-feeds-menu-file =
    .label = Fichier d’alertes
weavero-feeds-menu-file-import =
    .label = Importer…
weavero-feeds-menu-file-export =
    .label = Exporter sous…
# The Keyword Alerts and Watched Papers window (DEC-48 Q8, Q12, Q13). The placeholder shows the alert syntax
# as it is typed (straight quotes, a minus): keep it as it is.
weavero-fd-aw-title = Alertes par mots-clés et articles suivis
weavero-fd-aw-alerts = Alertes par mots-clés
weavero-fd-aw-watched = Articles suivis
weavero-fd-aw-alert-in =
    .placeholder = mots "une expression" -exclu
weavero-fd-aw-watched-in =
    .placeholder = Ajouter un DOI ou un titre
# $count: the feed items of the last 30 days an alert matches.
weavero-fd-aw-month = { $count } ce mois-ci
weavero-fd-aw-live = { $count ->
        [1] Correspond à 1 élément de flux ce mois-ci
       *[other] Correspond à { $count } éléments de flux ce mois-ci
    }
weavero-fd-aw-quote = Un guillemet n’est pas fermé
weavero-fd-aw-nothing = Ajoutez au moins un mot à chercher : des exclusions seules ne trouvent rien
weavero-fd-aw-remove = Retirer
weavero-fd-aw-cancel = Annuler
weavero-fd-aw-save = Enregistrer
weavero-pref-feeds-journals-desc = Les revues bien présentes dans vos bibliothèques comptent davantage.
weavero-feeds-export-as-title = Exporter le fichier d’alertes
weavero-feeds-import-title = Importer des alertes Google Scholar
weavero-feeds-alerts-exported = Écrit : { $path }
weavero-feeds-alerts-export-failed = Non écrit : { $path } ({ $reason })
weavero-feeds-alerts-imported = { $count ->
        [0] Rien de nouveau à ajouter.
        [one] { $count } entrée ajoutée.
       *[other] { $count } entrées ajoutées.
    }
weavero-pref-feeds-failed = Échec : { $error }
# Why a move to Researchers, its Undo or the answer to a "Which one?" was refused: $why = newer (a newer Weavero's file),
# unreadable, write ($file, the file's name) or gone (the researcher was renamed or removed meanwhile).
weavero-pref-feeds-refused =
    { $why ->
        [newer] Non effectué : ces chercheurs ont été enregistrés par une version plus récente de Weavero. Mettez Weavero à jour pour les modifier.
        [unreadable] Non effectué : les chercheurs n’ont pas pu être lus sur le disque.
        [write] Non effectué : le fichier { $file } n’a pas pu être écrit.
       *[gone] Non effectué : ce chercheur ne correspond plus à ce nom.
    }
# The one Feeds band (DEC-48 Q6, page state SE4): the switches that act on the score (checkbox labels).
weavero-pref-feeds-followed-on =
    .label = Les chercheurs suivis comptent dans la note
weavero-pref-feeds-own-on =
    .label = Vos propres articles comptent dans la note
weavero-pref-feeds-keywords-on =
    .label = Les alertes par mots-clés comptent dans la note
# Who "you" are for Feeds: the record marked This Is Me in Researchers. $name: its name, "Last, First".
weavero-pref-feeds-you = Vous : { $name } (C’est moi, dans Chercheurs)
weavero-pref-feeds-you-none = Vous : aucun chercheur n’est marqué « C’est moi ». Vos propres articles comptent dès que vous marquez votre fiche dans Chercheurs.
weavero-pref-feeds-you-later = Vous : { $name } (C’est moi, dans Chercheurs). Vos propres articles comptent à partir de cette fiche dès que les noms que vous avez saisis sont passés dans Chercheurs.
weavero-pref-feeds-you-typed = Vous : { $names } (saisis dans une version précédente)
weavero-pref-feeds-you-none-off = Vous : aucun chercheur n’est marqué « C’est moi ». Activez Chercheurs pour marquer votre fiche.
weavero-pref-feeds-people-off = { $count ->
        [one] Chercheurs est désactivé : le chercheur que vous suivez compte toujours dans la note.
       *[other] Chercheurs est désactivé : les { $count } chercheurs que vous suivez comptent toujours dans la note.
    }
weavero-pref-feeds-people-on = Activer Chercheurs
# Before the buttons that open where the lists live.
weavero-pref-feeds-lists = Listes :
weavero-pref-feeds-manage = Gérer dans Chercheurs
weavero-pref-feeds-alerts-open = Alertes par mots-clés et articles suivis…
# The one-time move of the names typed in earlier versions to Researchers. $follow, $create, $ask, $forms,
# $starred, $created: counts; $date: the day of the move; $names: names, separated by semicolons; $why: the reason.
weavero-pref-feeds-move-due = Les noms que vous avez saisis ne sont pas encore dans Chercheurs. À suivre : { $follow }. Nouveaux chercheurs, à vérifier : { $create }. À choisir : { $ask }. Vos autres noms : { $forms }.
weavero-pref-feeds-move-apply = Passer dans Chercheurs
weavero-pref-feeds-move-done = Passés dans Chercheurs le { $date }. Suivis : { $starred }. Nouveaux chercheurs, à vérifier : { $created }. Vos autres noms : { $forms }.
weavero-pref-feeds-move-done-reviewed = Passés dans Chercheurs le { $date }. Vos noms saisis ont été examinés ; personne n’a été suivi ni ajouté.
weavero-pref-feeds-move-undo = Annuler
weavero-pref-feeds-move-ask = À choisir dans Chercheurs, plusieurs chercheurs portent ces noms : { $names }
weavero-pref-feeds-move-ask-open = Lequel ? À répondre dans Chercheurs, À vérifier : { $names }
weavero-pref-feeds-move-ask-lost = Plus aucun chercheur ne porte ces noms ; ils comptent comme noms saisis : { $names }
weavero-pref-feeds-move-blocked =
    { $why ->
        [newer] Impossible d’écrire dans Chercheurs (enregistrés par une version plus récente de Weavero) : les noms que vous avez saisis comptent tels quels.
       *[other] Impossible d’écrire dans Chercheurs (illisibles sur le disque) : les noms que vous avez saisis comptent tels quels.
    }
weavero-pref-feeds-moved = Passés dans Chercheurs.
weavero-pref-feeds-undone = Annulé : les noms que vous avez saisis comptent comme avant.
weavero-pref-feeds-move-list-follow = À suivre : { $names }
weavero-pref-feeds-move-list-create = Nouveaux chercheurs, suivis et à vérifier : { $names }
weavero-pref-feeds-move-list-forms = Vos autres noms, ajoutés à « C’est moi » : { $names }
weavero-pref-feeds-move-list-noself = Les noms que vous avez saisis, qui ne comptent plus après le passage (aucun chercheur n’est marqué « C’est moi ») : { $names }
weavero-pref-feeds-move-list-joins = Suivis dans Chercheurs mais jamais saisis, qui comptent aussi : { $names }
weavero-pref-feeds-move-more = et { $count } de plus
weavero-pref-feeds-move-changed = Chercheurs a changé depuis l’affichage de cette revue : rien n’a été passé. Vérifiez-la de nouveau, puis passez les noms.
weavero-pref-feeds-line = Pertinence de chaque élément de flux ; images téléchargées chez l’éditeur.
weavero-pref-feeds-move-names-show = Afficher les noms
weavero-pref-feeds-move-names-hide = Masquer les noms
weavero-feeds-file-title = Fichier d’alertes
weavero-fd-aw-cited = Alertes de citation d’une personne
weavero-fd-aw-cited-hint = Écrites dans le fichier d’alertes, pour un outil qui cherche les nouveaux articles qui citent cette personne.
weavero-fd-aw-cited-in =
    .placeholder = Ajouter le nom d’une personne

weavero-panelock-button-unlock =
    .tooltiptext = Déverrouiller
    .aria-label = Déverrouiller
weavero-panelock-pill-collapse =
    .tooltiptext = Réduire la section (faire glisser pour redimensionner)
weavero-panelock-pill-expand =
    .tooltiptext = Développer la section
weavero-panelock-menu-lock-top =
    .label = Verrouiller en haut
weavero-panelock-menu-lock =
    .label = Verrouiller en bas
weavero-panelock-menu-unlock =
    .label = Déverrouiller

weavero-people-tab-title = Chercheurs
weavero-people-move-typed = Cet onglet reste dans sa fenêtre : l’onglet Chercheurs de l’autre fenêtre contient une saisie que vous n’avez pas enregistrée. Enregistrez-la ou annulez-la d’abord.
weavero-people-menu-show =
    .label = Montrer le chercheur
weavero-people-cmark-tip = { $name } est dans Chercheurs. Cliquez pour ouvrir sa page.
weavero-people-cmark-tip-maybe = Probablement { $name }, dans Chercheurs (même nom, mêmes initiales). Cliquez pour ouvrir sa page.
weavero-people-tb-hide =
    .label = Masquer le bouton Chercheurs
weavero-people-menu-add =
    .label = Ajouter comme chercheur
# Follow ▸ on an author's right-click (DEC-48 Q7): one entry per record of that name. $name: the record's name;
# $detail: what tells it apart (its institution, or the To check mark), "none" when there is nothing to add.
weavero-people-menu-follow-pick =
    .label = { $detail ->
            [none] { $name }
           *[other] { $name } ({ $detail })
        }
weavero-people-menu-follow-new =
    .label = Nouveau chercheur…
weavero-people-search =
    .placeholder = Rechercher
weavero-people-chip-check = À vérifier
weavero-people-chip-followed = Suivies
weavero-people-chip-all = Toutes
weavero-people-list-empty = Personne pour l’instant. Ajoutez un chercheur depuis les auteurs d’un élément (clic droit sur un auteur dans la section Info), ou construisez la liste à partir des auteurs que vous suivez.
weavero-people-list-none = Aucune personne ne correspond.
# rnotes140 (MJT 2026-12-22 08:12-08:14): the Researchers search's modes, as Zotero's quick search's
# ("Title, Creator, Year", "All Fields & Tags"); $mode: name (the names and their other forms), all (every
# field and the notes). The mode's name is the field's placeholder, as in Zotero.
weavero-people-search-mode =
    { $mode ->
        [name] Noms
       *[all] Champs & Notes
    }
weavero-people-found-in =
    { $kind ->
        [event] Événement { $label } :
        [name] Autre nom :
        [own] { $field } ({ $label }) :
       *[field] { $field } :
    }
weavero-people-search-mode-btn =
    .aria-label = Mode de recherche
# The list when the search finds nobody: $q the words searched, $mode as weavero-people-search-mode; then the
# button that searches every field and the notes instead (the name mode found nobody).
weavero-people-list-none-q = Aucune personne ne correspond à « { $q } » dans { $mode ->
        [name] Noms
       *[all] Champs & Notes
    }.
weavero-people-list-none-broad = Chercher dans Champs & Notes
# The left pane's With notes view, its tooltip; the right pane's Notes section with nothing written yet.
weavero-people-notes-tip = Les chercheurs sur qui vous avez écrit une note.
weavero-people-pane-notes =
    .placeholder = Ajouter une note…
weavero-people-build = Construire depuis les auteurs suivis
weavero-people-build-tip = Une fiche pour chaque auteur du fichier d’alertes du dossier de données de Weavero, et pour chaque nom saisi dans Paramètres → Weavero → Littérature → Flux par une version précédente et pas encore déplacé vers Chercheurs, marquée À vérifier ; puis chacun avec un profil OpenAlex est recherché en ligne, un à la fois.
weavero-people-build-file = Depuis un fichier…
weavero-people-build-file-tip = La même chose depuis un fichier d’alertes que vous choisissez
weavero-people-build-file-title = Choisir un fichier d’alertes
weavero-people-build-stop = Arrêter
weavero-people-build-progress = Recherche des chercheurs : { $done } sur { $total }…
weavero-people-build-done = Nouvelles : { $added } · Désormais suivies : { $followed } · En cours de recherche : { $queued }
weavero-people-build-none = Aucun auteur suivi à ajouter. Construisez depuis un fichier d’alertes, ou suivez des chercheurs avec l’étoile.
weavero-people-which-one = Lequel ? Vous suivez « { $name } ».
weavero-people-which-this = Suivre celui-ci
weavero-people-which-none = Aucun d’eux
weavero-people-select = Choisissez un chercheur à gauche.
weavero-people-refresh = Actualiser
weavero-people-refresh-tip = Recherche ce chercheur dans { $sources }. Envoie son nom et ses identifiants, ou le DOI de l’article depuis lequel cette personne a été ajoutée.
weavero-people-refreshing = Recherche en cours…
weavero-people-looked-up = Recherché le { $date }
weavero-people-looked-never = Pas encore recherché en ligne
weavero-people-refreshed = { $count ->
        [0] Rien de nouveau ({ $date }).
        [one] { $count } nouvelle valeur trouvée ({ $date }).
       *[other] { $count } nouvelles valeurs trouvées ({ $date }).
    }
weavero-people-refreshed-works =
    { $alone ->
        [yes]
            { $count ->
                [one] { $count } publication de plus dans OpenAlex ({ $date }).
               *[other] { $count } publications de plus dans OpenAlex ({ $date }).
            }
       *[no]
            { $count ->
                [one] { $count } publication de plus dans OpenAlex.
               *[other] { $count } publications de plus dans OpenAlex.
            }
    }
weavero-people-error = { $source } n’a pas pu être joint : { $error }.
weavero-people-error-busy = { $source } : trop de requêtes, réessayez plus tard.
# A source that refuses until $time (a clock time, or a date and a time) and is not asked before: $why "busy" (too many
# requests) or "down" (its server does not answer for now).
weavero-people-error-until = { $why ->
        [busy] { $source } : trop de requêtes. Réessayez après { $time }.
       *[down] { $source } ne répond pas pour le moment. Réessayez après { $time }.
    }
# OpenAlex refusing (oakey140): its daily limit reached -- $keyed "yes" when the user's own key was sent,
# "no" without one (then where to add one) --, or the key in Settings refused.
weavero-openalex-limit = { $keyed ->
        [yes] Limite quotidienne d’OpenAlex atteinte pour votre clé. Elle se recharge dans les 24 heures.
       *[no] Limite quotidienne d’OpenAlex atteinte. Ajoutez votre propre clé gratuite dans Paramètres → Weavero → Littérature → Chercheurs.
    }
weavero-key-refused = Clé refusée par { $service } : vérifiez que vous l’avez copiée en entier.
weavero-key-open = Vérifier la clé dans les Paramètres.
weavero-people-mirror = { $why ->
        [busy] { $source } : trop de requêtes ; son miroir a répondu.
       *[other] { $source } n’a pas pu être joint ; son miroir a répondu.
    }
weavero-people-store-newer = Ces chercheurs ont été enregistrés par une version plus récente de Weavero : cet onglet est en lecture seule et rien de ce que vous y modifiez n’est enregistré ; mettez Weavero à jour pour les modifier.
weavero-people-store-unreadable = Les chercheurs n’ont pas pu être lus sur le disque : cet onglet est en lecture seule et rien de ce que vous y modifiez n’est enregistré pendant cette session.
weavero-people-theses-none = IdRef n’a personne avec cet identifiant ORCID.
weavero-people-followed = Suivie
weavero-people-mark-checked = Marquer comme vérifiée
weavero-people-mark-check = Marquer à vérifier
weavero-people-remove = Retirer…
weavero-people-remove-title = Retirer des Chercheurs
weavero-people-remove-confirm = Retirer { $name } des Chercheurs ? Ce que vous avez gardé, rejeté et écrit à son sujet disparaît aussi.
weavero-people-added-from =
    .label = Ajoutée depuis : { $title }
weavero-people-no-ids = Aucun identifiant pour l’instant. Rechercher en ligne trouve ce chercheur grâce à l’article depuis lequel il a été ajouté, ou liste les profils portant son nom pour que vous choisissiez.
weavero-people-no-profile = Aucun profil OpenAlex ne porte ce nom.
weavero-people-pick = { $count ->
        [one] Un profil OpenAlex porte ce nom. Est-ce ce chercheur ? Cliquez dessus pour confirmer.
       *[other] { $count } profils OpenAlex portent ce nom. Lequel est ce chercheur ? Cliquez dessus.
    }
weavero-people-cand-works = { $count ->
        [0] aucune publication
        [one] { $count } publication
       *[other] { $count } publications
    }
weavero-people-sec-ids = Identifiants et profils
weavero-people-sec-facts = Informations
weavero-people-sec-grants = Financements
weavero-people-grants-kind =
    { $group ->
        [sure] Les siens
        [probable] À vérifier
        [now] En cours
       *[papers] Dans ses articles
    }
weavero-people-grants-mean =
    { $group ->
        [sure] responsable, titulaire ou indiqué par cette personne, ou gardé par vous
        [probable] quelque chose l’indique, non confirmé
       *[papers] cité dans ses articles, peut-être d’un coauteur
    }
weavero-people-grants-kind-tip =
    { $group ->
        [now] Leurs années comprennent { $year }, dans les trois sections. Un financement dont la fin n’est pas connue n’est pas compté.
       *[sure] Cette personne en est responsable selon OpenAlex ou l’ANR, y est nommée titulaire, l’indique sur ORCID, ou vous l’avez gardé.
    }
weavero-people-grants-field =
    { $field ->
        [part] Section
       *[now] Années
    }
weavero-people-grants-tab-own = Le nombre compte ceux de la section « Les siens »
weavero-people-grants-why =
    { $why ->
        [lead] en est responsable
        [part] responsable d’une partie
        [listed] indiqué par cette personne
        [kept] gardé par vous
       *[co] fait partie de l’équipe
    }
weavero-people-grants-tab-tip = { $count } de plus à vérifier
weavero-people-grants-none = Aucun financement connu pour l’instant. Une recherche en ligne interroge ORCID, OpenAlex et l’ANR.
weavero-people-grants-nomatch = Aucun financement ne correspond.
weavero-people-grants-search =
    .placeholder = Filtrer par titre, financeur ou numéro
weavero-people-grants-funnel-tip = Filtrer les financements
weavero-people-gcol =
    { $col ->
        [title] Titre
        [by] Financeur
        [no] Numéro
        [years] Années
       *[conn] Lien
    }
weavero-people-gcol-menu =
    .label = { $col ->
            [title] Titre
            [by] Financeur
            [no] Numéro
            [years] Années
           *[conn] Lien
        }
weavero-people-grants-untitled = Sans titre
weavero-people-grants-papers-tip = OpenAlex a trouvé ces financements cités dans ses articles. Un financement peut être celui d’un coauteur.
weavero-people-grants-signs = signe { $n } de ses { $of } articles
weavero-people-grants-holder = indiqué comme titulaire
weavero-people-grants-under = au nom de { $name }
weavero-people-grants-sign =
    { $sign ->
        [lab] même laboratoire qu’un autre de ses financements
        [paper] cité dans un de ses articles
        [coauthor] avec un de ses coauteurs
        [placepaper] dans un établissement que citent ses articles
       *[place] dans un de ses établissements
    }
weavero-people-grants-anrname-tip = L’ANR a ces financements sous ce nom, sans identifiant ORCID. Chaque ligne dit ce qui le désigne ; ce peut être tout de même un homonyme.
weavero-people-grants-named =
    { $count ->
        [one] cité dans { $count } de ses articles
       *[other] cité dans { $count } de ses articles
    }
weavero-people-grants-next = l’auteur suivant en signe { $n }
weavero-people-grants-said = le sien selon les remerciements
weavero-people-grants-coauthor = celui d’un coauteur, selon les remerciements d’un article
weavero-people-grants-probable-tip = Quelque chose l’indique, mais ce n’est pas sûr : la liste des financements d’une personne contient ceux de toute l’équipe, et un article peut citer celui d’un coauteur. Chaque ligne dit ce que l’on sait. Gardez ceux qui sont les siens.
weavero-people-grants-in =
    { $count ->
        [one] dans { $count } article
       *[other] dans { $count } articles
    }
weavero-people-sec-links = Liens
weavero-people-sec-tree = Arbre généalogique académique
weavero-people-sec-family = Encadrants et élèves
weavero-people-sec-works = Publications
weavero-people-sec-map = Connexions
weavero-people-sec-overview = Vue d’ensemble
weavero-people-sec-notes = Notes
# The tooltip of the page's Sources disagree tab, under its name: the facts to check ($count); then, in the tab, the line once every
# one is settled, the button that takes a choice back, the link to the Data Sources page.
weavero-people-disagree-tip =
    { $count ->
        [one] 1 information à vérifier
       *[other] { $count } informations à vérifier
    }
weavero-people-disagree-none = Plus rien à décider.
weavero-people-disagree-undo = Annuler
weavero-people-disagree-all = Toutes les sources des données
# Researchers: dated events (MJT 2026-11-25). $where: the place; $field: date, what, where, link,
# note; $kind: seminar, visit, talk (a talk at a conference), jury; $what, $date: the event's.
weavero-people-sec-events = Événements
weavero-people-event-add = Ajouter un événement
weavero-people-events-none = Aucun événement : un séminaire donné, une visite, un jury…
weavero-people-event-at = à { $where }
weavero-people-event-announcement = annonce
weavero-people-event-remove = Supprimer
weavero-people-event-cancel = Annuler
weavero-people-event-field =
    { $field ->
        [date] Date
        [what] Quoi
        [where] Où
        [link] Lien
       *[note] Note
    }
weavero-people-event-ph =
    { $field ->
        [date] 2026-11-25, ou 2026-11, ou 2026
        [what] Séminaire, visite…
        [where] Lieu ou établissement
        [link] Adresse de l’annonce
       *[note] Ce qu’il faut retenir
    }
weavero-people-event-kind =
    { $kind ->
        [seminar] Séminaire
        [visit] Visite
        [talk] Exposé en conférence
       *[jury] Jury
    }
weavero-people-event-bad-date = Écrivez la date sous la forme 2026-11-25, 2026-11 ou 2026.
weavero-people-event-need-what = Indiquez ce qu’était l’événement.
weavero-people-event-bad-link = Le lien doit être une adresse web.
weavero-people-event-remove-confirm = Supprimer l’événement « { $what } » ({ $date }) ?
# The researchers table (the centre pane with no researcher open). $col: name, institution, country,
# papers (their items in your libraries), phd (the year of their PhD).
weavero-people-back =
    { $view ->
        [queue] Retour aux liens suggérés
        [dupes] Retour aux doublons
       *[other] Retour aux chercheurs
    }
weavero-people-table-count =
    { $count ->
        [one] Un chercheur
       *[other] { $count } chercheurs
    }
weavero-people-table-col =
    { $col ->
        [name] Nom
        [disagree] Désaccord
        [institution] Établissement
        [country] Pays
        [papers] Dans vos bibliothèques
        [papersMine] Ma bibliothèque
        [papersGroups] Bibliothèques de groupe
        [advisor] Directeur de thèse
       *[phd] Thèse
    }
weavero-people-table-coltip =
    { $col ->
        [papersMine] Articles dans Ma bibliothèque
        [papersGroups] Articles dans les bibliothèques de groupe
       *[papers] Articles dans vos bibliothèques, chacun compté une seule fois
    }
weavero-people-table-both = { $count } dans les deux
weavero-people-table-sort-tip = Trier par cette colonne ; cliquer à nouveau pour inverser
# Researchers: the Contact card and the custom fields (MJT 2026-11-25). $kind: email, phone, address, web;
# $label: work, home, mobile (a phone), other; $field: kind, label, value -- and for the placeholders the
# kind, or custom (the user's own label); $why: why a value is refused; $what: the line removed.
weavero-people-sec-contact = Coordonnées
weavero-people-contact-add = Ajouter des coordonnées
weavero-people-contact-none = Aucun e-mail, téléphone ni adresse pour l’instant.
weavero-people-contact-kind =
    { $kind ->
        [email] E-mail
        [phone] Téléphone
        [address] Adresse
       *[web] Site web
    }
weavero-people-contact-label =
    { $label ->
        [work] Travail
        [home] Domicile
        [mobile] Mobile
       *[other] Autre
    }
weavero-people-contact-label-custom = Votre propre libellé…
weavero-people-contact-field =
    { $field ->
        [kind] Type
        [label] Libellé
       *[value] Valeur
    }
weavero-people-contact-ph =
    { $field ->
        [email] nom@exemple.org
        [phone] +33 1 23 45 67 89
        [address] Rue, ville, pays : sur plusieurs lignes
        [web] Adresse du site web
       *[custom] Un libellé à vous
    }
weavero-people-contact-map = carte
weavero-people-contact-map-tip = Chercher cette adresse sur OpenStreetMap (l’adresse est envoyée à openstreetmap.org)
weavero-people-contact-bad =
    { $why ->
        [label] Indiquez un libellé.
        [email] Ce n’est pas une adresse e-mail.
        [phone] Un numéro de téléphone contient des chiffres, avec + ( ) - . / et des espaces.
        [web] Ce n’est pas une adresse web.
       *[empty] Saisissez une valeur.
    }
weavero-people-sec-custom = Champs personnalisés
weavero-people-custom-add = Ajouter un champ personnalisé
weavero-people-custom-none = Aucun champ personnalisé pour l’instant.
weavero-people-custom-field =
    { $field ->
        [label] Libellé
       *[value] Valeur
    }
weavero-people-custom-bad = Un champ personnalisé demande un libellé et une valeur.
weavero-people-card-remove-confirm = Supprimer « { $what } » ?
weavero-people-row-edit =
    .label = Modifier
weavero-people-row-remove =
    .label = Supprimer
weavero-people-row-keep =
    .label = Garder
weavero-people-row-reject =
    .label = Rejeter
weavero-people-row-restore =
    .label = Rétablir
# The researcher page's Edit pencil: on, every field shows (the empty ones with their Add).
weavero-people-page-edit = ✎ Modifier
weavero-people-page-edit-tip = Afficher tous les champs, les vides avec leur Ajouter
weavero-people-sec-empty = Rien de connu pour l’instant. Modifier (✎) affiche tous les champs, pour ajouter une valeur.
weavero-people-add-researcher = Ajouter un chercheur
weavero-people-add-researcher-tip = Ajouter un chercheur par son nom : OpenAlex liste les profils de ce nom, à vous de choisir (le réseau, à ce clic seulement)
weavero-people-add-researcher-prompt = Nom du chercheur (Prénom Nom, ou Nom, Prénom) :
# The menu of the left pane's add button (MJT 2026-12-02: the actions out of the views list). $act: new (a
# researcher by name), build (from the authors you follow), file (the same from an alerts file).
weavero-people-add-menu =
    .label = { $act ->
            [new] Nouveau chercheur…
            [build] Construire depuis les auteurs suivis
           *[file] Importer depuis un fichier…
        }
    .tooltiptext = { $act ->
            [new] { weavero-people-add-researcher-tip }
            [build] { weavero-people-build-tip }
           *[file] { weavero-people-build-file-tip }
        }
# The "Suggested links" queue: every link a source suggested, for all researchers. $count: how many;
# $fact: the link kind (advisor, coadvisor, postdoc, lab, student, linked); $other: the linked researcher; $name: the researcher whose record holds the link.
weavero-people-queue-btn =
    { $count ->
        [0] Liens suggérés
       *[other] Liens suggérés ({ $count })
    }
weavero-people-queue-tip = Chaque lien qu’une source a suggéré et que vous n’avez encore ni gardé ni rejeté, pour tous vos chercheurs
weavero-people-queue-title = Liens suggérés
weavero-people-queue-count =
    { $count ->
        [1] 1 lien à examiner
       *[other] { $count } liens à examiner
    }
weavero-people-queue-none = Aucun lien suggéré ne vous attend.
weavero-people-queue-q =
    { $fact ->
        [advisor] { $other } a-t-il dirigé la thèse de { $name } ?
        [coadvisor] { $other } a-t-il codirigé la thèse de { $name } ?
        [postdoc] { $other } a-t-il accueilli { $name } en postdoc ?
        [lab] { $other } a-t-il travaillé dans le même laboratoire que { $name } ?
        [student] { $other } a-t-il fait sa thèse avec { $name } ?
       *[linked] { $other } est-il lié à { $name } ?
    }
# The Suggested links screen as pictures (MJT 2026-12-02), one group of cards per researcher. -group: what a
# screen reader calls a group ($name: the researcher). -card-tip: a suggested card's tooltip, with its two keys
# (the letters K and R, the same in every language).
weavero-people-queue-group = Liens suggérés de { $name }
weavero-people-queue-card-tip = Lien suggéré : appuyez sur K pour le garder, sur R pour le rejeter
# Dates that do not fit in the academic family. $kind: advisor (an advisor's PhD not before the
# student's), years (the student's PhD outside the link's years); $advisor, $student: names; $ay, $sy:
# their PhD years; $years: the link's years, as the record writes them; $text: one issue in words.
weavero-people-date-issue =
    { $kind ->
        [advisor] La thèse de { $advisor } ({ $ay }) n’est pas antérieure à celle de { $student } ({ $sy }), qu’il ou elle a dirigée.
       *[years] La thèse de { $student } ({ $sy }) tombe hors des années de son lien avec { $advisor } ({ $years }).
    }
weavero-people-date-title =
    { $count ->
        [1] 1 date à vérifier
       *[other] { $count } dates à vérifier
    }
weavero-people-date-confirm-title = Une date ne concorde pas
weavero-people-date-confirm = { $text } Ajouter ce lien quand même ?
# A link's name typed anew, when the link has ids and it may be another person. $was: the name before, $name: the one typed. The last two
# are the question's buttons, beside Cancel.
weavero-people-link-who-title = La même personne ?
weavero-people-link-who = Vous avez remplacé « { $was } » par « { $name } ». Ce lien porte les identifiants de « { $was } ». Ils restent si c’est la même personne, et sont retirés si c’en est une autre.
weavero-people-link-who-same = Même personne
weavero-people-link-who-other = Autre personne
# Possible duplicates: two records that may be one researcher. $count: how many; $reason: id-orcid,
# id-openalex, id-idref, id-wikidata, name, form, initials, institution; $name, $keep, $drop: names.
weavero-people-dupe-btn = Doublons possibles ({ $count })
weavero-people-dupe-title =
    { $count ->
        [1] 1 doublon possible
       *[other] { $count } doublons possibles
    }
weavero-people-dupe-items =
    { $count ->
        [0] Aucun document dans vos bibliothèques
        [1] 1 document dans vos bibliothèques
       *[other] { $count } documents dans vos bibliothèques
    }
weavero-people-dupe-reason =
    { $reason ->
        [id-orcid] même ORCID iD
        [id-openalex] même profil OpenAlex
        [id-idref] même IdRef
        [id-wikidata] même élément Wikidata
        [name] même nom
        [form] le nom de l’un est une autre forme de l’autre
        [initials] mêmes initiales
       *[institution] même établissement
    }
weavero-people-dupe-merge = Fusionner dans { $name }
weavero-people-dupe-notsame = Pas la même personne
weavero-people-dupe-confirm-title = Fusionner deux chercheurs
weavero-people-dupe-confirm = Fusionner { $drop } dans { $keep } ? Tout ce qui est connu de { $drop } rejoint { $keep }, et { $drop } est supprimé.
weavero-people-merge-held = { $why ->
        [newer] Ce que vous avez marqué comme vu dans « Articles citants » a été enregistré par une version plus récente de Weavero : ces deux chercheurs n’ont pas été fusionnés ; mettez Weavero à jour.
       *[unreadable] Ce que vous avez marqué comme vu dans « Articles citants » n’a pas pu être lu sur le disque : ces deux chercheurs n’ont pas été fusionnés. Réessayez plus tard.
    }
# Evidence on the user's own value: an item of a library, its page, a quote. $field: link (the item), quote;
# $title: the item's title; $page: its page label, or none; $quote: the words, or none.
weavero-people-ev-act = Source…
weavero-people-row-evidence =
    .label = Source…
weavero-people-ev-field =
    { $field ->
        [link] Document
       *[quote] Citation
    }
weavero-people-ev-ph = Un lien zotero:// vers le document, ou choisissez un des PDF ouverts ci-dessous
weavero-people-ev-tab =
    { $page ->
        [none] { $title }
       *[other] { $title }, p. { $page }
    }
weavero-people-ev-tip = Source: { $title }{ $page ->
        [none] {""}
       *[other] , p. { $page }
    }{ $quote ->
        [none] {""}
       *[other] {" "}“{ $quote }”
    } Cliquez pour l’ouvrir.
weavero-people-ev-bad = Collez un lien zotero:// vers un document, ou choisissez un des PDF ouverts.
weavero-people-ev-remove = Retirer la source
weavero-people-fact-position = Poste
weavero-people-fact-institution = Établissement
# The list of the places a researcher worked at, with their years, in place of Institution and Country (affdates140).
weavero-people-fact-place = Affiliations
# Before the years of the place where they took their PhD.
weavero-people-place-phd = Doctorat
# The tooltip of the "+N" under them.
weavero-people-places-more = { $count } de plus
# In the tooltip of a place the user kept that only papers name. $years: "2012–2025". The next line says where from (OpenAlex) and when.
weavero-people-place-read = Première et dernière année des articles qui nomment cet établissement ({ $years }), et non les dates d’un poste.
weavero-people-fact-phd = Établissement du doctorat
weavero-people-fact-phd-year = Année du doctorat
weavero-people-fact-phd-thesis = Thèse
weavero-people-fact-web = Page web
weavero-people-fact-topics = Thèmes de recherche
# The main fields zbMATH Open gives for a researcher, among their research topics: the classes of the Mathematics Subject
# Classification in short words ($code: c and the class's two digits; the last one is only Fluent's required default).
weavero-people-msc =
    { $code ->
        [c01] Histoire des mathématiques
        [c03] Logique mathématique
        [c05] Combinatoire
        [c06] Structures ordonnées
        [c08] Systèmes algébriques généraux
        [c11] Théorie des nombres
        [c12] Théorie des corps et polynômes
        [c13] Algèbre commutative
        [c14] Géométrie algébrique
        [c15] Algèbre linéaire
        [c16] Anneaux et algèbres associatifs
        [c17] Anneaux et algèbres non associatifs
        [c18] Théorie des catégories
        [c19] K-théorie
        [c20] Théorie des groupes
        [c22] Groupes de Lie
        [c26] Fonctions réelles
        [c28] Mesure et intégration
        [c30] Analyse complexe
        [c31] Théorie du potentiel
        [c32] Plusieurs variables complexes
        [c33] Fonctions spéciales
        [c34] Équations différentielles ordinaires
        [c35] Équations aux dérivées partielles
        [c37] Systèmes dynamiques
        [c39] Équations aux différences et équations fonctionnelles
        [c40] Suites et séries
        [c41] Théorie de l’approximation
        [c42] Analyse de Fourier
        [c43] Analyse harmonique abstraite
        [c44] Transformations intégrales
        [c45] Équations intégrales
        [c46] Analyse fonctionnelle
        [c47] Théorie des opérateurs
        [c49] Calcul des variations et contrôle optimal
        [c51] Géométrie
        [c52] Géométrie convexe et discrète
        [c53] Géométrie différentielle
        [c54] Topologie générale
        [c55] Topologie algébrique
        [c57] Variétés
        [c58] Analyse globale
        [c60] Théorie des probabilités
        [c62] Statistique
        [c65] Analyse numérique
        [c68] Informatique
        [c70] Mécanique des particules et des systèmes
        [c74] Mécanique des solides déformables
        [c76] Mécanique des fluides
        [c78] Optique et électromagnétisme
        [c80] Thermodynamique et transfert de chaleur
        [c81] Théorie quantique
        [c82] Mécanique statistique
        [c83] Relativité et gravitation
        [c85] Astronomie et astrophysique
        [c86] Géophysique
        [c90] Recherche opérationnelle
        [c91] Théorie des jeux et économie
        [c92] Biologie mathématique
        [c93] Théorie des systèmes et du contrôle
        [c94] Information et communication
       *[c97] Enseignement des mathématiques
    }
weavero-people-link-advisor = Directeur de thèse
weavero-people-link-coadvisor = Codirecteur
weavero-people-link-postdoc = Accueil postdoctoral
weavero-people-link-lab = Même laboratoire
weavero-people-link-linked = Lié à
weavero-people-link-student = Doctorant
weavero-people-source-me = vous
weavero-people-keep = Garder
weavero-people-reject = Rejeter
weavero-people-restore = Rétablir
weavero-people-edit = Modifier
weavero-people-add-value = Ajouter…
weavero-people-save = Enregistrer
weavero-people-agree = { $count } sources concordent
weavero-people-new = nouveau
weavero-people-conflict = { $count } valeurs : les sources divergent
weavero-people-conflict-new = Une source a donné une nouvelle valeur
# The mark at the end of a fact's row whose sources differ (people-values.ts; keep it short): values ($count values given for a fact that has
# one, 2 or more), new ($count values that came since, for a fact that takes several), more ($count
# other values true at the same time, a second institution); then the button on each value, when they are open.
weavero-people-values =
    { $kind ->
        [new] { $count ->
            [one] { $count } nouvelle
           *[other] { $count } nouvelles
        }
        [more] { $count } de plus
       *[values] { $count } valeurs
    }
weavero-people-values-use = Utiliser celle-ci
weavero-people-values-shown = affichée
# The tooltip of the years beside a value ("2023–"). $kind: papers, paper (OpenAlex: the years of the papers signed at
# that institution, one year alone), since, span, year (the job's own dates). $from, $to: years.
weavero-people-values-years =
    { $kind ->
        [papers] Dans des articles de { $from } à { $to }
        [paper] Dans des articles de { $from }
        [since] Depuis { $from }
        [span] De { $from } à { $to }
       *[year] En { $from }
    }
# The first line of the tooltip of "2 more", the values under it ($fact: institution, country or position).
weavero-people-values-others =
    { $fact ->
        [institution] Autres établissements :
        [country] Autres pays :
       *[position] Autres postes :
    }
# The Disagreement column of the Sources disagree view, and the same list at the top of the details pane (MJT
# 2026-12-02): one value with the sources that give it ($value, $sources: their names, comma-separated; $new: yes
# for a value that arrived after the others), then a fact with its values ($fact: its label; $values: the values,
# " · " between them).
weavero-people-disagree-value =
    { $new ->
        [yes] { $value } { $sources } (nouveau)
       *[no] { $value } { $sources }
    }
weavero-people-disagree-fact = { $fact } : { $values }
# The Disagreement column's punctuation (string literals, spaces kept): between the sources of one value, between the values of one fact, between the facts.
weavero-people-disagree-sep =
    .sources = {", "}
    .values = {" · "}
    .facts = {" ; "}
weavero-people-status-chosen = gardée par vous
weavero-people-status-confirmed = confirmée
weavero-people-status-suggested = suggérée
weavero-people-status-alternative = autre valeur
weavero-people-status-rejected = rejetée
weavero-people-open-person = Ouvrir { $name }
weavero-people-add-person = { $name } n’est pas dans Chercheurs : cliquez pour l’ajouter
# A link whose name several researchers in the list have (people-which.ts): beside the name, its tooltip ($count: at least 2), and
# the last entry of the menu that asks.
weavero-people-several-mark = lequel ?
weavero-people-several-tip = { $count } chercheurs portent ce nom : { $name }. Cliquez pour dire lequel.
weavero-people-several-new =
    .label = Ajouter un autre chercheur
weavero-people-from-record = d’après sa propre fiche
weavero-people-links-none = Aucun lien pour l’instant.
weavero-people-link-name =
    .placeholder = Nom du chercheur
weavero-people-link-add = Ajouter le lien
weavero-people-tree-empty = Aucun directeur ni doctorant connu pour l’instant.
weavero-people-tree-label = Arbre généalogique académique de { $name }
# The lineage tree's academic siblings (the other PhD students of the focus's advisors). $name: an advisor.
weavero-people-lt-sibs-of = Autres doctorants de { $name }
weavero-people-lt-sibs-tip = Frères et sœurs académiques : les autres doctorants des mêmes directeurs. Un nom recentre l’arbre sur cette personne.
weavero-people-works-count = { $inlib } publications sur { $total } trouvées dans vos bibliothèques
weavero-people-works-count-short = { $inlib } sur { $total } dans vos bibliothèques
weavero-people-works-extra-short = + { $count } absents d’OpenAlex
weavero-people-works-none = Rechercher en ligne liste ses publications depuis OpenAlex.
weavero-people-works-openalex-off = Ses publications viennent d’OpenAlex, désactivé dans les paramètres.
weavero-people-works-extra-tip = Vos documents ayant un auteur de ce nom (comme les compte « Dans vos bibliothèques, par nom d’auteur ») qui ne correspondent à aucun des travaux d’OpenAlex : listés après eux, marqués « Absent d’OpenAlex »
weavero-people-works-nooa = Absent d’OpenAlex
weavero-people-works-nooa-tip = Trouvé dans vos bibliothèques par le nom de l’auteur ; OpenAlex n’a pas cette publication pour ce chercheur
weavero-people-works-unread = Non comparé avec OpenAlex
weavero-people-works-unread-tip = Trouvé dans vos bibliothèques par le nom de l’auteur. Des { $total } œuvres d’OpenAlex pour ce chercheur, les { $read } plus récentes ont été lues ; cet article est plus ancien
weavero-people-works-epmc = + { $count } absents d’OpenAlex
weavero-people-works-epmc-tip = Publications qui portent son identifiant ORCID dans Europe PMC et ne correspondent à aucune œuvre d’OpenAlex : listées après elles, marquées « Absent d’OpenAlex »
weavero-people-works-nooa-tip-epmc = Depuis Europe PMC, où elle porte son identifiant ORCID ; OpenAlex n’a pas cette publication pour ce chercheur
weavero-people-works-unread-tip-epmc = Depuis Europe PMC, où elle porte son identifiant ORCID. Des { $total } œuvres d’OpenAlex pour ce chercheur, les { $read } plus récentes ont été lues ; celle-ci est peut-être parmi les autres
weavero-people-works-unread-some =
    { $from ->
        [epmc] Depuis Europe PMC, où elle porte son identifiant ORCID. Les œuvres d’OpenAlex pour ce chercheur n’ont pas toutes été lues ; celle-ci est peut-être parmi les autres
       *[name] Trouvé dans vos bibliothèques par le nom de l’auteur. Les œuvres d’OpenAlex pour ce chercheur n’ont pas toutes été lues ; cet article est peut-être parmi les autres
    }
weavero-people-works-epmc-part = + { $count } à côté des { $read } œuvres les plus récentes lues
weavero-people-works-part-tip =
    { $from ->
        [epmc] Depuis Europe PMC, où elles portent l’identifiant ORCID de ce chercheur. Toutes les œuvres d’OpenAlex n’ont pas été lues ; certaines de celles-ci sont peut-être parmi les autres
       *[name] Trouvées dans vos bibliothèques par le nom de l’auteur. Toutes les œuvres d’OpenAlex n’ont pas été lues ; certaines de celles-ci sont peut-être parmi les autres
    }
weavero-people-wtable-show-lib =
    .label = Montrer dans la bibliothèque
weavero-people-works-offline = Pas encore recherché. Éléments de vos bibliothèques avec un auteur de ce nom :
weavero-people-works-more = { $count } de plus
weavero-people-works-search =
    .placeholder = Filtrer par titre, auteur ou revue
# The Publications table's column titles, also the column menu's entries (ppcols140 part 7; $col: lib, year,
# title, authors, venue, cited). lib: the References' mark (in your libraries, with or without a PDF).
weavero-people-wcol =
    { $col ->
        [lib] Dans vos bibliothèques
        [year] Année
        [title] Titre
        [authors] Créateur
        [venue] Publication
        [volume] Volume
        [pages] Pages
        [issue] Numéro
        [attach] Pièces jointes
        [annots] Annotations
       *[cited] Citations
    }
weavero-people-wcol-menu =
    .label =
        { $col ->
            [lib] Dans vos bibliothèques
            [year] Année
            [title] Titre
            [authors] Créateur
            [venue] Publication
            [volume] Volume
            [pages] Pages
            [issue] Numéro
            [attach] Pièces jointes
            [annots] Annotations
           *[cited] Citations
        }
weavero-people-works-funnel-tip = Filtrer les publications
weavero-people-works-mark =
    { $kind ->
        [pdf] Dans vos bibliothèques, avec son PDF
        [nopdf] Dans vos bibliothèques, sans PDF
        [lib] Dans vos bibliothèques ; Zotero n’a pas encore chargé celle qui le contient
       *[web] Introuvable dans vos bibliothèques
    }
weavero-people-wtable-open-tip =
    { $how ->
        [pdf] Double-cliquez pour ouvrir le PDF
        [epub] Double-cliquez pour ouvrir l’EPUB
        [snapshot] Double-cliquez pour ouvrir la capture
        [online] Double-cliquez pour afficher en ligne
        [doi] Double-cliquez pour ouvrir sur doi.org
        [openalex] Double-cliquez pour ouvrir sur OpenAlex
        [lookup] Double-cliquez pour la chercher en ligne
       *[file] Double-cliquez pour ouvrir la pièce jointe
    }
weavero-people-works-filter =
    { $filter ->
        [kind] Bibliothèque
        [type] Type de document
        [venue] Revue
        [year] Année
        [coauthor] Coauteur
        [coll] Collection
       *[decade] Décennie
    }
# Researcher page overview as Publications filters (people-wfilter.ts): see en-US.
weavero-people-wf-open-page =
    .label = Ouvrir la page du chercheur
weavero-people-wf-show-lib =
    .label = Montrer dans la bibliothèque
weavero-people-wf-state =
    { $state ->
        [hidden] Ceux-ci sont masqués
       *[only] Seuls ceux-ci sont affichés
    }
# The ⓘ at the end of the "In your libraries, by author name" heading on a researcher page (people-wfilter.ts,
# MJT 2026-12-20 22:44): the gestures of the parts above the Publications, said once -- its first line, then one
# gesture a line; a click opens the online guide.
weavero-people-wf-help = Filtrer les publications ci-dessous
weavero-people-wf-h-click = Clic : n’afficher que ces publications (à nouveau : tout afficher)
weavero-people-wf-h-alt = Alt+clic : masquer ces publications (un clic sur des publications masquées : les réafficher)
# $platform: mac or other.
weavero-people-wf-h-accel = { $platform ->
        [mac] ⌘-clic
       *[other] Ctrl+clic
    } : ajouter ces publications à celles affichées, ou les retirer
weavero-people-wf-h-shift = Maj+clic sur le graphique : toutes les années depuis la dernière cliquée
weavero-people-wf-h-menu = Clic droit : la page d’un coauteur, une collection dans la bibliothèque
weavero-people-wf-coll-in = Dans { $library }
weavero-people-works-nomatch = Aucune publication ne correspond.
# The researcher's citation figures: $h, $i10, $cites (numbers); the tooltip says where they come
# from ($from: openalex, or works = computed from the $works works listed) and when ($date).
weavero-people-metrics = indice h { $h } · indice i10 { $i10 } · { $cites } citations
weavero-people-metrics-tip =
    { $from ->
        [works] Calculé à partir des { $works } publications listées, avec leurs comptes OpenAlex ({ $date }).
       *[openalex] OpenAlex, { $date }. Les autres sources comptent autrement.
    }
weavero-tip-head = { $name } :
weavero-people-stat-group = Les indicateurs du chercheur
weavero-people-stat-h = Indice h
weavero-people-stat-i10 = Indice i10
weavero-people-stat-cites = Citations
weavero-people-stat-h-tip = { $value } de ses publications sont chacune citées au moins { $value } fois.
weavero-people-stat-i10-tip = Le nombre de ses publications citées chacune au moins 10 fois.
weavero-people-stat-cites-tip = Le nombre total de fois où ses publications sont citées.
weavero-people-stat-other = { $source } : { $value } ({ $date })
weavero-people-stat-src =
    { $from ->
        [works] Calculé sur { $works } publications (OpenAlex) · { $date }
        [s2] Source : Semantic Scholar · { $date }
        [scholar] Source : Google Scholar · { $date }
       *[openalex] Source : OpenAlex · { $date }
    }
weavero-people-ann-count =
    { $count ->
        [one] { $count } annotation
       *[other] { $count } annotations
    }
weavero-people-ann-page = p. { $page }
weavero-people-ann-open = Ouvrir l’annotation
weavero-people-ann-open-tip = Double-cliquez pour ouvrir l’annotation dans son fichier
weavero-people-note-twice = Cette note est aussi ouverte ailleurs. Modifiez-la là-bas.
weavero-people-note-twice-go = Y aller
weavero-people-note-twice-go-tip = Afficher la note là où elle peut être modifiée
# A publication's times cited (OpenAlex's count at the last Refresh; its tooltip names it and the day).
weavero-people-work-cited =
    { $count ->
        [one] Cité { $count } fois
       *[other] Cité { $count } fois
    }
weavero-people-scope-part =
    { $part ->
        [all] Tous
        [listed] Dans la liste
        [unread] Non lues dans OpenAlex
        [lib] Dans vos bibliothèques
       *[oa] Seulement en ligne
    }
weavero-people-scope-tip =
    { $part ->
        [all] Toutes les publications : { $count }
        [listed] Publications dans la liste : { $count }
        [lib] Dans vos bibliothèques : { $count }
       *[oa] Seulement en ligne : { $count }
    }
weavero-people-scope-from =
    { $source ->
        [oa] Provenant d’OpenAlex
        [epmc] Provenant d’Europe PMC
       *[both] { $oa } provenant d’OpenAlex, { $epmc } d’Europe PMC
    }
weavero-people-scope-all-hint = Clic : afficher toutes les publications
weavero-people-scope-now = Affichées maintenant : { $shown } sur { $count }
weavero-people-scope-nothing = Aucune publication avec les filtres actuels
weavero-people-scope-group = Publications affichées
weavero-people-scope-share = { $lib } dans vos bibliothèques + { $online } seulement en ligne
weavero-people-scope-of = { $lib } publications sur { $count }
weavero-people-scope-how = Les publications de la liste, chacune comptée une fois
weavero-people-scope-source =
    { $part ->
        [oa] { $count } provenant d’OpenAlex
       *[lib] { $count } dans vos bibliothèques
    }
weavero-people-scope-sum =
    { $part ->
        [oalib] Dans OpenAlex et dans vos bibliothèques : { $count }
        [oa] Seulement dans OpenAlex : { $count }
        [lib] Seulement dans vos bibliothèques : { $count }
        [epmclib] Dans Europe PMC et dans vos bibliothèques : { $count }
       *[epmc] Seulement dans Europe PMC : { $count }
    }
weavero-people-scope-listed = Sur les { $total } publications d’OpenAlex, { $read } ont été lues, en remontant à { $year } : les plus anciennes ne sont pas comptées ici.
weavero-people-scope-least = { $count }+ publications
weavero-people-scope-since = { $percent } depuis { $year }
weavero-people-scope-of-since = { $lib } publications sur { $count } depuis { $year }
weavero-people-scope-unread =
    { $part ->
        [none] Non lu dans OpenAlex : il peut y en avoir d’autres
       *[some] Lu en partie dans OpenAlex : il peut y en avoir d’autres
    }
weavero-people-scope-read = (publications lues)
weavero-people-read-busy =
    { $kind ->
        [grants] Lecture d’OpenAlex : { $read } financements sur { $total }…
        [epmc] Lecture d’Europe PMC : { $read } publications sur { $total }…
       *[works] Lecture d’OpenAlex : { $read } publications sur { $total }…
    }
weavero-people-read-cut =
    { $kind ->
        [grants] { $year ->
            [none] { $read } financements sur { $total } lus dans OpenAlex
           *[other] { $read } financements sur { $total } lus dans OpenAlex, en remontant à { $year }
        }
        [epmc] { $read } publications sur { $total } lues dans Europe PMC, en remontant à { $year }
       *[works] { $read } publications sur { $total } lues dans OpenAlex, en remontant à { $year }
    }
weavero-people-read-tip =
    { $kind ->
        [grants] { $year ->
            [none] Les plus anciens manquent ici.
           *[other] Les plus anciens manquent ici. De { $year }, il peut aussi en manquer.
        }
        [epmc] Les plus anciennes manquent dans la liste et dans tous les décomptes, sauf si OpenAlex les a aussi. De { $year }, il peut aussi en manquer.
       *[works] Les plus anciennes manquent dans la liste, le graphique et tous les décomptes. De { $year }, il peut aussi en manquer.
    }
weavero-people-read-open =
    { $kind ->
        [lack] { $read } publications lues dans OpenAlex, mais pas encore pour tous les profils
        [grants] { $read } financements lus dans OpenAlex : il peut y en avoir d’autres
       *[works] { $read } publications lues dans OpenAlex : il peut y en avoir d’autres
    }
weavero-people-read-open-tip =
    { $kind ->
        [lack] Ce chercheur a un profil OpenAlex dont les publications n’ont pas été lues. Elles manquent dans la liste, le graphique et tous les décomptes.
        [grants] OpenAlex n’a pas dit combien il en a. De plus anciens peuvent manquer ici.
       *[works] OpenAlex n’a pas dit combien il en a. De plus anciennes peuvent manquer dans la liste, le graphique et tous les décomptes.
    }
weavero-people-read-why =
    { $why ->
        [max] Weavero en lit { $max } au plus
        [off] OpenAlex est désactivé dans les réglages de Weavero
        [offepmc] Europe PMC est désactivé dans les réglages de Weavero
        [limit] Limite quotidienne d’OpenAlex atteinte : reprise possible après { $time }
       *[failed] la lecture a été interrompue par une erreur
    }
weavero-people-read-rest = Lire la suite
weavero-people-scope-first =
    { $count ->
        [1] 1 publication ne compte qu’avec ses trois premiers auteurs. « Rechercher en ligne » la complète.
       *[other] { $count } publications ne comptent qu’avec leurs trois premiers auteurs. « Rechercher en ligne » les complète.
    }
weavero-people-scope-coauthors = Coauteurs
weavero-people-scope-collections = Dans vos collections
weavero-people-scope-career = Toute la carrière
weavero-people-pane-lib-title = Dans vos bibliothèques, par nom d’auteur
weavero-people-pane-wk-items =
    { $count ->
        [one] { $count } document
       *[other] { $count } documents
    }
weavero-people-ip-label = Publication sélectionnée
weavero-people-ip-empty = Sélectionnez une publication pour en voir les détails
weavero-people-ip-count =
    { $count ->
        [0] Aucune publication dans cette vue
        [1] 1 publication dans cette vue
       *[other] { $count } publications dans cette vue
    }
weavero-people-ip-selected =
    { $count ->
        [1] 1 publication sélectionnée
       *[other] { $count } publications sélectionnées
    }
weavero-people-ip-doi = DOI
weavero-people-ip-preprint = Prépublication
weavero-people-ip-preprint-how = mêmes titre et auteurs
weavero-people-ip-cited =
    { $count ->
        [1] Cité une fois (OpenAlex, { $date })
       *[other] Cité { $count } fois (OpenAlex, { $date })
    }
weavero-people-ip-more = { $count } de plus
weavero-people-ip-why-note = { $name } a signé toutes les publications de cette liste et ne compte pas dans le score.
weavero-people-ip-short-add = Ajouter
weavero-people-ip-short-show = Montrer
weavero-people-ip-children = Pièces jointes et notes
weavero-people-ip-colltags = Collections et marqueurs
weavero-people-ip-notinlib = Introuvable dans vos bibliothèques
weavero-people-ip-abstract = Résumé
weavero-people-ip-abstract-from =
    { $date ->
        [none] Source : { $source ->
            [aps] la page du congrès de l’APS
           *[other] { $source }
        }
       *[other] Source : { $source ->
            [aps] la page du congrès de l’APS
           *[other] { $source }
        } · { $date }
    }
weavero-people-ip-matched =
    { $how ->
        [doi] Trouvé par le DOI
        [pmid] Trouvé par le PMID
        [volpage] Trouvé par la revue, le volume et la page
        [approx] Trouvé par un titre proche
       *[title] Trouvé par le titre et le premier auteur
    }
# Semantic Scholar's figures, asked for on a click: $h, $cites (numbers), $date, $url (the profile);
# why it failed: $why = nodoi, nomatch, error ($error: the error).
weavero-people-oa-figures = OpenAlex : indice h { $h } · indice i10 { $i10 } · { $cites } citations
weavero-people-fig-profiles = Pour ses { $count } profils OpenAlex réunis.
weavero-people-s2-figures = Semantic Scholar : indice h { $h } · { $cites } citations
weavero-people-s2-tip = Semantic Scholar, { $date } : { $url }
weavero-people-s2-how =
    { $of ->
        [0] Trouvé par ses publications avec un DOI.
       *[other] Trouvé par ses publications avec un DOI : { $shared } sur { $of } portent ce numéro d’auteur.
    }
weavero-people-s2-others =
    { $n ->
        [one] Un autre numéro d’auteur y porte son nom, sur moins de publications.
       *[other] { $n } autres numéros d’auteur y portent son nom, chacun sur moins de publications.
    }
weavero-people-last-try = Dernier essai, { $date } : { $why }
weavero-people-s2-failed =
    { $why ->
        [nodoi] Aucune de ses publications n’a de DOI pour le chercher.
        [nomatch] Semantic Scholar n’a pas de fiche qui soit clairement la sienne.
        [busy] Semantic Scholar est occupé. Réessayez dans une minute.
        [busyNoKey] Semantic Scholar refuse la plupart des requêtes faites sans clé.
       *[error] Semantic Scholar n’a pas pu être joint.
    }
weavero-people-s2-addkey = Ajoutez votre propre clé gratuite dans les Paramètres.
weavero-people-s2-failed-tip = Réponse de Semantic Scholar : { $error }
# Google Scholar: the researcher's public profile, read on a click. $h, $i10, $cites (numbers), $date,
# $url (the profile); why reading failed: $why = refused (a refusal or a robot check), error ($error).
weavero-people-gs-add = Ajouter le profil Google Scholar
weavero-people-gs-add-tip = Donner l’adresse de son profil Google Scholar public : sa première page est lue une fois, pour ses chiffres et pour vérifier que c’est le sien
weavero-people-gs-add-prompt = Collez l’adresse de son profil Google Scholar (scholar.google.com/citations?user=…) :
weavero-people-id-bad = Cet identifiant est incomplet ou n’est pas de ce type.
# Beside a field with unsaved text, when another value is to be edited: this one stays open.
weavero-people-edit-first = Enregistrez ou annulez d’abord cette valeur.
weavero-people-gs-bad = Ce n’est pas l’adresse d’un profil Google Scholar.
weavero-people-gs-find = Chercher sur Google Scholar
weavero-people-gs-find-tip = Chercher { $name } sur Google Scholar dans votre navigateur (Google demande de se connecter). Vous pouvez y raccourcir ou modifier la recherche. Copiez l’adresse de son profil : elle est remplie ici à votre retour.
weavero-people-gs-pasted = Rempli depuis le presse-papiers. Enregistrer pour le garder.
weavero-people-prof-add = Ajouter un profil…
weavero-people-prof-add-tip = Ajouter sa page sur un autre site, à partir de son adresse
weavero-people-prof-prompt = Collez l’adresse de son profil ({ $sites }) :
weavero-people-prof-bad =
    { $site ->
        [none] Ce n’est pas l’adresse d’un profil sur l’un de ces sites.
       *[other] C’est une page de { $site }, mais pas celle d’un profil.
    }
weavero-people-fact-other-profiles = Autres profils
weavero-people-gs-read-on = Chiffres de Google Scholar lus le { $date }
weavero-people-gs-figures = Google Scholar : indice h { $h } · indice i10 { $i10 } · { $cites } citations
weavero-people-gs-tip = Google Scholar, { $date } : { $url }
weavero-people-gs-failed =
    { $why ->
        [refused] Google Scholar a refusé la page (il peut demander de prouver que vous n’êtes pas un robot) : ouvrez le profil dans votre navigateur.
       *[error] Google Scholar n’a pas répondu : { $error }
    }
weavero-people-gsq-title = Est-ce son profil Google Scholar ?
weavero-people-gsq-line =
    { $kind ->
        [unread] Ses publications n’ont pas encore été comparées.
        [refused] Google Scholar n’a pas montré cette page (il peut demander de prouver que vous n’êtes pas un robot) : elle n’a pas été vérifiée.
        [error] La page n’a pas pu être lue : elle n’a pas été vérifiée.
        [name] Le nom du profil diffère de celui d’ici.
        [empty] Aucune publication n’y figure pour comparer.
        [nothing] Aucune publication de cette personne n’est connue ici pour comparer avec les { $of } du profil.
        [none] Aucune des { $of } publications du profil n’est connue ici.
        [titles] Les premières du profil :
       *[some] Publications connues ici : { $count } sur les { $of } du profil.
    }
weavero-people-gsq-act =
    { $act ->
        [open] Ouvrir le profil
        [no] Non
        [short] Oui
       *[yes] Oui, c’est le sien
    }
# On the profile's line in the Identifiers and Profiles, after its id; and the question's short form where there is no such line.
weavero-people-gsq-mark =
    { $kind ->
        [not] probablement pas le sien
        [busy] vérification…
       *[open] non confirmé
    }
weavero-people-gsq-ask = Profil Google Scholar ?
weavero-people-gsq-show = Afficher cette ligne dans « Identifiants et profils »
weavero-people-gsq-busy = Vérification du profil Google Scholar…
weavero-people-gsq-sure = { $count } des { $of } publications du profil sont les siennes
weavero-people-notes =
    .placeholder = Vos notes sur ce chercheur
weavero-people-note-unsaved = Cette note n’a pas pu être enregistrée. Weavero réessaie toutes les quelques secondes : gardez Zotero ouvert.
weavero-people-pane-note-open = Cliquer pour modifier cette note mise en forme dans l’onglet Notes
weavero-people-fact-country = Pays
weavero-people-fact-phd-country = Pays du doctorat
weavero-people-fact-birth-year = Année de naissance
weavero-people-sort-tip = Ordre de tri. Les chercheurs dont la valeur n’est pas encore connue viennent en dernier.
weavero-people-sort-heading =
    .label = Trier par
weavero-people-sort =
    .label = { $sort ->
            [first] Prénom
            [added] Date d’ajout (plus récents d’abord)
            [modified] Dernière modification (plus récentes d’abord)
            [items] Documents dans vos bibliothèques (les plus nombreux d’abord)
            [institution] Établissement (A–Z)
            [phdYear] Année du doctorat (plus anciennes d’abord)
            [birthYear] Année de naissance (plus anciennes d’abord)
           *[last] Nom
        }
weavero-people-filter = { $filter ->
        [noOrcid] Sans ORCID iD
        [noIds] Sans identifiant
        [inLib] Dans vos bibliothèques
        [thesis] Thèse dans vos bibliothèques
        [advisor] A des directeurs de thèse
        [student] A des doctorants
        [web] A une page web
        [conflict] Sources en désaccord
        [position] Poste
        [institution] Établissement
        [country] Pays
        [phdCountry] Pays du doctorat
        [birth] Décennie de naissance
       *[phd] Décennie du doctorat
    }
weavero-people-filter-tip = { $filter ->
        [noOrcid] Seulement les chercheurs sans ORCID iD.
        [noIds] Seulement les chercheurs sans aucun identifiant (ORCID, OpenAlex, IdRef, Wikidata) : Rechercher en ligne liste les profils portant leur nom.
        [inLib] Seulement les chercheurs auteurs d’au moins un document de vos bibliothèques (d’après leur nom).
        [thesis] Seulement les chercheurs auteurs d’une thèse de vos bibliothèques (d’après leur nom).
        [advisor] Seulement les chercheurs ayant un lien vers un directeur ou un codirecteur de thèse.
        [student] Seulement les chercheurs ayant un doctorant : un lien de doctorant dans leur fiche, ou le lien de directeur de thèse d’un autre chercheur vers eux.
        [web] Seulement les chercheurs ayant une page web.
        [conflict] Seulement les chercheurs dont une information a des sources en désaccord, ou une nouvelle valeur à vérifier.
        [position] Seulement les chercheurs ayant ce poste.
        [institution] Seulement les chercheurs de cet établissement.
        [country] Seulement les chercheurs dont l’établissement actuel est dans ce pays.
        [phdCountry] Seulement les chercheurs ayant obtenu leur doctorat dans ce pays.
        [birth] Seulement les chercheurs nés dans cette décennie (Wikidata).
       *[phd] Seulement les chercheurs ayant obtenu leur doctorat dans cette décennie.
    }
weavero-people-filter-unknown = Inconnu
weavero-people-decade = Années { $decade }
# people4 (MJT 2026-11-24): a researcher's name edited in place, the other forms of the name,
# the sort's label, the filter funnel. The title's tooltip: a click edits the name.
weavero-people-name-edit-tip = Cliquez pour modifier le nom
# Tooltip of the "you" mark beside a name the user typed.
weavero-people-name-mine-tip = Nom saisi par vous : une recherche en ligne ne le change jamais
# The two fields of the name being edited, as Zotero edits a creator.
weavero-people-name-last =
    .placeholder = Nom
    .aria-label = Nom
weavero-people-name-first =
    .placeholder = Prénom
    .aria-label = Prénom
weavero-people-name-empty = Un chercheur doit avoir un nom de famille : le nom n’a pas été modifié.
# The row of the other forms of the name (ORCID, OpenAlex, Wikidata, the user's items, the user's own).
weavero-people-fact-other-names = Autres noms
# A source of a form of the name: how the creators of the user's libraries write it.
weavero-people-source-items = vos documents
# A source of a value: the alerts file (Settings → Feeds), whose followed authors a Build reads, with their ids.
weavero-people-source-radar = fichier d’alertes
# The plain label before the sort button; the button shows the order alone ($sort as in weavero-people-sort).
weavero-people-sort-label = Tri :
weavero-people-sort-current = { $sort ->
        [first] Prénom
        [added] Date d’ajout
        [modified] Dernière modification
        [items] Documents dans vos bibliothèques
        [institution] Établissement
        [phdYear] Année du doctorat
        [birthYear] Année de naissance
       *[last] Nom
    }
# The funnel beside the sort: its tooltip and spoken name, and its popup's name.
weavero-people-funnel-tip = Filtrer les chercheurs
# The funnel's popup: the hint at the top left; Clear (the popup stays open); the red × (Clear and Close).
weavero-people-filter-hint = Alt+clic pour exclure
weavero-people-filter-hint-tags = Alt+clic pour exclure ; les marqueurs ne peuvent pas être exclus
weavero-people-filter-clear-all = Effacer
    .title = Effacer tous les filtres de chercheurs (garder cette fenêtre ouverte)
    .aria-label = Effacer tous les filtres de chercheurs
weavero-people-filter-clear-close = Effacer et fermer
# Tooltip of a value's chip. $value: the value (a position, a country, a decade, Unknown...); $count: the researchers with it.
weavero-people-filter-value-tip =
    { $value } ({ $count })
    Clic : seulement ceci. { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    } : ajouter. Alt+clic : exclure.
# The last line of the tooltip of an entry of the Researchers page's left pane. $platform: mac or other.
weavero-people-pick-tip = Clic : seulement ceci. { $platform ->
        [mac] ⌘clic
       *[other] Ctrl+clic
    } : ajouter.
weavero-people-filter-tile-tip = { $value } ({ $count })
# Researchers, the right pane (see en-US).
weavero-people-pane-none = Aucun chercheur sélectionné
weavero-people-pane-count =
    { $count ->
        [one] { $count } chercheur sélectionné
       *[other] { $count } chercheurs sélectionnés
    }
weavero-people-pane-open = Ouvrir
# A researcher's page (ppcols140): the accessible names of the drag handles between its two tracks and
# between its Publications and their item pane (a drag resizes, a double-click resets).
weavero-people-split-label = Redimensionner les colonnes
weavero-people-ip-split-label = Redimensionner le volet du document
weavero-people-psplit-label = Redimensionner les publications
weavero-people-psplit-views = Ce que la page affiche
weavero-people-psplit-view =
    { $show ->
        [fold] Détails uniquement
        [both] Détails et { $tab }
       *[max] { $tab } uniquement
    }
weavero-people-psplit-pill = { $view } · faire glisser pour redimensionner
weavero-people-pane-toggle =
    { $state ->
        [open] Masquer le volet des détails
       *[closed] Afficher le volet des détails
    }
# The tooltip of the left pane's toggle, as weavero-pane-toggle-collections in the library tab (the details
# pane's toggle says Zotero's own toggle-item-pane; weavero-people-pane-toggle only where Zotero lacks it).
weavero-people-side-toggle = Masquer/afficher le panneau de navigation
# The right pane's part on a researcher's items in your libraries (MJT 2026-12-02, people-pane.ts). A "work" is
# one publication: its copies in several libraries (the same DOI, or the same title and year) count once. The
# section's title stays weavero-people-dupe-items (how many items).
# $count: the works.
weavero-people-pane-wk-count =
    { $count ->
        [1] 1 publication
       *[other] { $count } publications
    }
# $mine, $groups: how many of the works have a copy in My Library, in a group library (a work in both counts in both).
weavero-people-pane-wk-split = { $mine } dans Ma bibliothèque · { $groups } dans des bibliothèques de groupe
# The bar chart's tooltip on one year, or on a group of years. $year: "2003" or "1990–1994"; $count: its works.
weavero-people-pane-wk-year =
    { $count ->
        [1] { $year } : 1 publication
       *[other] { $year } : { $count } publications
    }
# The chart's name for screen readers. $list: each year with its works, as weavero-people-pane-wk-year writes them.
weavero-people-pane-wk-chart = Publications par année : { $list }
# The parts' headings.
weavero-people-pane-wk-coauthors = Coauteurs dans vos bibliothèques
weavero-people-pane-wk-venues = Publié dans
weavero-people-pane-wk-collections = Dans les collections
weavero-people-pane-wk-latest =
    { $source ->
        [openalex] Dernières publications
       *[library] Dernières publications dans vos bibliothèques
    }
# A co-author's chip tooltip. $name: the co-author; $count: the works they share with the researcher.
weavero-people-pane-wk-coauthor-tip =
    { $count ->
        [1] 1 publication commune
       *[other] { $count } publications communes
    }
# Its line for the publications that bear the co-author's name under another OpenAlex profile, not in the count.
weavero-people-pane-wk-coauthor-also =
    { $count ->
        [1] 1 autre publication sous le même nom : il peut s’agir d’une autre personne, ou d’un autre profil OpenAlex de la même
       *[other] { $count } autres publications sous le même nom : il peut s’agir d’une autre personne, ou d’un autre profil OpenAlex de la même
    }
# Its second line when the co-author is a researcher of the tab.
weavero-people-pane-wk-coauthor-open = Cliquez pour ouvrir sa page.
# A collection's tooltip. $library: the library that holds it.
weavero-people-pane-wk-collection-tip = Montrer cette collection dans { $library }
weavero-people-pane-wk-more-coauthors =
    { $count ->
        [one] { $count } coauteur de plus, non affiché
        [many] { $count } coauteurs de plus, non affichés
       *[other] { $count } coauteurs de plus, non affichés
    }
weavero-people-pane-wk-more-venues =
    { $count ->
        [one] { $count } revue ou éditeur de plus, non affiché
        [many] { $count } revues ou éditeurs de plus, non affichés
       *[other] { $count } revues ou éditeurs de plus, non affichés
    }
weavero-people-pane-wk-more-collections =
    { $count ->
        [one] { $count } collection de plus, non affichée
        [many] { $count } collections de plus, non affichées
       *[other] { $count } collections de plus, non affichées
    }
# The "×2" badge after a latest work, for screen readers. $count: its copies.
weavero-people-pane-wk-copies = { $count } exemplaires dans vos bibliothèques
# The button under the part, and its tooltip. $library: the library it searches; $name: the researcher's last name.
# Researchers, page modes and family-tree dates (see en-US).
weavero-people-page-done = Terminé
weavero-people-lt-when =
    { $kind ->
        [range] { $type } { $from }–{ $to }
        [from] { $type } à partir de { $from }
        [until] { $type } jusqu’en { $to }
        [unknown] { $type } { $from } ?
       *[end] { $type } { $to }
    }
weavero-people-lt-when-tip = { $date } : la source ne dit pas si le lien a commencé ou s’est terminé cette année-là.
weavero-people-lt-edge-of = { $label } ({ $mentor })
# Researchers, the Google Contacts design, step 2 (see en-US).
weavero-people-nav =
    { $view ->
        [followed] Suivies
        [check] À vérifier
        [queue] Liens suggérés
        [dupes] Doublons
        [conflict] Sources en désaccord
        [noOrcid] Sans ORCID
        [notes] Avec notes
       *[all] Chercheurs
    }
weavero-people-nav-head =
    { $group ->
        [manage] Corriger et gérer
       *[browse] Parcourir par
    }
weavero-people-dupe-none = Aucun doublon possible.
weavero-people-fchip =
    { $state ->
        [out] { $filter } : pas { $value }
       *[in] { $filter } : { $value }
    }
weavero-people-fchip-toggle =
    { $state ->
        [out] Pas : { $filter }
       *[in] { $filter }
    }
weavero-people-fchip-remove = Retirer ce filtre
weavero-people-sel =
    { $act ->
        [follow] Suivre
        [unfollow] Ne plus suivre
        [merge] Fusionner
       *[all] Tout sélectionner
    }
weavero-people-sel-count =
    { $count ->
        [one] { $count } sélectionné
       *[other] { $count } sélectionnés
    }
weavero-people-sel-merge-tip = Cochez exactement deux chercheurs pour les fusionner
weavero-people-sel-merge-into =
    .label = Fusionner dans { $name }
weavero-people-sel-row = Sélectionner { $name }
weavero-people-row-act =
    { $act ->
        [follow] Suivre
        [unfollow] Ne plus suivre
        [edit] Modifier
       *[more] Plus d’actions
    }
weavero-people-row-menu =
    .label = { $act ->
            [open] Ouvrir
            [edit] Modifier
            [follow] Suivre
            [unfollow] Ne plus suivre
            [check] Marquer à vérifier
            [checked] Marquer comme vérifiée
            [refresh] Rechercher à nouveau en ligne
            [self] C’est moi
            [notself] Ce n’est pas moi
            [guide] Guide en ligne : les filtres
           *[remove] Retirer…
        }
weavero-people-table-colmenu =
    .label = { $col ->
            [name] Nom
            [disagree] Désaccord
            [institution] Établissement
            [country] Pays
            [papers] Dans vos bibliothèques
            [papersMine] Ma bibliothèque
            [papersGroups] Bibliothèques de groupe
            [advisor] Directeur de thèse
           *[phd] Année de thèse
        }
weavero-people-table-colreset =
    .label = Rétablir les colonnes par défaut
# Researchers' tags (see en-US).
weavero-people-tags = Marqueurs
weavero-people-tags-col =
    .label = Marqueurs
weavero-people-tagsel-none = Aucun marqueur à afficher
weavero-people-tagsel-actions =
    .title = Actions sur les marqueurs
weavero-people-tagsel-deselect =
    .label = Tout désélectionner
weavero-people-tag-menu =
    .label = { $act ->
            [color] Attribuer une couleur
            [nocolor] Retirer la couleur
            [position] Position
            [rename] Renommer le marqueur…
           *[delete] Supprimer le marqueur…
        }
weavero-people-tag-add =
    .placeholder = Ajouter un marqueur
weavero-people-tag-remove = Retirer { $name }
weavero-people-bulk-tag = Marqueur
weavero-people-bulk-tag-new =
    .label = Nouveau marqueur…
weavero-people-tag-new-prompt = Ajouter aux chercheurs sélectionnés le marqueur :
weavero-people-tag-rename-prompt = Renommer « { $name } » pour tous les chercheurs :
weavero-people-tag-delete-ask =
    { $count ->
        [one] Retirer le marqueur « { $name } » de { $count } chercheur ?
       *[other] Retirer le marqueur « { $name } » de { $count } chercheurs ?
    }
weavero-people-tag-colors-full = Neuf marqueurs au plus ont une couleur.
weavero-pref-people-enable =
    .aria-label = Activer Chercheurs
weavero-pref-people-desc = Ce que vous savez des chercheurs, sources à l’appui. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-people-toolbar-button =
    .label = Bouton Chercheurs dans la barre d’outils du panneau des collections
weavero-pref-people-toolbar-button-desc = Ouvre l’onglet Chercheurs ; <strong>Ctrl/Cmd+clic</strong> l’ouvre à côté.
weavero-pref-people-map =
    .label = Onglet Connexions dans la page d’un chercheur
weavero-pref-people-map-desc = Une carte de sa famille académique et de ses coauteurs.
weavero-pref-people-names-desc = L’écriture des noms dans chaque partie de Chercheurs. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-sources-desc = Ce que Weavero demande en ligne. Détails : clic sur un nom. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-source-gives =
    { $source ->
        [openalex] Publications, citations, articles citants
        [orcid] Postes, établissements, thèse, sites
        [hal] Identifiant HAL (archive française)
        [zbmath] Maths et mécanique : domaines, ids
        [thesesfr] Thèses françaises : directeurs, docteurs
        [idref] Id. de bibliothèque, année de naissance
        [wikidata] Directeurs, doctorants, profils ailleurs
        [s2key] Citations, résumés. Votre clé : en place
        [s2] Citations, résumés ; rarement sans clé
        [epmc] Sciences de la vie : articles et résumés
        [inspire] Hautes énergies : postes, thèse
        [anr] Financements ANR, par ORCID ou nom
        [ads] Astronomie, physique. <a data-l10n-name="key-field">Clé nécessaire</a>
        [adskey] Astronomie, physique. <a data-l10n-name="key-field">Avec clé</a>
       *[scholar] Les citations d’un profil, sur un clic
    }
weavero-pref-source-today =
    { $n ->
        [0] aucune ce jour
       *[other] { $n } ce jour
    }
    .title = Requêtes envoyées aujourd’hui
# As above, for a service that says how many requests are left today.
weavero-pref-source-left = { $n } ce jour, reste { $left }
weavero-pref-ads-key = Clé SciX (NASA ADS) :
weavero-pref-ads-key-desc = Articles citants et références en astronomie et physique. <a data-l10n-name="key-page">Obtenir une clé</a> <a data-l10n-name="guide-link" title="En savoir plus">En savoir plus</a>
weavero-pref-sources-links = Liens seulement (ouverts dans le navigateur)
weavero-pref-sources-links-desc = CNKI, Baidu Scholar, ResearchGate, Scopus… : Weavero ne les lit jamais.
# The user's own OpenAlex key (oakey140): the field's label, then one line with a link to
# OpenAlex's key page (<a data-l10n-name="key-page">; its address is in prefs.html).
weavero-pref-people-openalex-key = Clé OpenAlex :
weavero-pref-people-openalex-key-desc = Environ 10 000 requêtes par jour ; sans clé, 1 000. <a data-l10n-name="key-page">Obtenir une clé gratuite</a> <a data-l10n-name="guide-link" title="En savoir plus">En savoir plus</a>
weavero-pref-people-s2-key = Clé Semantic Scholar :
weavero-pref-people-s2-key-desc = 1 requête par seconde ; sans clé, une limite commune. <a data-l10n-name="key-page">Demander une clé</a> <a data-l10n-name="guide-link" title="En savoir plus">En savoir plus</a>
# Data Sources: the user's own email address, sent to Crossref alone (lib/crossref-mail.ts). One line each.
weavero-pref-crossref-mail = E-mail pour Crossref :
weavero-pref-crossref-mail-desc = Facultatif. Avec une adresse, Crossref accepte plus de requêtes à la fois.
weavero-pref-crossref-mail-sent = Envoyé à Crossref seul, qui peut vous attribuer les requêtes. <a data-l10n-name="guide-link" title="En savoir plus">En savoir plus</a>
weavero-pref-crossref-mail-bad = Ce n’est pas une adresse e-mail. Elle n’est pas utilisée.
weavero-pref-key-state =
    { $state ->
        [checking] Vérification…
        [ok] Clé acceptée.
        [left] { $left ->
            [one] Clé acceptée : il reste { $left } requête aujourd’hui.
           *[other] Clé acceptée : il reste { $left } requêtes aujourd’hui.
        }
        [inactive] { $service } n’a pas encore activé cette clé : voyez votre compte sur son site.
        [busy] Vérification impossible pour l’instant : { $service } est occupé. Réessayez dans une minute.
        [shape] Ce ne peut pas être une clé : vérifiez que vous l’avez copiée en entier.
       *[unreachable] { $service } n’a pas pu être joint. Réessayez plus tard.
    }
weavero-pref-key-checked = { $said } Vérifiée le { $date }.
weavero-pref-key-check = Vérifier
weavero-key-kept =
    { $state ->
        [lost] La clé enregistrée ne peut pas être ouverte sur cet ordinateur : saisissez-la de nouveau.
       *[session] Non enregistrée : cette clé sert jusqu’à la fermeture de Zotero.
    }
weavero-pref-people-names-list = Liste des chercheurs
weavero-pref-people-names-heading = Titre de la page d’un chercheur
weavero-pref-people-names-links = Liens (directeurs de thèse, doctorants…)
weavero-pref-people-names-tree = Arbre généalogique académique
weavero-pref-people-names-last =
    .label = Nom, Prénom
weavero-pref-people-names-first =
    .label = Prénom Nom
# Sauvegardes des données de Weavero (modules/backups.ts).
weavero-pref-backups-title = Sauvegardes
weavero-pref-backups-desc = Zotero ne sauvegarde pas Weavero, qui fait ses propres sauvegardes. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-backups-auto =
    .label = Sauvegarder automatiquement
weavero-pref-backups-auto-desc = Chaque jour et avant chaque mise à jour, données et paramètres copiés.
weavero-pref-backups-keep-lead = Garder les
weavero-pref-backups-keep-unit = { $count ->
        [one] dernière sauvegarde quotidienne
       *[other] dernières sauvegardes quotidiennes
    }
weavero-pref-backups-keep-desc = Des autres sauvegardes, les 5 dernières de chaque sorte sont gardées.
weavero-pref-backups-actions-title = Vos sauvegardes
weavero-pref-backups-now = Sauvegarder maintenant
weavero-pref-backups-restore = Restaurer…
weavero-pref-backups-export = Exporter…
weavero-pref-backups-import = Importer…
weavero-pref-backups-open = Ouvrir le dossier
weavero-pref-backups-where = Les sauvegardes sont gardées dans { $path }
weavero-pref-backups-last = Dernière sauvegarde : { $date } ({ $reason }). { $count ->
        [one] { $count } sauvegarde
       *[other] { $count } sauvegardes
    }, { $size } en tout.
weavero-pref-backups-none = Aucune sauvegarde pour l’instant.
weavero-pref-backups-last-error = La dernière sauvegarde a échoué ({ $date }) : { $error }
weavero-pref-backups-restored = { $kind ->
        [import] Importé le { $date } depuis le fichier sauvegardé sous { $from }. Pour l’annuler, restaurez la sauvegarde « Avant une importation » du { $pre }.
       *[other] Restauré le { $date } depuis la sauvegarde du { $from }. Pour l’annuler, restaurez la sauvegarde « Avant une restauration » du { $pre }.
    }
weavero-pref-backups-pending = { $kind ->
        [import] Une importation attend que Zotero redémarre.
       *[other] Une restauration de la sauvegarde du { $date } attend que Zotero redémarre.
    } Weavero l’écrit avant de lire ses données, si bien que rien de ce qu’il garde encore en mémoire ne peut l’écraser.
weavero-pref-backups-pending-restart = Redémarrer Zotero maintenant
weavero-pref-backups-pending-cancel = Annuler la restauration
weavero-pref-backups-working = Sauvegarde en cours…
weavero-pref-backups-backed-up = Sauvegardé : { $date }.
weavero-pref-backups-exported = Écrit : { $path }
weavero-pref-backups-staged = C’est fait : Weavero la restaure au prochain démarrage de Zotero.
weavero-pref-backups-cancel-failed = La restauration n’a pas été annulée : Weavero n’a pas pu supprimer son fichier. Cliquez de nouveau sur « Annuler la restauration » avant de redémarrer Zotero.
weavero-pref-backups-cancel-starting = La restauration n’a pas été annulée : Weavero est encore en cours de démarrage. Réessayez dans un instant.
weavero-pref-backups-failed = Cela n’a pas fonctionné : { $error }
weavero-pref-backups-checking = Vérification de la sauvegarde…
weavero-pref-backups-held = Un autre programme bloque l’un des fichiers de Weavero : impossible de montrer pour l’instant ce qui changerait. Réessayez plus tard.
weavero-pref-backups-pick = Choisissez une sauvegarde : ce que sa restauration changerait s’affiche en dessous.
weavero-pref-backups-no-backups = Il n’y a encore aucune sauvegarde à restaurer.
weavero-pref-backups-from-file = Depuis le fichier { $file }, créé le { $date } par Weavero { $version }. Ce que son importation changerait :
weavero-pref-backups-opt-data =
    .label = Données
weavero-pref-backups-opt-settings =
    .label = Paramètres
weavero-pref-backups-go-restore = Restaurer cette sauvegarde…
weavero-pref-backups-go-import = Importer ce fichier…
weavero-pref-backups-cancel = Annuler
weavero-backups-ask-title = Restaurer une sauvegarde de Weavero
weavero-backups-ask-restore = Restaurer { $what ->
        [data] les données de Weavero
        [settings] les paramètres de Weavero
       *[both] les données et les paramètres de Weavero
    } depuis la sauvegarde du { $date } ? Ce que vous avez maintenant est sauvegardé d’abord.
weavero-backups-ask-import-title = Importer des données de Weavero
weavero-backups-ask-import = Remplacer { $what ->
        [data] les données de Weavero
        [settings] les paramètres de Weavero
       *[both] les données et les paramètres de Weavero
    } par ceux de { $file } ? Ce que vous avez maintenant est sauvegardé d’abord.
weavero-backups-ask-restart = Redémarrer Zotero maintenant
weavero-backups-ask-later = Au prochain démarrage
weavero-backups-export-title = Exporter les données de Weavero
weavero-backups-import-title = Importer des données de Weavero
# Reset All Settings to Default, Restore Settings from a Saved Copy (modules/prefs-reset.ts): see en-US.
weavero-pref-prefs-reset-title = Réinitialiser les paramètres
weavero-pref-prefs-reset-desc = Tous les paramètres de Weavero par défaut ; vos données restent.
weavero-pref-prefs-reset-button = Rétablir tous les paramètres par défaut…
weavero-pref-prefs-restore-button = Restaurer les paramètres depuis une copie enregistrée…
weavero-prefs-reset-warn-title = Réinitialiser les paramètres de Weavero ?
weavero-prefs-reset-warn-intro =
    { $count ->
        [1] Le paramètre de Weavero que vous avez modifié revient à sa valeur par défaut.
       *[other] Les { $count } paramètres de Weavero que vous avez modifiés reviennent à leur valeur par défaut.
    }
weavero-prefs-reset-warn-data = Vos données restent telles quelles.
weavero-prefs-reset-warn-state = Vos fenêtres, onglets et panneaux restent tels quels.
weavero-prefs-reset-warn-saved = Vos paramètres actuels sont d’abord enregistrés dans { $path }.
weavero-prefs-reset-warn-restart = Certains paramètres ne changent qu’après le redémarrage de Zotero.
weavero-prefs-reset-warn-ok = Réinitialiser les paramètres
weavero-prefs-reset-failed-title = Les paramètres de Weavero n’ont pas été réinitialisés
weavero-prefs-reset-failed = Vos paramètres actuels n’ont pas pu être enregistrés dans { $path } : rien n’a été réinitialisé. Vérifiez que le dossier est accessible en écriture et que le disque n’est pas plein, puis réessayez.
weavero-prefs-reset-done-title = Les paramètres de Weavero sont réinitialisés
weavero-prefs-reset-done = { $count ->
        [1] { $count } paramètre est revenu à sa valeur par défaut.
       *[other] { $count } paramètres sont revenus à leur valeur par défaut.
    } Vos paramètres précédents sont enregistrés dans { $path }.
weavero-prefs-reset-done-failed = { $count ->
        [1] { $count } paramètre n’a pas pu être réinitialisé : { $keys }.
       *[other] { $count } paramètres n’ont pas pu être réinitialisés : { $keys }.
    }
weavero-prefs-reset-done-restart = Certains paramètres ne changent qu’après le redémarrage de Zotero.
weavero-prefs-reset-later = Plus tard
weavero-prefs-reset-status-nothing = Tous les paramètres de Weavero sont déjà à leur valeur par défaut.
weavero-prefs-reset-status = { $failed ->
        [0] { $count ->
            [1] Réinitialisé : { $count } paramètre est revenu à sa valeur par défaut.
           *[other] Réinitialisé : { $count } paramètres sont revenus à leur valeur par défaut.
        }
       *[other] Réinitialisé : { $count } paramètres sont revenus à leur valeur par défaut, { $failed } n’ont pas pu l’être.
    } Paramètres précédents : { $path }
weavero-prefs-restore-pick-title = Restaurer les paramètres de Weavero
weavero-prefs-restore-warn-title = Restaurer les paramètres de Weavero ?
weavero-prefs-restore-warn-intro = { $count ->
        [1] { $count } paramètre reprend la valeur enregistrée dans { $file } le { $date }.
       *[other] { $count } paramètres reprennent les valeurs enregistrées dans { $file } le { $date }.
    }
weavero-prefs-restore-warn-kept = Vos données, fenêtres, onglets et panneaux restent tels quels.
weavero-prefs-restore-warn-saved = Vos paramètres actuels sont d’abord enregistrés dans { $path }.
weavero-prefs-restore-warn-ok = Restaurer les paramètres
weavero-prefs-restore-failed-title = Les paramètres de Weavero n’ont pas été restaurés
weavero-prefs-restore-failed = Vos paramètres actuels n’ont pas pu être enregistrés dans { $path } : rien n’a été restauré. Vérifiez que le dossier est accessible en écriture et que le disque n’est pas plein, puis réessayez.
weavero-prefs-restore-partial-title = Certains paramètres attendent un redémarrage
weavero-prefs-restore-partial = { $count ->
        [1] { $count } paramètre n’a pas pu être remis dans cette session : { $keys }. Redémarrez Zotero, puis restaurez de nouveau la même copie.
       *[other] { $count } paramètres n’ont pas pu être remis dans cette session : { $keys }. Redémarrez Zotero, puis restaurez de nouveau la même copie.
    }
weavero-prefs-restore-status = { $failed ->
        [0] { $count ->
            [1] Restauré depuis { $file } : { $count } paramètre modifié.
           *[other] Restauré depuis { $file } : { $count } paramètres modifiés.
        }
       *[other] Restauré depuis { $file } : { $count } paramètres modifiés, { $failed } en attente du redémarrage de Zotero.
    }
weavero-prefs-restore-status-nothing = Les paramètres de cette copie sont ceux que vous avez déjà : rien à restaurer.
weavero-prefs-restore-unreadable = Ce fichier n’a pas pu être lu.
weavero-prefs-restore-not-settings = Ce fichier n’est pas une copie des paramètres de Weavero.
weavero-prefs-restore-newer = Cette copie a été faite par une version plus récente de Weavero : mettez Weavero à jour pour la restaurer.
weavero-prefs-restore-damaged = Cette copie est endommagée : rien n’a été restauré.
weavero-backups-row = { $date } — { $reason } — { $size }
weavero-backups-reason-daily = quotidienne
weavero-backups-reason-manual = Sauvegarder maintenant
weavero-backups-reason-pre-restore = avant une restauration
weavero-backups-reason-pre-import = avant une importation
weavero-backups-reason-import = importée depuis { $file }
weavero-backups-reason-update = avant la mise à jour vers { $to }
weavero-backups-reason-update-from = avant la mise à jour de { $from } vers { $to }
weavero-backups-reason-other = automatique ({ $reason })
weavero-backups-store-bookmarks = Marque-pages
weavero-backups-store-outlines = Plans
weavero-backups-store-ann-order = Ordre des annotations
weavero-backups-store-note-view = Plans et replis des notes
weavero-backups-store-sessions = Sessions d’onglets
weavero-backups-store-saved-windows = Fenêtres enregistrées
weavero-backups-store-tab-groups-file = Groupes d’onglets (copie fichier)
weavero-backups-store-tab-groups-bak = Groupes d’onglets (copie précédente)
weavero-backups-store-outline-eval = Évaluations des plans
weavero-backups-store-feeds = Listes des flux
weavero-backups-store-suggested = Articles qui ne vous intéressent pas
weavero-backups-store-feeds-export = Fichier d’alertes
weavero-backups-store-tab-groups = Groupes d’onglets
weavero-backups-store-settings = Paramètres
weavero-backups-diff-line = { $store } : { $changes }
weavero-backups-diff-added = { $count ->
        [one] { $count } ajouté
       *[other] { $count } ajoutés
    }
weavero-backups-diff-removed = { $count ->
        [one] { $count } supprimé
       *[other] { $count } supprimés
    }
weavero-backups-diff-changed = { $count ->
        [one] { $count } modifié
       *[other] { $count } modifiés
    }
weavero-backups-diff-file-added = ajouté (absent aujourd’hui)
weavero-backups-diff-file-removed = supprimé (absent de cette sauvegarde)
weavero-backups-diff-file-changed = remplacé
weavero-backups-diff-file-not-copied = présent aujourd’hui, mais ne peut pas aller dans la copie que Weavero fait d’abord (trop volumineux, ou trop de fichiers) : tant qu’il est là, les données de Weavero ne peuvent pas être remplacées
weavero-backups-diff-none = Rien ne changerait : ceci contient les données et les paramètres que vous avez maintenant.
weavero-backups-not-taken = Non repris du fichier : { $names }. Ils restent tels que vous les avez ; modifiez-les dans les paramètres.
weavero-backups-not-taken-updates = paramètres de mise à jour
weavero-backups-not-taken-app-links = liens d’application et leurs schémas
weavero-backups-not-taken-skip-confirm = « Ouvrir sans boîte de dialogue de confirmation »
weavero-backups-not-taken-file-links = liens vers des fichiers
weavero-backups-failed-title = Weavero n’a pas pu sauvegarder ses données
weavero-backups-failed-kept = Vos sauvegardes précédentes sont gardées.
weavero-backups-failed-disk-full = Le disque est plein.
weavero-backups-failed-locked = Un autre programme bloque l’un des fichiers de Weavero. Weavero réessaie à la prochaine sauvegarde.
weavero-backups-failed-too-large = Les données de Weavero dépassent la taille permise pour une sauvegarde (256 Mo).
weavero-backups-failed-other = Un problème est survenu : { $error }
weavero-backups-damaged = Cette sauvegarde est endommagée (un fichier ne correspond pas à son relevé) et a été supprimée.
weavero-backups-damaged-kept = Cette sauvegarde est endommagée (un fichier ne correspond pas à son relevé). Son dossier est conservé : il contient ce que vous aviez avant une restauration interrompue à mi-chemin.
weavero-backups-unreadable = Cette sauvegarde n’est pas utilisable pour l’instant : un autre programme bloque peut-être l’un de ses fichiers. Réessayez plus tard, ou après avoir redémarré l’ordinateur.
weavero-backups-starting = Weavero est encore en cours de démarrage. Réessayez dans un instant.
weavero-backups-import-newer = Ce fichier a été créé par une version plus récente de Weavero. Mettez Weavero à jour, puis importez-le.
weavero-backups-import-not-weavero = Ce n’est pas un fichier exporté par Weavero.
weavero-backups-restored-title = Weavero a restauré une sauvegarde
weavero-backups-restored = Les données et les paramètres de Weavero sont ceux de la sauvegarde du { $date }. Pour l’annuler, restaurez la copie faite juste avant, dans Paramètres → Weavero → Sauvegardes.
weavero-backups-restored-sessions = Les fenêtres ouvertes ont été laissées telles quelles : choisissez la session à ouvrir dans « Lister tous les onglets », sous Sessions.
weavero-backups-restore-failed-title = Weavero n’a pas restauré la sauvegarde
weavero-backups-restore-failed = La sauvegarde du { $date } n’a pas été restaurée : vos données et vos paramètres sont tels qu’ils étaient.
weavero-backups-restore-file = Le fichier « { $file } » de cette sauvegarde manque, ne peut pas être lu ou n’est plus tel qu’il a été écrit.
weavero-backups-restore-too-large = La sauvegarde du { $date } n’a pas été restaurée : le fichier « { $file } » est trop volumineux pour la copie que Weavero fait d’abord. Rien n’a été modifié.
weavero-backups-restore-half = La restauration de la sauvegarde du { $date } s’est arrêtée à mi-chemin, et l’état précédent n’a pas pu être rétabli : une partie des données de Weavero peut maintenant être celle de cette sauvegarde.
weavero-backups-restore-half-kept = Ce que vous aviez se trouve dans le dossier « { $folder } », avec les autres sauvegardes. Paramètres → Weavero → Sauvegardes indique où elles sont.
# Researchers: the lineage tree (peoplenet, 2026-11-25).
weavero-people-lt-back = Précédent
weavero-people-lt-forward = Suivant
weavero-people-lt-home = Revenir à { $name }
weavero-people-lt-zoom-in = Zoom avant
weavero-people-lt-zoom-out = Zoom arrière
weavero-people-lt-fit = Afficher tout l’arbre
weavero-people-lt-export = Exporter
weavero-people-lt-export-svg =
    .label = Image SVG…
weavero-people-lt-export-png =
    .label = Image PNG…
weavero-people-lt-export-csv =
    .label = Tableau CSV…
weavero-people-lt-export-title = Exporter l’arbre de filiation
weavero-people-lt-edge =
    { $type ->
        [phd] Doctorat
        [coadvisor] Codirection
        [postdoc] Postdoc
        [research] Chercheur
        [ra] Assistant de recherche
       *[other] Autre
    }
weavero-people-lt-more-up =
    { $count ->
        [one] { $count } encadrant de plus, non affiché
        [many] { $count } encadrants de plus, non affichés
       *[other] { $count } encadrants de plus, non affichés
    }
weavero-people-lt-more-down =
    { $count ->
        [one] { $count } élève de plus, non affiché
        [many] { $count } élèves de plus, non affichés
       *[other] { $count } élèves de plus, non affichés
    }
weavero-people-lt-fewer = Afficher moins
weavero-people-lt-phd = Doctorat { $year }
weavero-people-lt-tree-inst = l’établissement qu’indique l’{ $source }, peut-être un ancien
weavero-people-lt-aft-tip = La page de ce chercheur sur l’{ $source } ({ $licence })
weavero-people-lt-open-tip = Ouvrir ce chercheur dans Chercheurs
weavero-people-lt-follow-tip = Ajouter aux Chercheurs et suivre
weavero-people-lt-card-tip = Cliquer pour centrer l’arbre sur ce chercheur
weavero-people-lt-grants = Subventions NIH : { $list }
# The line under the family tree, under the Mentors and Trainees card and in the picture's foot: "Sources: Wikidata (CC0) ·
# Academic Family Tree (CC BY 4.0, export of 2026-04)". weavero-people-lt-open-in: the right-click menu of a person there.
weavero-people-lt-sources = Sources : { $sources }
weavero-people-lt-export-of = export de { $version }
weavero-people-lt-open-in =
    .label = Ouvrir dans { $source }
weavero-people-lt-chip-from = Source : { $sources }
# Where a value comes from, in its tooltip (srctip140): weavero-people-lt-chip-from without a day; with one,
# "From: OpenAlex and ORCID, read on 2026-12-10" when every source was read that day, else each source with its own
# (weavero-people-from-dated), inside the list of weavero-people-lt-chip-from. $sources a list of names; $date a day.
# weavero-people-from-years: the years beside a name ("Ada Kumquat (1998-2002)"), when only some of its sources give them.
# weavero-people-from-byname: the figures of "In your libraries, by author name".
weavero-people-from-read = Source : { $sources }, lu le { $date }
weavero-people-from-dated = { $source } ({ $date })
weavero-people-from-years = Source des années : { $sources }
weavero-people-from-byname = Compté dans vos documents, par le nom de l’auteur
# The researcher header's Data Sources button: its tooltip.
weavero-people-src-button = Sources des données
weavero-people-srcf-tip = Filtrer toute la page par source de données
weavero-people-srcf-field = Source
weavero-people-srcf-values =
    { $count ->
        [one] { $count } valeur
       *[other] { $count } valeurs
    }
weavero-people-srcf-none =
    { $how ->
        [hidden] Seulement { $sources }, masqué
       *[only] Rien ici pour { $sources }
    }
weavero-people-srcf-open = N’afficher que ce que { $source } a donné, sur la page du chercheur
# The Academic Family Tree's credit on that page: $name the site, $licence its licence,
# $version the date of the export Weavero reads.
weavero-people-src-aft = { $name }, { $licence }, export de { $version }
# The Data Sources page's line on where the citation figures (h-index, i10-index, citations) come from: $how
# "works" when Weavero computed them from the OpenAlex works listed, else $source names the source (a proper name);
# $date the day they were read, "none" when unknown.
weavero-people-src-metrics =
    .label = { $how ->
        [works] { $date ->
            [none] Indicateurs de citations : calculés à partir des publications OpenAlex listées
           *[other] Indicateurs de citations : calculés à partir des publications OpenAlex listées, { $date }
        }
       *[other] { $date ->
            [none] Indicateurs de citations : { $source }
           *[other] Indicateurs de citations : { $source }, { $date }
        }
    }
# A researcher's Data Sources page (srcpage140, MJT 2026-12-22), opened by the header's info button. Its title.
weavero-people-ds-for = Sources pour { $name }
weavero-source-off =
    { $how ->
        [list] { $source } (désactivé)
       *[alone] { $source }, désactivé
    }
weavero-people-openalex-off = OpenAlex est désactivé dans les paramètres : personne ne peut être recherché par son seul nom.
weavero-people-ds-gap-off = Seules des sources désactivées dans les paramètres pourraient en donner.
# The page's three headings ($part).
weavero-people-ds-part =
    { $part ->
        [here] Ce que chaque source a donné
        [gaps] Ce qui pourrait compléter
       *[all] À propos des sources
    }
weavero-people-ds-same = Identique pour tous les chercheurs
weavero-people-ds-their = Sa page { $source }
weavero-people-ds-about-open = À propos de { $source }, plus bas
weavero-people-ds-view =
    { $show ->
        [fold] Seulement les sources de cette personne
        [both] Les deux parties
       *[max] Seulement « À propos des sources »
    }
weavero-people-ds-split-label = Redimensionner « À propos des sources »
# What a source gave, listed after its name: $count values of a kind ($kind): ids identifiers; names forms of the
# name; jobs positions, institutions and countries; phd the PhD's institution, country, year and title; birth the year
# of birth; web web pages; topics research topics; links advisors, students and other linked people; works publications; abstracts their
# abstracts; figures citation figures (h-index...).
weavero-people-ds-kind =
    { $kind ->
        [ids] { $count ->
            [one] { $count } identifiant
           *[other] { $count } identifiants
        }
        [names] { $count ->
            [one] { $count } forme du nom
           *[other] { $count } formes du nom
        }
        [jobs] { $count ->
            [one] { $count } poste ou établissement
           *[other] { $count } postes et établissements
        }
        [phd] { $count ->
            [one] { $count } détail de la thèse
           *[other] { $count } détails de la thèse
        }
        [birth] { $count ->
            [0] { $count } année de naissance
            [one] année de naissance
           *[other] { $count } années de naissance
        }
        [web] { $count ->
            [one] { $count } page web
           *[other] { $count } pages web
        }
        [topics] { $count ->
            [one] { $count } thème de recherche
           *[other] { $count } thèmes de recherche
        }
        [grants] { $count ->
            [one] { $count } financement
           *[other] { $count } financements
        }
        [links] { $count ->
            [one] { $count } directeur ou étudiant
           *[other] { $count } directeurs et étudiants
        }
        [typed] { $count ->
            [one] { $count } détail que vous avez saisi
           *[other] { $count } détails que vous avez saisis
        }
        [works] { $count ->
            [one] { $count } publication
           *[other] { $count } publications
        }
        [preprints] { $count ->
            [0] { $count } prépublications d’un article listé
            [one] { $count } prépublication d’un article listé
           *[other] { $count } prépublications d’un article listé
        }
        [abstracts] { $count ->
            [one] { $count } résumé
           *[other] { $count } résumés
        }
        [figures] { $count ->
            [one] { $count } indicateur de citations
           *[other] { $count } indicateurs de citations
        }
       *[other] { $count ->
            [one] { $count } autre valeur
           *[other] { $count } autres valeurs
        }
    }
# When a source last gave something ($date, YYYY-MM-DD); $how export: the date of the file Weavero reads; own: the user's
# own values.
weavero-people-ds-read =
    { $how ->
        [own] Gardé le { $date }
        [export] Export du { $date }
       *[read] Lu le { $date }
    }
# No source at all yet; then the outside sources that gave nothing ($sources: their names, a list).
weavero-people-ds-nothing = Aucune source n’a encore rien donné.
weavero-people-ds-empty = Interrogés le { $date }, rien trouvé : { $sources }
weavero-people-ds-silent = Pas encore interrogés : { $sources }
# The totals, each after its number: $kind values (all), confirmed, suggested, chosen (kept or typed by the user),
# items (from the user's items alone), aside (another value was kept), rejected; works, then those with a DOI, with an
# abstract, in the user's libraries.
weavero-people-ds-total =
    { $kind ->
        [confirmed] { $count ->
            [one] confirmée
           *[other] confirmées
        }
        [suggested] { $count ->
            [one] suggérée
           *[other] suggérées
        }
        [chosen] { $count ->
            [one] choisie par vous
           *[other] choisies par vous
        }
        [items] { $count ->
            [one] de vos documents seulement
           *[other] de vos documents seulement
        }
        [aside] { $count ->
            [one] écartée pour une autre valeur
           *[other] écartées pour une autre valeur
        }
        [rejected] { $count ->
            [one] rejetée
           *[other] rejetées
        }
        [works] { $count ->
            [one] publication
           *[other] publications
        }
        [doi] { $count ->
            [one] avec un DOI
           *[other] avec un DOI
        }
        [abs] { $count ->
            [one] avec un résumé
           *[other] avec un résumé
        }
        [inLib] { $count ->
            [one] dans vos bibliothèques
           *[other] dans vos bibliothèques
        }
       *[values] { $count ->
            [one] valeur en tout
           *[other] valeurs en tout
        }
    }
weavero-people-ds-once = Une valeur donnée par plusieurs sources compte une seule fois ici.
weavero-people-ds-complete = Rien ne manque.
# What is missing ($gap), one line each. $count: publications; $date: the last lookup.
weavero-people-ds-gap =
    { $gap ->
        [never] Jamais recherché en ligne
        [old] Dernière recherche le { $date }, il y a plus de six mois
        [openalex] Pas de profil OpenAlex, donc pas de liste de publications
        [orcid] Pas d’identifiant ORCID
        [idref] Pas d’identifiant IdRef
        [wikidata] Pas d’élément Wikidata
        [job] Ni poste ni établissement
        [phd] Pas de thèse
        [birth] Pas d’année de naissance
        [advisor] Pas de directeur de thèse
        [works] Aucune publication lue dans OpenAlex
        [scholar] Pas de profil Google Scholar
        [scholarCheck] Profil Google Scholar non confirmé
        [scholarFigures] Indicateurs de Google Scholar non lus
        [s2Figures] Indicateurs de Semantic Scholar non lus
        [worksLack] Publications non lues pour tous les profils OpenAlex
        [worksOpen] OpenAlex a peut-être des publications plus anciennes qui ne sont pas listées
        [abstracts] { $count ->
            [one] { $count } publication sans résumé
           *[other] { $count } publications sans résumé
        }
       *[worksMore] { $count ->
            [one] { $count } publication plus ancienne d’OpenAlex n’est pas listée
           *[other] { $count } publications plus anciennes d’OpenAlex ne sont pas listées
        }
    }
# Under a missing piece: the sources that could give it ($sources). $act add: the last lookup, a recent one, gave nothing.
weavero-people-ds-gap-from =
    { $act ->
        [add] Rien de { $sources } à la dernière recherche
       *[other] Pourrait venir de : { $sources }
    }
weavero-people-ds-gap-aft = { $source } : { $value }
# Under a missing piece nothing in Weavero can fill.
weavero-people-ds-gap-none =
    { $gap ->
        [abstracts] { $some ->
            [none] OpenAlex n’en donne pas, et il n’y a pas de DOI pour demander à Semantic Scholar.
            [all] Aucune source n’en a : ni OpenAlex, ni { $sources }.
           *[some] Aucune source n’en a pour { $count } d’entre elles : ni OpenAlex, ni { $sources }. Les autres ne peuvent pas être demandées.
        }
       *[worksMore] Weavero en lit { NUMBER(5000) } au plus.
    }
# The one button beside a missing piece ($act); first: a lookup when there was none before.
weavero-people-ds-act =
    { $act ->
        [first] Rechercher en ligne
        [add] Ajouter…
        [scholar] Ajouter le profil Google Scholar…
        [scholarRead] Lire Google Scholar
        [s2] Interroger Semantic Scholar
        [s2abs] Interroger Semantic Scholar
        [rest] Lire la suite
       *[lookup] Rechercher à nouveau en ligne
    }
weavero-people-ds-complete-all = Rechercher ce qui manque
weavero-people-ds-complete-tip = Interroger, en un clic, chaque source qui peut combler les manques ci-dessous
weavero-people-ds-asking =
    { $wait ->
        [yes] { $source } est occupé : nouvel essai dans { $seconds } s…
        [refused] { $source } a refusé : encore un essai dans { $seconds } s…
       *[no] { $source ->
            [none] Recherche…
           *[other] Interrogation de { $source }…
        }
    }
weavero-people-ds-asking-talks = Interrogation de { $source } : exposé { $count } sur { $of }…
weavero-people-ds-gave-head = Ce que chaque source a donné le { $date } :
weavero-people-ds-gave =
    { $what ->
        [values] { $count ->
            [one] { $count } nouvelle valeur
           *[other] { $count } nouvelles valeurs
        }
        [works] { $count ->
            [one] { $count } nouvelle publication
           *[other] { $count } nouvelles publications
        }
        [same] rien de nouveau
        [noid] pas interrogé : aucun identifiant pour le faire
        [picks] { $count ->
            [one] { $count } profil de ce nom, plus haut : est-ce le sien ?
           *[other] { $count } profils de ce nom, à choisir plus haut
        }
        [busy] occupé, réessayez dans une minute
        [busyAt] occupé, réessayez après { $time }
        [limit] limite quotidienne atteinte, réessayez après { $time }
        [busyNoKey] pas de réponse : il refuse la plupart des requêtes faites sans clé.
        [badkey] clé refusée : vérifiez que vous l’avez copiée en entier
        [failed] n’a pas pu être joint
        [figures] indicateurs de citations lus
        [norecord] aucune fiche qui soit clairement la sienne
        [abstracts] { $count ->
            [one] { $count } résumé, sur { $of } demandés
           *[other] { $count } résumés, sur { $of } demandés
        }
        [noabstracts] aucun résumé, sur { $of } demandés
        [checked] { $count } des { $of } publications du profil sont les siennes
        [profile] un profil à confirmer, plus bas
        [refused] page refusée : ouvrez le profil dans votre navigateur
        [reststopped] arrêté avant la fin ; ce qui a été lu est conservé
        [stopped] { $count ->
            [one] arrêté : { $count } page non lue
           *[other] arrêté : { $count } pages non lues
        }
        [talksrefused] { $count ->
            [one] le site a refusé : { $count } page non lue, réessayez plus tard
           *[other] le site a refusé : { $count } pages non lues, réessayez plus tard
        }
       *[none] rien trouvé
    }
weavero-people-ds-cand = Donné par { $sources }.
weavero-people-ds-gap-abs =
    { $count ->
        [one] Semantic Scholar l’a peut-être : { $count } a un DOI pour le demander.
       *[other] Semantic Scholar en a peut-être : { $count } ont un DOI pour les demander.
    }
weavero-people-ds-gap-talks =
    { $count ->
        [one] { $count } est un exposé qui a sa page sur les sites des congrès de l’APS, où il est peut-être : Rechercher ce qui manque la lit.
       *[other] { $count } sont des exposés qui ont leur page sur les sites des congrès de l’APS, où il est peut-être : Rechercher ce qui manque les lit une par une.
    }
weavero-people-ds-gap-epmc =
    { $count ->
        [1] Europe PMC en liste { $count } et peut l’avoir : Rechercher ce qui manque le demande.
       *[other] Europe PMC en liste { $count } et peut en avoir : Rechercher ce qui manque les demande.
    }
weavero-people-ds-busy = Recherche…
weavero-people-ds-private = Ouvrir cette page n’envoie rien en ligne. Ce qui est envoyé à chaque source, et quand, est dit ici.
# The Sources: one card per source ($source). What it is; "other": a source with no words of its own yet.
weavero-people-ds-about =
    { $source ->
        [openalex] Un index ouvert des chercheurs, des publications et des établissements.
        [orcid] Le registre où les chercheurs tiennent leur propre fiche.
        [thesesfr] Le catalogue français des thèses de doctorat.
        [idref] Les identifiants des personnes dans les catalogues des bibliothèques françaises.
        [hal] L’archive ouverte française d’articles scientifiques.
        [epmc] Un index ouvert des articles en sciences de la vie, dont ceux de PubMed, avec leurs prépublications.
        [zbmath] Un index ouvert des publications en mathématiques et dans leurs applications, mécanique comprise.
        [inspire] La base de données des articles et des personnes de la physique des hautes énergies.
        [anr] Les données ouvertes de l’Agence nationale de la recherche sur les projets qu’elle finance.
        [wikidata] Une base de connaissances ouverte, que chacun peut modifier.
        [academictree] L’Academic Family Tree : qui a formé qui.
        [s2] Un moteur de recherche d’articles scientifiques.
        [aps] Les pages des exposés donnés aux congrès de l’American Physical Society, sur deux sites : meetings.aps.org et meetings-archive.aps.org.
        [scholar] Le moteur de recherche d’articles scientifiques de Google.
        [crossref] Le registre des DOI des publications. Sert aux références, jamais à un chercheur.
        [radar] Les auteurs que vous suivez, dans un fichier sur cet ordinateur.
        [items] Les documents de vos bibliothèques.
        [me] Ce que vous avez saisi ou gardé.
        [ads] L’index de la NASA des articles d’astronomie et de physique. Utilisé pour les articles citants et les références, jamais pour un chercheur.
       *[other] Une source de données sur les chercheurs.
    }
# The labels of a card's lines.
weavero-people-ds-field =
    { $field ->
        [takes] Donne
        [when] Interrogée
        [sent] Envoyé
        [trust] Fiabilité
        [limits] Limites
        [also] Sert aussi à
       *[licence] Licence
    }
# What Weavero takes from the source.
weavero-people-ds-takes =
    { $source ->
        [openalex] Identifiants, formes du nom ; ses publications avec résumés et nombres de citations ; indice h, indice i10 et citations ; les financements qu’il lui attribue et ceux cités dans ses articles.
        [orcid] Postes, établissements et pays actuels, la thèse (établissement, pays, année), pages web, formes du nom, les financements indiqués.
        [thesesfr] De sa propre thèse : établissement, année, titre et directeurs. Et les étudiants dont il ou elle a dirigé la thèse.
        [idref] Année de naissance, le poste le plus récent daté par ses catalogueurs, son identifiant IdRef, et l’identifiant ORCID, l’élément Wikidata et les profils (Scopus, HAL, zbMATH Open) qui y sont liés.
        [hal] Son identifiant HAL (IdHAL), et l’identifiant IdRef qui y est joint.
        [epmc] Les publications qui portent son identifiant ORCID : celles qu’OpenAlex n’a pas, les numéros PubMed, les prépublications d’un article listé et les résumés qu’aucune autre source n’a.
        [zbmath] Son identifiant zbMATH, les domaines principaux de ses travaux, son nom dans ses propres caractères, sa page web, et ses identifiants ORCID, IdRef, Wikidata, Google Scholar et DBLP.
        [inspire] Son identifiant INSPIRE, ses postes avec leurs années, son doctorat et son directeur ou sa directrice de thèse, son nom dans ses propres caractères, sa page web, et ses identifiants ORCID, Wikidata et Google Scholar.
        [anr] Ses financements : les projets dont il ou elle dirige l’un des partenaires, avec le titre, le numéro et l’année de début.
        [wikidata] Année de naissance, directeurs de thèse et doctorants, formes du nom, ses identifiants ORCID, IdRef et OpenAlex, et ses profils sur d’autres sites (Google Scholar, Scopus, HAL…).
        [academictree] Encadrants et étudiants, le type de lien et l’année de sa fin, pour l’arbre généalogique.
        [s2] Indice h, citations et nombre d’articles ; les résumés qu’OpenAlex n’a pas.
        [aps] Le résumé d’un exposé qu’aucune autre source n’a.
        [scholar] Indice h, indice i10 et citations ; le poste, l’établissement, la page web et les thèmes de recherche que donne son profil. Jamais le domaine de l’adresse e-mail.
        [crossref] Les références d’un article sans PDF lisible, et le DOI d’une référence ou d’un de vos articles qui n’en a pas.
        [radar] Noms et identifiants OpenAlex.
        [items] Comment vos documents écrivent le nom, et les publications qu’OpenAlex n’a pas.
       *[me] Toute valeur : elle passe avant toutes les sources.
    }
# When Weavero asks it. The button names are Weavero's own.
weavero-people-ds-when =
    { $source ->
        [s2] Quand vous cliquez sur Rechercher en ligne pour ce chercheur, après les autres sources ; ici, aussi sur Interroger Semantic Scholar ou Rechercher ce qui manque. Jamais pour plusieurs chercheurs à la fois.
        [aps] Seulement quand vous cliquez sur Rechercher ce qui manque.
        [scholar] Quand vous donnez son profil, ou quand une recherche lancée d’un clic le trouve par ORCID ou Wikidata : une fois, pour vérifier que c’est le sien. Ensuite, quand vous cliquez sur Rechercher en ligne pour ce chercheur ; ici, aussi sur Lire Google Scholar ou Rechercher ce qui manque. Jamais pour plusieurs chercheurs à la fois.
        [crossref] Dans les références, quand vous cliquez sur Ouvrir dans le navigateur ou Ajouter pour une référence sans DOI ni lien, ou sur Obtenir les références auprès de Crossref. Dans la fenêtre Connexions, quand vous cliquez sur Obtenir leurs références ou Chercher leurs DOI.
        [zbmath] Quand vous ajoutez un chercheur, ou cliquez sur Rechercher à nouveau en ligne ou Rechercher ce qui manque. Pas quand vous construisez la liste à partir des auteurs que vous suivez.
        [inspire] Quand vous ajoutez un chercheur, ou cliquez sur Rechercher à nouveau en ligne ou Rechercher ce qui manque. Pas quand vous construisez la liste à partir des auteurs que vous suivez.
        [anr] Quand vous ajoutez un chercheur, ou cliquez sur Rechercher à nouveau en ligne ou Rechercher ce qui manque. Pas quand vous construisez la liste à partir des auteurs que vous suivez.
        [epmc] La liste : quand vous ajoutez un chercheur, ou cliquez sur Rechercher à nouveau en ligne ou Rechercher ce qui manque. Les résumés : seulement quand vous cliquez sur Rechercher ce qui manque. Pas quand vous construisez la liste à partir des auteurs que vous suivez.
        [academictree] Jamais en ligne : Weavero lit un fichier sur cet ordinateur.
        [radar] Quand vous construisez la liste à partir des auteurs que vous suivez.
        [items] À chaque recherche, et quand une liste de publications s’affiche. Jamais en ligne.
        [me] Jamais.
        [ads] Seulement avec votre propre clé. Une fois pour chaque article dont les articles citants sont affichés, après OpenAlex ; dans la fenêtre Connexions, pour les références qu’OpenAlex n’a pas. Ses réponses sont gardées 30 jours sur cet ordinateur.
       *[other] Quand vous ajoutez un chercheur, cliquez sur Rechercher à nouveau en ligne ou Rechercher ce qui manque, ou construisez la liste à partir des auteurs que vous suivez.
    }
# What is sent to it.
weavero-people-ds-sent =
    { $source ->
        [openalex] Son identifiant OpenAlex ou ORCID ; à défaut, le DOI de l’article depuis lequel il ou elle a été ajouté, sinon son nom. Votre propre clé OpenAlex aussi, si vous en avez donné une.
        [orcid] Son identifiant ORCID.
        [thesesfr] Son identifiant IdRef ; à défaut, son nom.
        [idref] Son identifiant IdRef, ou son identifiant ORCID.
        [hal] Son identifiant ORCID.
        [epmc] Son identifiant ORCID ; pour les résumés, les numéros de ces publications, 25 à la fois.
        [zbmath] Son identifiant ORCID, ou son identifiant zbMATH une fois que vous l’avez gardé.
        [inspire] Son identifiant ORCID, ou son identifiant INSPIRE une fois que vous l’avez gardé. La requête nomme ce qu’elle veut : aucune adresse e-mail n’est demandée.
        [anr] Son identifiant ORCID et son nom, puis les numéros des projets trouvés, à data.gouv.fr, le site de données ouvertes de l’État français où l’ANR les publie.
        [wikidata] Son élément Wikidata ou son identifiant ORCID. Si Wikidata ne répond pas, la même question va à son miroir, qlever.dev. La requête nomme Weavero et sa version, comme Wikidata le demande à tout programme.
        [s2] Les DOI de 100 de ses publications au plus et de celles sans résumé, puis l’identifiant d’auteur trouvé. Votre propre clé Semantic Scholar aussi, si vous en avez donné une.
        [aps] L’adresse de chaque exposé, telle qu’OpenAlex la donne, une à la fois.
        [scholar] L’adresse de ce profil. Seule sa première page est lue.
        [crossref] Le texte de la référence, 500 caractères au plus. Pour les références d’un article : son DOI, puis 200 DOI de ces références au plus ; pour de nombreux articles à la fois, leurs DOI, puis ceux de leurs références, 100 au plus par requête. Pour trouver le DOI d’un de vos articles : son titre, son premier auteur et son année. Votre adresse e-mail aussi, si vous en avez donné une pour Crossref dans les paramètres.
        [ads] Le DOI de l’article, ou des articles qui l’entourent sur la carte, et votre propre clé SciX (NASA ADS).
       *[other] Rien.
    }
# How sure its values are: Weavero's Confirmed and Suggested.
weavero-people-ds-trust =
    { $how ->
        [confirmed] Confirmé : la fiche est la sienne par son identifiant, et ses valeurs sont prises telles quelles.
        [idref] Confirmé, la fiche étant la sienne par son identifiant : les identifiants. Suggéré, jusqu’à ce que vous les gardiez ou les rejetiez : l’année de naissance et le poste.
        [chosen] À vous : aucune recherche ne la change.
        [figures] Affiché à côté des indicateurs d’OpenAlex, jamais mélangé avec eux. Un résumé est affiché avec le nom de sa source, et n’est jamais ajouté à vos documents.
        [talk] La page est celle de l’exposé même. Le résumé est affiché avec sa source, et n’est jamais ajouté à vos documents.
        [works] À côté des publications d’OpenAlex, dont le titre, l’année et la revue restent. Une publication qu’OpenAlex n’a pas est marquée « Absent d’OpenAlex ». Un résumé est affiché avec le nom de sa source, et n’est jamais ajouté à vos documents.
        [tree] Affiché dans l’arbre généalogique, pas ajouté aux valeurs. Une personne est reconnue par son identifiant ORCID, par des articles en commun avec vos documents, ou par un nom complet qu’une seule personne y porte.
        [match] Utilisé seulement quand le score, le premier auteur et l’année concordent.
       *[suggested] Suggéré : affiché jusqu’à ce que vous le gardiez ou le rejetiez.
    }
# Its limits.
weavero-people-ds-limits =
    { $source ->
        [openalex] Une personne peut avoir plusieurs profils, et un profil peut contenir les articles d’une autre. Weavero lit les informations et les financements de 3 profils au plus, et jusqu’à 5 000 publications de tous, ou les 600 plus récentes des 3 premiers quand un clic recherche beaucoup de chercheurs. OpenAlex a une limite quotidienne.
        [orcid] Seulement ce que le chercheur a rendu public. Il n’y a pas de champ pour le directeur de thèse.
        [thesesfr] Seulement les thèses soutenues en France. Pas interrogé sans identifiant IdRef ou ORCID.
        [idref] Une requête toutes les 5 secondes au plus, comme il le demande. La construction de la liste ne demande que l’identifiant.
        [hal] Pas interrogé sans identifiant ORCID. Seules comptent les fiches d’auteur qui portent ce même identifiant.
        [epmc] Pas interrogé sans identifiant ORCID. Seules comptent les publications qui portent cet identifiant même, 1 000 d’abord et 5 000 au plus (Lire la suite). Une prépublication est jointe à un article listé seulement si le titre est le même, qu’un auteur est commun et que les années s’accordent. Un clic demande 200 résumés au plus.
        [zbmath] Pas interrogé sans identifiant ORCID ni identifiant zbMATH gardé par vous. Seule compte la fiche d’auteur qui porte ce même identifiant. Un domaine principal réunit au moins un dixième de ses travaux qui y sont recensés.
        [inspire] Pas interrogé sans identifiant ORCID ni identifiant INSPIRE gardé par vous. Seule compte la fiche d’auteur qui porte ce même identifiant. Ses noms abrégés d’établissements ne servent que si aucune autre source n’en nomme, et ses postes que pour un chercheur qui n’en indique aucun sur ORCID.
        [anr] On n’y trouve que le ou la responsable scientifique de chaque partenaire, pas les équipes. Un financement qui porte son identifiant ORCID est suggéré. Un financement trouvé par son seul nom est montré à part, et seulement si autre chose le désigne : le laboratoire d’un autre de ses financements, un de ses établissements, un de ses articles qui le cite, ou un coauteur responsable d’un autre partenaire. Les financements de France 2030 ne sont pas lus : ce fichier n’a pas d’identifiants ORCID. L’ANR met ses données à jour chaque mois ; les projets de 2005 à 2009 ne changent plus.
        [wikidata] Pas interrogé sans élément Wikidata ni identifiant ORCID. Seule l’année est prise d’une date de naissance.
        [academictree] Seulement les personnes du fichier, au jour où il a été fait.
        [s2] L’auteur est choisi par les publications en commun, pas cherché par son nom. Beaucoup d’éditeurs ne lui donnent pas de résumé. Sans clé à vous, il refuse la plupart des requêtes : Rechercher ce qui manque l’interroge alors en dernier, sans insister.
        [aps] Seulement les exposés dont le propre lien dans OpenAlex mène à l’un de ces deux sites. Un résumé n’est gardé que si le titre de la page est celui de l’exposé. Weavero attend entre deux pages, et s’arrête quand le site refuse.
        [scholar] Il peut refuser, et demander de prouver que vous n’êtes pas un robot. Weavero n’y cherche jamais un chercheur.
        [crossref] Une réponse qui n’est pas sûre n’est pas utilisée.
       *[other] Inconnues.
    }
# Where else Weavero uses it.
weavero-people-ds-also =
    { $source ->
        [scholar] Références : quand Crossref n’a pas de réponse sûre, Ouvrir dans le navigateur ouvre une recherche Google Scholar dans votre navigateur. Weavero ne la lit pas.
       *[openalex] Articles citants et Connexions : le DOI du document, pour lister les articles qui le citent et que vous n’avez pas. Références : les DOI des prépublications qui s’y trouvent, pour trouver leur version publiée. Fenêtre Connexions : les DOI de vos articles dont Weavero n’a pas lu les références, les numéros qu’OpenAlex donne aux articles semblables et, si vous choisissez de voir les nombres de citations, les DOI des articles de la carte. Tout cela sans clic seulement tant que « Demander automatiquement les articles citants à OpenAlex » est coché. Suggestions, et listes d’une collection ou de plusieurs documents : les DOI de ces articles, seulement quand vous cliquez. Références : quand vous cliquez sur Ajouter et que Crossref n’a pas de correspondance, le titre de la référence est envoyé, pour chercher une version arXiv.
    }
# The licence of its data, or what its terms ask for.
weavero-people-ds-licence =
    { $source ->
        [orcid] ORCID demande à être nommé comme source, avec un lien.
        [s2] Ses conditions demandent de nommer Semantic Scholar.
        [epmc] Les résumés et les textes restent sous le droit d’auteur de leurs éditeurs ou auteurs.
        [inspire] CC0 (domaine public) pour la plupart de ses données. Ses conditions interdisent de télécharger les adresses e-mail ; Weavero n’en demande aucune.
        [openalex] CC0 (domaine public).
       *[wikidata] CC0 (domaine public).
    }
# The link to the source's own terms, after its licence ("FIZ Karlsruhe, CC BY-SA 4.0").
weavero-people-ds-terms = Conditions d’utilisation
# The Academic Family Tree's licence line when its file is not on this computer.
weavero-people-ds-noaft = Son fichier n’est pas sur cet ordinateur.
weavero-people-lt-mentors = Encadrants
weavero-people-lt-trainees = Élèves
weavero-people-lt-window-title = Arbre généalogique académique — { $name }
# The pane at the tree's left (people-lt-pane.ts, ltpane140; MJT 2026-12-22): its button's tooltip, its splitter's name for a
# screen reader, how many of the trainees listed are in Researchers. The page's Facts: the trainees not among the latest.
weavero-people-lt-pane-toggle =
    { $state ->
        [open] Masquer les encadrants et élèves
       *[closed] Afficher les encadrants et élèves
    }
weavero-people-lt-pane-split = Redimensionner la liste des encadrants et élèves
weavero-people-lt-in-list = { $count } dans Chercheurs
weavero-people-lt-earlier =
    { $count ->
        [one] +{ $count } plus ancien
       *[other] +{ $count } plus anciens
    }
weavero-people-pubs-window-open = Déplacer vers une nouvelle fenêtre
weavero-people-pubs-window-pane = Déplacer vers une nouvelle fenêtre, avec le volet du document
weavero-people-pubs-window-menu =
    .label = Déplacer vers une nouvelle fenêtre
weavero-people-pubs-window-title = { $name } — Publications
weavero-people-pubs-window-none = Ouvrez la page d’un chercheur dans l’onglet Chercheurs : ses publications s’affichent ici.
weavero-people-pubs-away = Les publications sont dans leur propre fenêtre.
weavero-people-pubs-show = Afficher la fenêtre
weavero-people-pubs-show-tip = Mettre la fenêtre des publications au premier plan
weavero-people-pubs-back = Ramener ici
weavero-people-pubs-back-tip = Fermer la fenêtre et afficher de nouveau les publications ici
weavero-people-lt-chip-tree-tip = Montrer cette personne dans l’arbre généalogique
# The tabs of the page’s bottom pane (people-ptabs.ts, treetab140; MJT 2026-12-22): the switch’s name for a screen
# reader; the family tree’s own line, tooltips of Show Window and Bring Back; the tooltip of a "+N" that only counts.
weavero-people-ptabs-label =
    { $map ->
        [yes] Publications, arbre généalogique, connexions et financements
       *[no] Publications, arbre généalogique et financements
    }
weavero-people-utabs-label = Vue d’ensemble et notes
weavero-people-lt-away = L’arbre généalogique est dans sa propre fenêtre.
weavero-people-lt-show-tip = Mettre la fenêtre de l’arbre généalogique au premier plan
weavero-people-lt-back-tip = Fermer la fenêtre et afficher de nouveau l’arbre généalogique ici
# The Connections tab of a researcher's page (people-map.ts).
weavero-people-map-window-title = { $name } — Connexions
weavero-people-map-away = Les connexions sont dans leur propre fenêtre.
weavero-people-map-show-tip = Mettre la fenêtre des connexions au premier plan
weavero-people-map-back-tip = Fermer la fenêtre et afficher de nouveau les connexions ici
weavero-people-map-part =
    { $part ->
        [family] Encadrants et élèves
        [co] Coauteurs
        [with] A signé avec
        [color] Couleur
        [found] Trouvés
       *[left] Absents de la carte
    }
weavero-people-map-papers =
    { $count ->
        [1] 1 article ensemble
       *[other] { $count } articles ensemble
    }
weavero-people-map-nopaper = Aucun article ensemble sur cette carte
weavero-people-map-label =
    { $count ->
        [1] Les personnes autour de { $name } : 1 sur la carte
       *[other] Les personnes autour de { $name } : { $count } sur la carte
    }
weavero-people-map-none = Personne à afficher avec ces choix
weavero-people-map-group-tip =
    { $count ->
        [1] 1 personne
       *[other] { $count } personnes qui signent ensemble
    }
weavero-people-map-group-links =
    { $here ->
        [0] { $count ->
            [1] Son seul lien sur la carte n’est pas dans « { $group } »
           *[other] Aucun de ses { $count } liens sur la carte n’est dans « { $group } »
        }
        [1] 1 de ses { $count } liens sur la carte est dans « { $group } »
       *[other] { $here } de ses { $count } liens sur la carte sont dans « { $group } »
    }
weavero-people-map-rel =
    { $rel ->
        [mentor] Encadrant de { $name }
       *[student] Élève de { $name }
    }
weavero-people-map-folded =
    { $rel ->
        [same] Autres élèves de { $name } : { $count }
       *[student] Élèves de { $name } en plus : { $count }
    }
weavero-people-map-co =
    { $count ->
        [1] 1 coauteur
       *[other] { $count } coauteurs
    }
weavero-people-map-act =
    { $act ->
        [page] Ouvrir la page du chercheur
        [center] Mettre au centre
        [add] Ajouter aux chercheurs
        [seed] Ajouter aux points de départ
        [unseed] Retirer des points de départ
        [read] Rechercher en ligne
        [cancel] Annuler
       *[copy] Copier le nom
    }
weavero-people-map-show-papers =
    { $count ->
        [1] Afficher l’article signé ensemble
       *[other] Afficher les { $count } articles signés ensemble
    }
weavero-people-map-show =
    { $count ->
        [1] L’afficher
       *[other] Les afficher
    }
weavero-people-map-years =
    { $n ->
        [0] Toutes les années
       *[other] { $n } dernières années
    }
weavero-people-map-search =
    { $count ->
        [1] Rechercher parmi 1 personne…
       *[other] Rechercher parmi { $count } personnes…
    }
weavero-people-map-tile =
    { $kind ->
        [kept] Parmi mes chercheurs : { $count }
       *[ring] Pas parmi mes chercheurs : { $count }
    }
weavero-people-map-tile-hint =
    { $on ->
        [yes] Cliquez pour afficher de nouveau tout le monde
       *[no] Cliquez pour n’afficher que ceux-ci
    }
weavero-people-map-of =
    { $how ->
        [part] { $shown } sur { $total }
       *[all] { $total }
    }
weavero-people-map-more = Afficher { $count } de plus
weavero-people-map-cursor-tip =
    { $start ->
        [person] Affiche plus ou moins de coauteurs, les plus proches d’abord. La famille est toujours là. La recherche trouve les autres.
        [several] Affiche plus ou moins de personnes autour des chercheurs de départ, à tour de rôle pour chacun. Ceux-ci et leurs familles sont toujours là. La recherche trouve les autres.
       *[whole] Affiche plus ou moins de personnes. Vos chercheurs sont toujours là. La recherche trouve les autres.
    }
weavero-people-map-left =
    { $count ->
        [1] 1 personne absente : connue par des initiales qui conviennent à plusieurs.
       *[other] { $count } personnes absentes : connues par des initiales qui conviennent à plusieurs.
    }
weavero-people-map-left-show =
    { $open ->
        [yes] Masquer leurs noms
       *[no] Afficher leurs noms
    }
weavero-people-map-nofamily = Aucun encadrant ni élève connu pour { $name } : coauteurs seulement.
weavero-people-map-legend =
    { $what ->
        [pill] autres élèves, non dessinés
        [near] plus près = plus d’articles ensemble, surtout à peu d’auteurs
        [groups] les voisins signent ensemble ; mots = le sujet de leurs articles
        [point] Pointez une personne : ses encadrants, ses élèves et qui signe avec elle.
        [size] articles ensemble
        [kept] parmi mes chercheurs
        [team] plus près = ils signent ensemble
        [mesh] trait plus épais = plus d’articles ensemble
        [library] articles dans mes bibliothèques
        [onelib] articles dans « { $name } »
        [seed] point de départ de la carte
       *[ring] pas parmi mes chercheurs
    }
weavero-people-map-line =
    { $what ->
        [mentors]
            { $count ->
                [0] aucun encadrant connu
                [1] 1 encadrant
               *[other] { $count } encadrants
            }
        [students]
            { $count ->
                [0] aucun élève connu
                [1] 1 élève
               *[other] { $count } élèves
            }
        [with]
            { $count ->
                [0] personne ne signe avec elle
                [1] 1 signe avec elle
               *[other] { $count } signent avec elle
            }
        [kin] de l’encadrant à l’élève
       *[signed] ont signé ensemble
    }
weavero-people-map-line-of = { $name }, sur cette carte :
weavero-people-map-word =
    { $rel ->
        [mentor] encadrant
        [student] élève
        [mentorof] encadrant de { $name }
       *[studentof] élève de { $name }
    }
weavero-people-map-onmap = { $count } sur la carte
weavero-people-map-start =
    { $what ->
        [whole] Toute la bibliothèque
        [several] { $count } chercheurs
        [tip] Ce dont part la carte
       *[add] Ajouter un chercheur…
    }
weavero-people-map-full = Une carte part de { $count } chercheurs au plus : retirez-en un pour en ajouter un autre.
weavero-people-map-n =
    { $what ->
        [papers]
            { $count ->
                [1] 1 article
               *[other] { $count } articles
            }
        [library]
            { $count ->
                [1] 1 article dans vos bibliothèques
               *[other] { $count } articles dans vos bibliothèques
            }
        [onelib]
            { $count ->
                [1] 1 article dans « { $name } »
               *[other] { $count } articles dans « { $name } »
            }
       *[with]
            { $count ->
                [1] 1 article ensemble avec { $name }
               *[other] { $count } articles ensemble avec { $name }
            }
    }
weavero-people-map-heading =
    { $part ->
        [seeds] Points de départ
        [several] Signe avec plusieurs points de départ
        [with] Avec { $name }
        [family] Famille de { $name }
        [beside] Signe avec un membre d’une famille
        [alone] Sans lien avec une famille
       *[all] Sur la carte
    }
weavero-people-map-weaker =
    { $count ->
        [1] 1 lien plus faible n’est pas dessiné.
       *[other] { $count } liens plus faibles ne sont pas dessinés.
    }
weavero-people-map-unread = Les publications de { $name } n’ont jamais été lues : seuls les articles de vos bibliothèques sont ici.
weavero-people-map-label-all =
    { $count ->
        [1] Les personnes de { $name } : 1 sur la carte
       *[other] Les personnes de { $name } : { $count } sur la carte
    }
weavero-people-map-open =
    { $what ->
        [whole] Afficher les personnes de vos bibliothèques et leurs liens
        [person] Afficher les personnes autour de { $name }
       *[several] Afficher les personnes autour des { $count } chercheurs choisis
    }
weavero-people-note-window-title = Notes - { $name }
weavero-people-note-away = La note est dans sa propre fenêtre.
weavero-people-note-show-tip = Mettre la fenêtre de la note au premier plan
weavero-people-note-back-tip = Fermer la fenêtre et afficher de nouveau la note ici
weavero-people-lt-more-tree-tip = Afficher l’arbre généalogique
# Researchers: the strip above the items list (peoplenet, 2026-11-25).
weavero-people-strip-label = Chercheurs que nomme votre recherche
weavero-people-strip-counts =
    { $here ->
        [one] { $here } document ici
        [many] { $here } documents ici
       *[other] { $here } documents ici
    } · { $shown } dans ces résultats
weavero-people-strip-only = Seulement les siens
weavero-people-strip-only-tip = Afficher seulement les documents de l’auteur { $form } (filtre Auteurs de Weavero)
weavero-people-strip-close = Masquer pour cette recherche
weavero-people-strip-open-tip = Ouvrir dans Chercheurs
## Citations de mes travaux (citing.ts).
weavero-citing-sec = Articles citants
weavero-citing-count = { $count } · { $new } { $new ->
        [one] nouveau
       *[other] nouveaux
    }
weavero-citing-asof = d’après les PDF de vos bibliothèques
weavero-citing-new-tip = { $count ->
        [one] { $count } nouvel article citant
       *[other] { $count } nouveaux articles citants
    }
weavero-citing-counted = { $counted } comptés comme vos articles, sur { $total }
weavero-citing-refresh-hint = Actualisez pour appliquer les types par défaut
weavero-citing-out = non compté
weavero-citing-out-tip = Vous avez indiqué que cet article n’est pas le vôtre. Pour le compter de nouveau, faites un clic droit dessus et choisissez « Compter comme mon article »
weavero-citing-menu-count =
    .label = Compter comme mon article
weavero-citing-menu-uncount =
    .label = Pas mon article
weavero-citing-menu-count-many =
    .label = { $count ->
        [1] Compter comme mon article ({ $count })
       *[other] Compter comme mes articles ({ $count })
    }
weavero-citing-menu-uncount-many =
    .label = { $count ->
        [1] Pas mon article ({ $count })
       *[other] Pas mes articles ({ $count })
    }
weavero-citing-empty = { $state ->
        [off] Activez « Articles citants » dans les paramètres pour voir les articles qui citent vos articles.
        [reading] « Articles citants » lit les PDF de vos bibliothèques pour la première fois…
        [nocounted] Aucun de vos articles n’est encore dans vos bibliothèques.
        [nomatch] Aucun article citant ne correspond.
       *[none] Aucun article de vos bibliothèques ne cite encore vos articles.
    }
weavero-citing-sort = { $sort ->
        [old] Plus anciens d’abord
        [seen] Vus récemment
        [title] Titre
       *[new] Plus récents d’abord
    }
weavero-citing-sort-tip = Trier les articles citants
weavero-citing-funnel-tip = Filtrer les articles citants
weavero-citing-filter = { $filter ->
        [new] Nouveaux
        [self] Autocitations
        [type] Type de document
       *[since] Publiés depuis
    }
weavero-citing-since = { $days ->
        [30] 30 jours
        [90] 90 jours
       *[365] un an
    }
weavero-citing-seen = { $seen ->
        [true] Marquer comme non vu
       *[false] Marquer comme vu
    }
weavero-citing-mark-all =
    .label = Tout marquer comme vu
weavero-citing-held = { $why ->
        [newer] Ce que vous avez marqué ici comme vu a été enregistré par une version plus récente de Weavero : rien ne peut être marqué ; mettez Weavero à jour.
       *[unreadable] Ce que vous avez marqué ici comme vu n’a pas pu être lu sur le disque : rien ne peut être marqué pour l’instant.
    }
weavero-citing-self = autocitation
weavero-citing-cites = cite : { $titles }
weavero-citing-you = Vous · { $name }
weavero-citing-undated = Sans date

## Row 1's Bookmarks Toolbar, layout D (left-pins.ts)
weavero-bm-toolbar-folder = Barre des marque-pages
weavero-bm-pin-to-toolbar =
    .label = Épingler à la barre
weavero-bm-remove-from-toolbar =
    .label = Retirer de la barre
weavero-lt-menu-restore-default-bookmarks =
    .label = Restaurer les marque-pages par défaut
weavero-lt-menu-bookmarks-toolbar =
    .label = Barre des marque-pages
weavero-lt-menu-researchers-button =
    .label = Bouton Chercheurs
weavero-pref-bm-toolbar-shown =
    .label = Barre des marque-pages en haut du panneau des collections
weavero-pref-bm-toolbar-shown-desc = Dans « Bouton et section » : marque-pages épinglés, accès aux bibliothèques.

## Typed relations (relations.ts): the Related section's group headings, the row menu, Add Relation
weavero-tr-part-of = Fait partie de
weavero-tr-contains = Contient
weavero-tr-related = Connexes
weavero-tr-pages = p. { $pages }
weavero-tr-inferred = déduit
weavero-tr-inferred-tip = { $by ->
        [isbn] Déduit de l’ISBN commun ; clic droit pour confirmer ou rejeter.
       *[title] Déduit du titre du livre ; clic droit pour confirmer ou rejeter.
    }
weavero-tr-menu-confirm =
    .label = Confirmer le type
weavero-tr-menu-reject =
    .label = Rejeter le type
weavero-tr-menu-set-type =
    .label = Définir le type
weavero-tr-menu-remove-type =
    .label = Retirer le type
weavero-tr-menu-type-part-of =
    .label = Fait partie de
weavero-tr-menu-type-contains =
    .label = Contient
weavero-tr-menu-type-related =
    .label = Connexe
weavero-tr-menu-add-relation =
    .label = Ajouter une relation
weavero-tr-menu-add-part-of =
    .label = Fait partie de…
weavero-tr-menu-add-contains =
    .label = Contient…
weavero-tr-read-only-tip = Les types ne peuvent pas être modifiés dans cette bibliothèque.
weavero-tr-store-read-only-tip = Les relations typées n’ont pas pu être lues sur le disque ; rien n’est modifié pendant cette session.
weavero-tr-cycle = « { $part } » ne peut pas faire partie de « { $whole } », qui en fait déjà partie.

# ---- Updates: the beta channel (modules/updates.ts, MJT 2026-12-09) ----------
weavero-pref-updates-title = Mises à jour
weavero-pref-updates-desc = Les mises à jour passent par Zotero ; ici, aussi les bêtas. <a data-l10n-name="guide-link">En savoir plus</a>
weavero-pref-updates-beta =
    .label = Recevoir les versions bêta
weavero-pref-updates-beta-desc = Les nouveautés en premier ; une bêta peut changer ou casser.
weavero-pref-updates-check = Vérifier maintenant
weavero-pref-updates-feedback-title = Retours sur une bêta
weavero-pref-updates-report = Signaler un problème de bêta sur GitHub
weavero-pref-updates-report-desc = Ouvre un ticket GitHub qui nomme votre bêta ; compte GitHub requis.
weavero-pref-updates-never = Vous avez Weavero { $version }. Weavero n’a pas encore cherché de mise à jour.
weavero-pref-updates-uptodate = Weavero { $version } est à jour. Dernière vérification : { $date }.
weavero-pref-updates-checking = Recherche de mises à jour…
weavero-pref-updates-latest-beta = Vous avez la dernière bêta, { $version }. Weavero vérifie de nouveau toutes les heures.
weavero-pref-updates-beta-available = La bêta { $version } est disponible. Zotero est réglé pour ne pas mettre à jour Weavero tout seul : elle vous attend.
weavero-pref-updates-release-available = Weavero { $version } est disponible. Zotero est réglé pour ne pas mettre à jour Weavero tout seul : elle vous attend.
weavero-pref-updates-installing = Installation de Weavero { $version }…
weavero-pref-updates-install-failed = Weavero { $version } n’a pas pu être installé. Vérifiez votre connexion à Internet et réessayez.
weavero-pref-updates-off-on-beta = Les bêtas sont désactivées. Vous gardez { $version } jusqu’à la sortie d’une version plus récente, puis ne recevez que les versions stables ; Weavero ne revient jamais à une version plus ancienne.
weavero-pref-updates-failed = Impossible de vérifier les mises à jour (pas de connexion à GitHub). Weavero réessaie dans une heure.
weavero-pref-updates-test-build = Ceci est une version de test, { $version } : Weavero ne la remplace jamais tout seul, et les bêtas sont désactivées tant qu’elle est installée.
weavero-pref-updates-test-release = Weavero { $version } est sorti.
weavero-updates-ask-title = Recevoir les versions bêta de Weavero ?
weavero-updates-ask-body = Weavero installera chaque nouvelle bêta dans l’heure, de la même façon que Zotero met Weavero à jour pour vous.

    Une bêta n’est pas finie : une fonctionnalité peut encore changer avant la version stable, et quelque chose peut casser. { $backups ->
        [on] Weavero sauvegarde ses données chaque jour et avant chaque mise à jour : vous pouvez revenir en arrière.
       *[off] Activez d’abord « Sauvegarder automatiquement » dans Paramètres → Weavero → Sauvegardes, pour pouvoir revenir en arrière si quelque chose casse.
    }

    Vos retours sont très utiles : ils décident de ce qui entre dans la version stable. Dites-nous ce qui marche et ce qui casse dans un ticket GitHub qui précise que vous utilisez une bêta : « Signaler un problème de bêta sur GitHub », dans Paramètres → Weavero → Mises à jour, en ouvre un avec votre version déjà remplie.

    Pour arrêter, décochez « Recevoir les versions bêta » : vous gardez la bêta jusqu’à la prochaine version stable, puis ne recevez que les versions stables. Pour revenir à une version plus ancienne, décochez d’abord cette case, désactivez les mises à jour automatiques de Weavero dans Outils → Extensions, puis installez l’ancienne version : sinon la bêta se réinstalle d’elle-même.
weavero-updates-ask-ok = Recevoir les bêtas
weavero-updates-updated-title = Weavero mis à jour en { $version }
weavero-updates-updated-beta = Une nouvelle bêta est installée. Dites-nous ce qui marche et ce qui casse : vos retours décident de ce qui entre dans la version stable.
weavero-updates-updated-release = La bêta que vous avez essayée est maintenant la version stable. Merci pour vos retours.
weavero-updates-whats-new = Nouveautés
weavero-updates-report = Signaler un problème de bêta
weavero-updates-done = Terminé
weavero-updates-later = Me le rappeler plus tard
weavero-updates-install = Installer
weavero-updates-install-version = Installer Weavero { $version }
weavero-updates-beta-available-title = La bêta { $version } est disponible
weavero-updates-release-out-title = Weavero { $version } est sorti
weavero-updates-test-build = Vous utilisez une version de test, { $version }. Weavero ne remplace jamais une version de test tout seul.
weavero-updates-offer-manual = Zotero est réglé pour ne pas mettre à jour Weavero tout seul : la mise à jour vous attend.

## G5 Settings (2026-12-09): the five groups, their sub-headings, the ten new feature
## switches, the info button and its first popup (Default Attachment).
weavero-pref-intro-g5 = La case d’un groupe l’active ; sa flèche montre ses fonctions.
weavero-pref-g5-reading =
    .label = Lecture
weavero-pref-g5-reading-desc = Le lecteur, son plan et ses annotations ; les notes.
weavero-pref-g5-linksfiles =
    .label = Liens et fichiers
weavero-pref-g5-linksfiles-desc = Liens cliquables, connexes, liens entre documents, fichiers.
weavero-pref-g5-literature =
    .label = Littérature
weavero-pref-g5-literature-desc = Références et citations ; Connexions et suggestions ; flux et chercheurs.
weavero-pref-g5-library =
    .label = Bibliothèque
weavero-pref-g5-library-desc = Documents, doublons, volets des collections et du document, marque-pages.
weavero-pref-g5-tabswin =
    .label = Onglets et fenêtres
weavero-pref-g5-tabswin-desc = Onglets épinglés, groupes, vue scindée, sessions, fenêtres, barres de titre.
weavero-pref-g11-notes = Notes
weavero-pref-g11-links = Liens cliquables
weavero-pref-g11-related = Documents connexes et liens entre documents
weavero-pref-g11-files = Fichiers et pièces jointes
weavero-pref-g11-bookmarks = Marque-pages
weavero-pref-g11-annreader = Annotations dans le lecteur
weavero-pref-g11-annpane = Volet des annotations
weavero-pref-g11-outline = Table des matières du lecteur
weavero-pref-g11-readerkeys = Raccourcis du lecteur et annulation
weavero-pref-g11-linknav = Navigation et aperçus des liens
weavero-pref-g11-copylinks = Copier des liens
weavero-pref-g11-references = Références
weavero-pref-g11-citedby = Articles citants
weavero-pref-g11-connections = Connexions et suggestions
weavero-pref-g11-sdtdata = Données de structure
weavero-pref-g11-feeds = Flux
weavero-pref-g11-researchers = Chercheurs
weavero-pref-g11-peoplenames = Noms des chercheurs
weavero-pref-g11-sources = Sources des données
weavero-pref-g11-itemslist = Liste des documents
weavero-pref-g11-filters = Filtres
weavero-pref-g11-columns = Colonnes
weavero-pref-g11-merge = Fusion des doublons
weavero-pref-g11-panelayout = Disposition des volets
weavero-pref-g11-colltree = Arborescence des collections
weavero-pref-g11-bmlayouts = Dispositions des marque-pages
weavero-pref-g11-tabsmenu = Menu des onglets
weavero-pref-g11-tabbar = Barre d’onglets
weavero-pref-g11-splitsessions = Vue scindée et sessions
weavero-pref-g11-taskbar = Barre des tâches
weavero-pref-g11-wintitles = Titres des fenêtres
weavero-pref-g11-mainwin = Plusieurs fenêtres principales
weavero-pref-sw-commentLinks =
    .label = Liens cliquables et markdown dans les commentaires d’annotation
weavero-pref-sw-expandScroll =
    .label = Déplier une ligne en bas de la liste fait défiler pour montrer ses enfants
weavero-pref-sw-hiddenCollections =
    .label = Masquer des collections, recherches enregistrées, groupes et flux par fenêtre
weavero-pref-sw-readerCtrlF =
    .label = Ctrl+F dans un onglet du lecteur
weavero-pref-sw-outlineOptions =
    .label = Numéros de page, taille du texte et raccourcis clavier du plan
weavero-pref-sw-titleLines =
    .label = Titres sur plusieurs lignes
weavero-pref-sw-itemsTreeColumns =
    .label = Colonnes de la liste des documents : Annotations, Marqueurs, Connexes, Rétroliens, Liens de documents, Liens externes
weavero-pref-sw-bookmarksLayouts =
    .label = Dispositions des marque-pages dans le volet des collections
weavero-pref-sw-windowIdentity =
    .label = Distinguer les fenêtres : icônes et boutons de la barre des tâches, signes du titre, nom de la fenêtre dans le titre
weavero-pref-sw-tabsMenu =
    .label = Menu des onglets : regroupement par bibliothèque, filtre par bibliothèque, entonnoir, bascules de l’engrenage
weavero-pref-info-button = Ce que fait ce paramètre
weavero-pref-info-defatt = Double-clic : votre choix, un marqueur synchronisé.
weavero-pref-info-more = Plus dans le guide →
weavero-dialog-learn-more = En savoir plus

## Add to My Library (add-missing.ts).
# The entry and the button; $target is a library or collection name.
weavero-addmiss-entry =
    .label = Ajouter à « { $target } »
# The submenu of the libraries and collections in the right-click menu of a row whose paper is in none of your libraries (row-menu.ts).
weavero-row-add-to =
    .label = Ajouter à
weavero-addmiss-panel = Ajouter à Zotero
weavero-addmiss-saving-to = Enregistrement dans
weavero-addmiss-saved-to = Enregistré dans
weavero-addmiss-already-in = Déjà dans
weavero-addmiss-target-tip =
    .title = Choisir où l’article est enregistré
# The button beside the place, the tree of libraries and collections it unfolds, and its filter: the Zotero Connector's words.
weavero-addmiss-tree-show = Afficher les détails
weavero-addmiss-tree-hide = Masquer les détails
weavero-addmiss-tree-filter = Filtrer les collections
weavero-addmiss-tree = Sélecteur de la collection de destination
# $kind is DOI, arXiv, ISBN or PMID; $id the identifier.
weavero-addmiss-looking-up = Recherche de { $kind } { $id }…
weavero-addmiss-finding = Recherche sur Crossref…
weavero-addmiss-pub-line = Version publiée de la prépublication citée ici
weavero-addmiss-pub-instead = Ajouter plutôt la prépublication
weavero-addmiss-pub-kept = La version publiée reste dans votre bibliothèque.
weavero-addmiss-entry-pub =
    .label = Ajouter la version publiée à « { $target } »
weavero-addmiss-entry-cited =
    .label = Ajouter la prépublication à « { $target } »
weavero-addmiss-batch-pub = { $count } dans la version publiée
weavero-addmiss-nomatch = Aucune correspondance trouvée sur Crossref
weavero-addmiss-ax-finding = Absent de Crossref, recherche d’une version arXiv…
weavero-addmiss-ax = Aucune correspondance trouvée sur Crossref. Version arXiv : « { $title } », { $by }
weavero-addmiss-ax-add = Ajouter la version arXiv
weavero-addmiss-crossref-down = { $who } n’a pas répondu : rien n’a été ajouté
weavero-addmiss-cr-slow = { $who } est lent, toujours en attente…
weavero-addmiss-cr-wait = { $who } demande d’attendre : nouvel essai dans un instant…
weavero-addmiss-cr-again = { $who } n’a pas répondu : nouvel essai dans un instant…
weavero-addmiss-cr-refused = { $who } refuse la demande pour le moment : rien n’a été ajouté
weavero-addmiss-cr-until = { $who } demande d’attendre jusqu’à { $time } : rien n’a été ajouté
weavero-addmiss-cr-rest = Non demandé : { $who } ne répondait pas
weavero-addmiss-cancelled = Annulé : non ajouté
weavero-addmiss-again = Réessayer
weavero-addmiss-batch-cancelled =
    { $count ->
        [one] { $count } annulé
       *[other] { $count } annulés
    }
weavero-addmiss-batch-nomatch = { $count ->
        [one] { $count } introuvable sur Crossref
       *[other] { $count } introuvables sur Crossref
    }
weavero-addmiss-notfound = Zotero n’a pas trouvé d’enregistrement pour { $kind } { $id }.
weavero-addmiss-other = Le DOI imprimé est celui d’un autre article, « { $title } » : rien n’a été ajouté
weavero-addmiss-other-arxiv = Le numéro arXiv imprimé est celui d’un autre article, « { $title } » : rien n’a été ajouté
weavero-addmiss-like = Déjà dans cette bibliothèque sans DOI, « { $title } » : rien n’a été ajouté
weavero-addmiss-like-maybe = C’est peut-être « { $title } », dans cette bibliothèque sans DOI : rien n’a été ajouté
weavero-addmiss-maybe = Peut-être un autre article : « { $paper } ». Rien n’a été ajouté
weavero-addmiss-like-show = Afficher
weavero-addmiss-like-anyway = Ajouter quand même
weavero-addmiss-batch-asked = { $count } à décider
weavero-addmiss-failed = Zotero n’a pas pu enregistrer { $kind } { $id }.
weavero-people-ip-early = Zotero n’a pas fini de démarrer ; cette entrée ne peut pas encore être affichée dans votre style de citation.
weavero-addmiss-early = Zotero n’a pas fini de démarrer et ne peut pas encore rechercher d’articles : rien n’a été ajouté
weavero-addmiss-dup-note = Cet article est déjà dans cette bibliothèque : rien n’a été ajouté.
weavero-addmiss-dup-kept = Déjà dans cette bibliothèque, donc pas déplacé : la copie qui vient d’être enregistrée reste dans « { $first } ».
weavero-addmiss-not-moved = Impossible de le déplacer vers « { $target } » : l’article reste dans « { $place } ».
weavero-addmiss-tags = Marqueurs
weavero-addmiss-done = Terminé
# The PDF after an Add (addpdf140): Zotero's own Find Full Text words where it has them (zotero.properties
# findPDF.*; these are the fallbacks), the browser button, and the fold of the browser's copy into the item.
weavero-addmiss-pdf-looking = Recherche des fichiers disponibles…
weavero-addmiss-pdf-attached = PDF joint
weavero-addmiss-pdf-none = Aucun fichier trouvé
weavero-addmiss-pdf-browser = Obtenir le PDF dans le navigateur
weavero-addmiss-pdf-connector = Enregistrez-le là-bas avec le Zotero Connector : Weavero propose ensuite de fusionner cette copie avec ce document.
weavero-addmiss-twice = Cet article est maintenant deux fois dans votre bibliothèque
weavero-addmiss-twice-merge = Fusionner
weavero-addmiss-twice-keep = Garder les deux
weavero-addmiss-twice-no = Rien n’a été fusionné : les deux documents ont changé entre-temps.
weavero-addmiss-twice-wait = Rien n’a encore été fusionné : un fichier est en cours d’enregistrement dans la copie. La question vous sera reposée.
weavero-addmiss-fold = Fusionné avec la copie enregistrée depuis votre navigateur
weavero-addmiss-fold-undo = Annuler
weavero-addmiss-fold-undone = Annulé : les deux documents sont de nouveau séparés.
weavero-addmiss-fold-gone = Cette fusion ne peut plus être annulée d’ici.
weavero-addmiss-entry-many =
    .label = Ajouter { $count } à « { $target } »
weavero-addmiss-batch-progress = { $done } sur { $total }…
weavero-addmiss-batch-added = { $count ->
        [one] { $count } ajouté
       *[other] { $count } ajoutés
    }
weavero-addmiss-batch-already = { $count } déjà dans cette bibliothèque
weavero-addmiss-batch-failed = { $count ->
        [one] { $count } échec
       *[other] { $count } échecs
    }
weavero-addmiss-batch-skipped = { $count ->
        [one] { $count } ignoré : pas assez d’informations pour la recherche
       *[other] { $count } ignorés : pas assez d’informations pour la recherche
    }

# The tooltip of a splitter of the Researchers tab (lib/split-handle.ts; MJT 2026-12-20 22:53, "It should be more
# clear which lines can be moved to resize the panes"). $dbl: reset (a double-click puts the default back), collapse
# (it collapses the pane), none.
weavero-split-tip =
    { $dbl ->
        [reset] Faire glisser pour redimensionner · double-clic pour rétablir
        [collapse] Faire glisser pour redimensionner · double-clic pour réduire
        [expand] Faire glisser pour redimensionner · double-clic pour développer
       *[none] Faire glisser pour redimensionner
    }

weavero-conn-window-title = Connexions
weavero-conn-menu-show =
    .label = Afficher les connexions
weavero-conn-kind =
    { $kind ->
        [references] Références
        [citing] Articles citants
        [links] Liens de document
       *[backlinks] Rétroliens
    }
weavero-conn-map-label = Carte de { $name } : { $lists }
weavero-conn-source-off-tip = Seuls les articles citants trouvés dans vos PDF sont affichés : OpenAlex est désactivé dans les paramètres de Weavero.
weavero-conn-more = { $count } de plus…
weavero-conn-tip-unsure =
    { $kind ->
        [references] Plusieurs ouvrages de vos bibliothèques correspondent à cette référence : l’association n’est pas certaine.
       *[citing] Plusieurs ouvrages de vos bibliothèques correspondent à la citation : il n’est pas certain que cet article cite le document.
    }
weavero-conn-state =
    { $state ->
        [reading] Lecture…
        [failed] { $kind ->
            [references] La liste de références n’a pas pu être lue
            [citing] OpenAlex n’a pas répondu
           *[other] Lecture impossible
        }
        [offer] { $kind ->
            [references] Aucune liste de références trouvée
           *[other] OpenAlex n’a pas été interrogé
        }
       *[none] { $kind ->
            [references] Aucune référence trouvée
           *[other] Rien trouvé
        }
    }
weavero-conn-map = Carte
weavero-conn-cursor =
    Afficher { $shown } sur { $total } { $what ->
        [people] personnes
        [coauthors] autres coauteurs
        [missing] ouvrages absents de mes bibliothèques
        [suggested] suggestions
       *[papers] articles
    }
weavero-conn-cursor-short = { $shown } sur { $total }
weavero-conn-cursor-all =
    { $what ->
        [people] { $total ->
            [one] { $total } personne
           *[other] Les { $total } personnes
        }
        [coauthors] { $total ->
            [one] { $total } autre coauteur
           *[other] Les { $total } autres coauteurs
        }
        [missing] { $total ->
            [one] { $total } ouvrage absent de mes bibliothèques
           *[other] Les { $total } ouvrages absents de mes bibliothèques
        }
        [suggested] { $total ->
            [one] { $total } suggestion
           *[other] Les { $total } suggestions
        }
       *[papers] { $total ->
            [one] { $total } article
           *[other] Les { $total } articles
        }
    }
weavero-conn-cursor-apart = Les articles dont les références ne sont pas connues viennent avec ceux qui les citent et sont comptés aussi.
weavero-conn-nearest-tip = Affiche plus ou moins d’articles : d’abord ceux liés directement, puis les plus fortement liés. Les autres sont dans la liste.
weavero-conn-nearest-tip-missing = Affiche plus ou moins d’ouvrages absents de vos bibliothèques : d’abord ceux liés directement, puis les plus fortement liés. Les autres sont dans la liste. Les points pâles sont quelques articles de vos bibliothèques, comme repères.
weavero-conn-cursor-direct = , { $count } liés directement non affichés
weavero-conn-direct-tip =
    { $count ->
        [one] { $count } article lié directement n’est pas affiché : son lien est faible, et au plus 1 point sur 4 est réservé à de tels articles.
       *[other] { $count } articles liés directement ne sont pas affichés : leurs liens sont faibles, et au plus 1 point sur 4 est réservé à de tels articles.
    }
weavero-conn-sight = , { $count } en vue
weavero-conn-pale-tip = Les points pâles sont quelques articles de vos bibliothèques, comme repères.
weavero-conn-view =
    { $view ->
        [matters] L’essentiel ici
        [time] Au fil du temps
        [missing] Ce qui me manque
       *[worked] Ce que j’ai travaillé
    }
weavero-conn-view-asks =
    { $view ->
        [matters] Quels articles sont les plus proches de celui-ci, et de quel sujet ?
        [time] Qu’est-ce qui est venu d’abord, et qu’en est-il sorti ?
        [missing] Quels ouvrages mes articles citent-ils sans que je les aie ?
       *[worked] Qu’ai-je lu de près, et qu’y a-t-il à côté que je n’ai pas lu ?
    }
weavero-conn-view-lacks =
    { $view ->
        [matters] Un article récent est loin du centre : peu d’articles le citent encore.
        [time] Non montré : la force du lien d’un article.
        [missing] Non montré : les ouvrages cités par moins de 3 de vos articles, sauf si cet article leur est lié.
       *[worked] Non montré : ce que vous avez lu sans laisser de note ni d’annotation.
    }
weavero-conn-view-own = Choix personnel
# Under the views, in one line: what the chosen one shows and where the eye lands. “my” is the user, as in the names of the views.
weavero-conn-view-line =
    { $view ->
        [matters] Près du centre = fortement lié ; grand = cité par beaucoup de mes articles
        [time] De gauche à droite = les années ; grand = cité par beaucoup de mes articles
        [missing] Cercles vides = travaux que je n’ai pas ; grand = cité par beaucoup de mes articles
        [worked] Parmi les articles les plus proches : grand = beaucoup de mes notes et annotations, pâle = aucune
       *[own] Mon propre choix de taille, de distance et de position
    }
weavero-conn-legend =
    { $row ->
        [size] Taille
        [color] Couleur
        [distance] Distance
        [position] Position
        [edge] Bord
       *[lines] Lignes
    }
weavero-conn-legend-show = Légende
weavero-conn-display = Affichage
weavero-conn-display-tip = Choisir ce que signifient la taille, la distance et la position des points
weavero-conn-size-said =
    { $size ->
        [cited] cité par mes articles
        [total] cité en tout (OpenAlex)
        [shown] lié à des articles affichés
        [notes] mes notes et annotations
       *[same] la taille ne signifie rien
    }
weavero-conn-size =
    { $size ->
        [cited] Cité par mes articles
        [total] Cité en tout (OpenAlex)
        [shown] Lié à combien d’articles affichés
        [notes] Mes notes et annotations
       *[same] Tous pareils
    }
weavero-conn-size-tip =
    { $size ->
        [cited] Combien d’articles de vos bibliothèques le citent. Ne peut pas montrer combien les autres le citent.
        [total] Combien de fois tous les articles le citent, selon OpenAlex. Les articles anciens en ont plus. Inconnu sans DOI. Un nombre est gardé 30 jours ; sa date est indiquée sur l’article.
        [shown] Citations dans les deux sens avec les articles affichés sur la carte. Change avec le curseur.
        [notes] Vos notes et vos annotations de PDF. Ne peut pas montrer ce que vous avez lu sans laisser de trace.
       *[same] Tous les points ont la même taille.
    }
weavero-conn-dist =
    { $dist ->
        [ways] Tous les chemins vers le centre
        [years] Années d’écart
       *[none] Aucune
    }
weavero-conn-dist-said =
    { $dist ->
        [ways] plus près = lié par plus d’articles, en moins d’étapes
        [years] plus près = publié à une date plus proche
       *[none] la distance ne signifie rien
    }
weavero-conn-dist-tip =
    { $dist ->
        [ways] Toute chaîne de 1, 2 ou 3 citations jusqu’au centre compte. Les plus courtes comptent plus ; une chaîne qui passe par un article lié à tout compte moins. Un article récent est loin du centre.
        [years] Ne peut pas montrer si deux articles sont liés.
       *[none] Seule la position parle : les groupes prennent la place qu’il leur faut.
    }
weavero-conn-pos =
    { $pos ->
        [linked] Articles liés côte à côte
        [together] Cités ensemble par mes articles
        [time] Anciens à gauche, récents à droite, par groupe
       *[collection] Même collection
    }
weavero-conn-pos-said =
    { $pos ->
        [linked] les voisins se citent ; mots = leur sujet
        [together] les voisins sont cités par les mêmes articles à moi
        [time] gauche = ancien, droite = récent ; rangées = groupes
       *[collection] les voisins sont dans la même collection
    }
weavero-conn-pos-tip =
    { $pos ->
        [linked] Les articles qui se citent, ou qui citent les mêmes, forment un groupe. Deux points au bord de deux groupes peuvent être proches par hasard.
        [together] Deux articles sont liés ici quand au moins 2 de vos articles les citent tous les deux.
        [time] Un point n’a qu’une place : la distance ne signifie rien ici.
       *[collection] Un article de plusieurs collections va dans celle qui a le plus d’articles sur la carte.
    }
weavero-conn-color =
    { $dot ->
        [green] dans mes bibliothèques, avec un PDF
        [blue] dans mes bibliothèques, sans PDF
       *[ring] dans aucune
    }
weavero-conn-legend-edge = mes articles, références non connues
weavero-conn-edge-tip =
    { $part ->
        [some] Mes articles, références non connues : { $count }, dont { $shown } sur la carte
        [hidden] Mes articles, références non connues : { $count }
       *[all] Mes articles, références non connues : { $count }, sur la carte
    }
weavero-conn-legend-dist-tip =
    { $from ->
        [center] Plus près du centre : plus fortement lié à lui. « Plus proche que { $count } sur { $total } » compare un article aux { $total } articles liés directement au centre.
       *[seeds] Plus près des points de départ : plus fortement lié à eux. « Plus proche que { $count } sur { $total } » compare un article aux { $total } articles liés directement à un point de départ.
    }
weavero-conn-lines-cites =
    { $state ->
        [unknown] on ne sait pas ce que cite { $name }
        [part] { $name } cite { $center } ; le reste n’est pas connu
        [some] { $name } en cite { $count } ici ; sa propre liste de références n’est pas connue
        [short] en cite { $count } ici ; sa liste n’est pas connue
       *[known] { $name } en cite { $count }
    }
weavero-conn-lines-citing =
    { $count ->
        [one] { $count } cite { $name }
       *[other] { $count } citent { $name }
    }
weavero-conn-lines-here = ({ $count } ici)
weavero-conn-lines-links = mes liens, notes
weavero-conn-lines-among = , dont { $name }
weavero-conn-lines-only =
    { $part ->
        [short] { $who } le cite
       *[full] { $who } cite { $name }
    }
weavero-conn-legend-hint = Pointez un article pour voir ses lignes
weavero-conn-list-center = au centre
weavero-conn-empty =
    { $state ->
        [none] Aucune citation connue pour l’instant
       *[wait] Lecture…
    }
weavero-conn-notes-none = Vous n’avez pas encore de notes ni d’annotations sur ces articles.
weavero-conn-wait =
    { $step ->
        [start] Lecture des listes de références de vos bibliothèques…
        [read] Lecture des listes de références de vos bibliothèques : { $done } sur { $all }
        [link] Recherche des liens entre les articles : { $done } sur { $all }
       *[end] Recherche des liens entre les articles…
    }
weavero-conn-own-only = Seulement ce que cet article cite et ce qui le cite : les autres listes de références de vos bibliothèques n’ont pas pu être lues.
weavero-conn-list-own =
    { $count ->
        [one] { $count } article cité par { $name } ou qui le cite
       *[other] { $count } articles cités par { $name } ou qui le citent
    }
weavero-conn-total-unknown =
    { $why ->
        [nodoi] Citations en tout : inconnues, il n’a pas de DOI.
        [none] Citations en tout : inconnues, OpenAlex ne l’a pas.
        [busy] Citations en tout : OpenAlex est interrogé…
       *[unasked] Citations en tout : inconnues, OpenAlex n’a pas été interrogé.
    }
weavero-conn-total-none = inconnu
weavero-conn-total-asking = Demande des nombres de citations à OpenAlex…
weavero-conn-total-offer = Les nombres de citations n’ont pas été demandés à OpenAlex.
weavero-conn-total-ask = Interroger OpenAlex
weavero-conn-total-off = OpenAlex est désactivé dans les paramètres de Weavero.
weavero-conn-total-failed =
    { $state ->
        [size] { $why } La taille reste comme avant.
        [sort] { $why } L’ordre reste comme avant.
       *[some] { $why } Il manque des nombres de citations.
    }
weavero-conn-scale-tip =
    { $size ->
        [total] Dix fois plus de citations agrandissent toujours un point du même pas. Le plus grand vaut pour { $top } et plus, un nombre que peu d’articles autour du centre atteignent.
       *[other] La surface d’un point suit son nombre. Le plus grand vaut pour { $top } et plus, un nombre que peu d’articles autour du centre atteignent.
    }
weavero-conn-list = Liste
weavero-conn-list-head =
    { $count ->
        [one] { $count } article sur la carte
       *[other] { $count } articles sur la carte
    }
weavero-conn-list-kind =
    { $kind ->
        [similar] { $count ->
            [one] { $count } article similaire à { $name }
           *[other] { $count } articles similaires à { $name }
        }
        [references] { $count ->
            [one] { $count } ouvrage cité par { $name }
           *[other] { $count } ouvrages cités par { $name }
        }
        [citing] { $count ->
            [one] { $count } article cite { $name }
           *[other] { $count } articles citent { $name }
        }
        [links] { $count ->
            [one] { $count } lien de document dans { $name }
           *[other] { $count } liens de document dans { $name }
        }
        [backlinks] { $count ->
            [one] { $count } rétrolien vers { $name }
           *[other] { $count } rétroliens vers { $name }
        }
       *[both] { $count ->
            [one] { $count } lien ou note de { $name }
           *[other] { $count } liens et notes de { $name }
        }
    }
weavero-conn-list-missing =
    { $count ->
        [one] { $count } ouvrage absent de mes bibliothèques
       *[other] { $count } ouvrages absents de mes bibliothèques
    }
weavero-conn-list-own-only =
    { $which ->
        [single] Ce filtre ne laisse que des articles qui sont dans mes bibliothèques.
        [named] Le filtre { $name } ne laisse que des articles qui sont dans mes bibliothèques.
       *[more] Ensemble, ces filtres ne laissent que des articles qui sont dans mes bibliothèques.
    }
weavero-conn-list-own-remove = Retirer le filtre
weavero-conn-list-missing-near =
    { $count ->
        [one] L’ouvrage le plus proche absent de mes bibliothèques
       *[other] Les { $count } ouvrages les plus proches absents de mes bibliothèques
    }
weavero-conn-list-more = { $count } de plus, plus loin
weavero-conn-list-show = En afficher { $count } de plus
weavero-conn-list-sort =
    { $sort ->
        [near] Les plus proches d’abord
        [new] Les plus récents d’abord
        [cited] Les plus cités par mes articles
        [total] Les plus cités en tout (OpenAlex)
        [notes] Le plus de notes et d’annotations
       *[title] Titre
    }
weavero-conn-list-state = { $kind } : { $text }
weavero-conn-word =
    { $way ->
        [cited] cité par { $name }
       *[cites] cite { $name }
    }
# The buttons in the corner of the Connections map; -center: the arrow at its side while the center is out of sight ($name: “Norwood 2014”).
weavero-conn-zoom =
    { $act ->
        [in] Agrandir
        [out] Réduire
        [fit] Afficher toute la carte
       *[center] Retour à { $name }, au centre
    }
# Under “Zoom In” in its tooltip.
weavero-conn-zoom-tip = La molette agrandit autour du pointeur ; faites glisser pour déplacer la carte.
# The two tabs over the list of the Connections window, each with a number after it. "Suggested": the similar papers (connections-similar.ts).
weavero-conn-tab =
    { $tab ->
        [map] Sur la carte
       *[similar] Suggestions
    }
# In that tab, a button over them: shows those in the libraries. $more: yes when others are listed, else no.
weavero-conn-similar-mine =
    { $more ->
        [yes] { $count } de plus dans mes bibliothèques
       *[no] { $count } dans mes bibliothèques
    }
# Instead of them.
weavero-conn-similar-state =
    { $state ->
        [nodoi] Cet article n’a pas de DOI, nécessaire pour demander les articles similaires.
        [failed] OpenAlex n’a pas répondu
        [cited] Tous les articles similaires le citent ou sont cités par lui.
        [filter] Aucun article similaire ne passe ces filtres.
       *[none] Aucun article similaire trouvé
    }
# A button: asks OpenAlex for them.
weavero-conn-similar-show = Afficher les articles similaires
# Tooltips. -parts: how many there are of each part; the three numbers add up to $total.
weavero-conn-similar-tip = Proches de cet article par le sens, d’après leur titre, leur résumé et leur revue : une estimation d’OpenAlex, pas une citation. Il ne donne pas de score, et sa liste n’est pas classée par proximité : ici, les plus récents d’abord.
weavero-conn-similar-parts = Sur { $total } trouvés : { $others } dans aucune de mes bibliothèques, { $mine } dans mes bibliothèques, { $cited } qui citent cet article ou sont cités par lui.
# On the card of a similar paper; -also: on the card of a paper on the map that is similar too; -word: in its row, after a diamond.
weavero-conn-similar-note = Similaire à l’article au centre, selon une estimation. Aucune citation connue entre les deux.
weavero-conn-similar-also = Aussi parmi les articles similaires.
weavero-conn-similar-word = similaire
weavero-conn-similar-abstract-tip = Résumé, fourni par OpenAlex
weavero-conn-ways =
    { $way ->
        [cited] { $count ->
            [0] Cité par { $name }
            [one] Cité par { $name }, et lié par { $count } article
           *[other] Cité par { $name }, et lié par { $count } articles
        }
        [cites] { $count ->
            [0] Cite { $name }
            [one] Cite { $name }, et lié par { $count } article
           *[other] Cite { $name }, et lié par { $count } articles
        }
        [both] { $count ->
            [0] Cite { $name } et est cité par lui
            [one] Cite { $name } et est cité par lui, et lié par { $count } article
           *[other] Cite { $name } et est cité par lui, et lié par { $count } articles
        }
       *[none] { $count ->
            [0] Lié seulement en plus d’étapes
            [one] Lié par { $count } article
           *[other] Lié par { $count } articles
        }
    }
weavero-conn-notdirect = Pas de citation directe.
weavero-conn-way-more = +{ $count }
weavero-conn-way-line =
    { $how ->
        [cited-cited] Cité par { $name }, lui-même cité par { $center }
        [cited-cites] Cité par { $name }, qui cite { $center }
        [cites-cited] Cite { $name }, lui-même cité par { $center }
       *[cites-cites] Cite { $name }, qui cite { $center }
    }
weavero-conn-way-others =
    { $count ->
        [one] et { $count } autre
       *[other] et { $count } autres
    }
weavero-conn-way-short = Chemin le plus court : { $names }
weavero-conn-topic-links =
    { $here ->
        [0] { $count ->
            [1] Son seul lien sur la carte n’est pas dans « { $topic } »
           *[other] Aucun de ses { $count } liens sur la carte n’est dans « { $topic } »
        }
        [1] 1 de ses { $count } liens sur la carte est dans « { $topic } »
       *[other] { $here } de ses { $count } liens sur la carte sont dans « { $topic } »
    }
weavero-conn-closer =
    { $place ->
        [first] Le plus proche des { $total } articles liés à { $name }.
        [all] Plus près que les { $total } articles liés directement à { $name }.
       *[some] Plus près que { $count } des { $total } articles liés directement à { $name }.
    }
weavero-conn-box-lib =
    { $dot ->
        [green] PDF
        [blue] sans PDF
       *[ring] pas dans mes bibliothèques
    }
weavero-conn-box-person =
    { $dot ->
        [green] parmi mes chercheurs
       *[ring] pas parmi mes chercheurs
    }
weavero-conn-box-seeds =
    { $way ->
        [cited] cité par { $n } des { $all } : { $names }
       *[cites] cite { $n } des { $all } : { $names }
    }
weavero-conn-box-through =
    { $to ->
        [them] { $count ->
            [one] { $n } article les lie
           *[other] { $n } articles les lient
        }
        [many] { $count ->
            [one] { $n } article le lie aux points de départ
           *[other] { $n } articles le lient aux points de départ
        }
       *[center] { $count ->
            [one] { $n } article le lie à { $name }
           *[other] { $n } articles le lient à { $name }
        }
    }
weavero-conn-box-far = lié seulement en plus d’étapes
weavero-conn-box-size =
    { $size ->
        [cited] { $count ->
            [0] aucun de mes articles ne le cite
            [one] { $n } de mes articles le cite
           *[other] { $n } de mes articles le citent
        }
        [shown] lié à { $n } des articles affichés
        [notes] { $n } de mes notes et annotations
       *[total] cité { $n } fois (OpenAlex, { $date })
    }
weavero-conn-box-near =
    { $place ->
        [first] le plus proche de { $total }
        [all] plus près que les { $total }
        [last] parmi les plus éloignés des { $total }
       *[some] plus près que { $n } sur { $total }
    }
weavero-conn-box-cites =
    { $from ->
        [crossref] en cite { $n }, selon Crossref
        [ads] en cite { $n }, selon SciX (NASA ADS)
        [openalex] en cite { $n }, selon OpenAlex (liste peut-être incomplète)
       *[pdf] en cite { $n }
    }
weavero-conn-box-apart =
    { $dist ->
        [ways] Distance inconnue. { $why }
       *[other] { $why }
    }
weavero-conn-box-together =
    { $count ->
        [one] { $n } article ensemble
       *[other] { $n } articles ensemble
    }
weavero-conn-size-of =
    { $size ->
        [cited] Taille : cité par { $count } de mes articles
        [shown] Taille : lié à { $count } des articles affichés
       *[notes] Taille : { $count } de mes notes et annotations
    }
# At the end of a paper's row in the list, muted: the number its order or its size is about.
weavero-conn-row-n =
    { $by ->
        [cited] cité par { $count } de mes articles
        [total]
            { $count ->
                [1] cité une fois
               *[other] cité { $count } fois
            }
        [shown] lié à { $count } de ceux affichés
       *[notes]
            { $count ->
                [1] { $count } note ou annotation
               *[other] { $count } notes et annotations
            }
    }
weavero-conn-norefs = Ses propres références ne sont pas connues.
weavero-conn-norefs-far = Ses propres références ne sont pas connues : sa distance vient des articles qui le citent.
weavero-conn-apart = Références non connues
weavero-conn-apart-here = { $count } sur { $total } sur la carte
weavero-conn-apart-tip =
    { $count ->
        [0] Des articles de vos bibliothèques dont Weavero n’a pas lu les références et qui n’ont aucun lien direct avec le centre. Leur distance n’est pas connue : ils sont à part, à côté des articles qui les citent.
        [one] { $count } article de vos bibliothèques dont Weavero n’a pas lu les références et qui n’a aucun lien direct avec le centre. Sa distance n’est pas connue : il est à part, à côté des articles qui le citent.
       *[other] { $count } articles de vos bibliothèques dont Weavero n’a pas lu les références et qui n’ont aucun lien direct avec le centre. Leur distance n’est pas connue : ils sont à part, à côté des articles qui les citent.
    }
weavero-conn-apart-one =
    { $dist ->
        [ways] Weavero n’a pas lu les références de cet article : sa distance n’est donc pas connue.
       *[other] Weavero n’a pas lu les références de cet article.
    }
# Why the references of one of your papers are not known, on hover and on its card; then, when they are, who gave them: no PDF did.
weavero-conn-refs-why =
    { $why ->
        [nodoi] Sans DOI : ses références ne sont pas connues.
        [none] OpenAlex n’a pas de références pour cet article.
        [busy] Demande de ses références à OpenAlex…
        [empty] Aucune référence n’a été trouvée dans son PDF.
        [noneads] Ni OpenAlex ni SciX (NASA ADS) n’ont de références pour cet article.
       *[later] Ses références ne sont pas encore connues : elles seront demandées plus tard à OpenAlex.
    }
weavero-conn-refs-from =
    { $from ->
        [crossref] Références de Crossref
        [ads] Références de SciX (NASA ADS)
       *[openalex] Références d’OpenAlex (liste peut-être incomplète)
    }
weavero-conn-refs-group =
    { $group ->
        [part] Pas encore complètes · { $count }
        [now] En cours · { $count }
        [ask] Pas encore demandées · { $count }
        [none] Pas de liste chez OpenAlex · { $count }
        [found] DOI trouvé · { $count }
        [empty] Aucune référence trouvée dans le PDF · { $count }
        [unread] PDF pas encore lu · { $count }
        [nodoi] Sans DOI · { $count }
        [nofound] Aucun DOI trouvé · { $count }
        [notext] PDF sans texte · { $count }
        [far] Plus loin · { $count }
       *[nowhere] Aucune liste trouvée · { $count }
    }
weavero-conn-refs-note =
    { $group ->
        [part] { $count ->
            [one] OpenAlex a donné leurs listes ; il reste à nommer 1 des ouvrages qu’ils citent.
           *[other] OpenAlex a donné leurs listes ; il reste à nommer { $count } des ouvrages qu’ils citent.
        }
        [ask] Crossref, puis OpenAlex, peuvent être interrogés par leurs DOI.
        [none] Crossref peut être interrogé par leurs DOI.
        [found] Vérifiez chacun d’eux : rien ne change dans vos documents avant votre clic.
        [empty] Ils ont leur place sur la carte. OpenAlex peut être interrogé par leurs DOI. Weavero relit un PDF de lui-même quand le fichier ou son texte change.
        [unread] Weavero les lit de lui-même ; rien n’est demandé en ligne.
        [nodoi] Rien ne permet de les demander. Les livres et les thèses ont rarement une liste quelque part.
        [nofound] Crossref n’a pas de correspondance sûre pour leur titre, leur premier auteur et leur année.
        [notext] Personne n’a leurs listes en ligne, et Zotero n’a pas le texte de ces PDF. Ouvrez-en un pour qu’il soit lu ; un document numérisé demande d’abord une reconnaissance de texte.
        [far] Ils sont plus loin du centre que ce que la carte montre en ce moment.
       *[nowhere] Ni OpenAlex ni Crossref n’ont leurs listes. Ils sont interrogés à nouveau après 7 jours.
    }
weavero-conn-refs-go =
    { $what ->
        [stop] Arrêter
        [send] Les envoyer
        [cancel] Annuler
       *[get] Obtenir leurs références
    }
weavero-conn-refs-go-tip = Demander à Crossref, puis à OpenAlex, les listes de références de ces articles par leurs DOI. Vos documents ne changent pas.
weavero-conn-refs-cost =
    { $papers ->
        [one] Pour 1 article, environ { $count } requêtes
       *[other] Pour { $papers } articles, environ { $count } requêtes
    }
weavero-conn-refs-asking =
    { $about ->
        [no] Demande à { $from }… { $sent } articles sur { $all }
       *[yes] Demande à { $from }… { $sent } sur environ { $all } requêtes
    }
weavero-conn-refs-many =
    { $to ->
        [dois] Cela envoie { $count } requêtes à Crossref, une par article : son titre, son premier auteur et son année.
       *[refs] Cela envoie environ { $count } requêtes. OpenAlex en permet environ 1 000 par jour sans clé, pour tout votre réseau.
    }
weavero-conn-refs-off = OpenAlex est désactivé dans les paramètres de Weavero.
weavero-conn-refs-got =
    { $count ->
        [0] Aucune référence trouvée.
        [one] 1 article a obtenu ses références ({ $by }).
       *[other] { $count } articles ont obtenu leurs références ({ $by }).
    }
weavero-conn-refs-end =
    { $end ->
        [stop] Arrêté.
        [hold] OpenAlex ne permet plus de requêtes pour le moment.
       *[failed] Un service n’a pas répondu : réessayez plus tard.
    }
weavero-conn-refs-dois = Chercher leurs DOI
weavero-conn-refs-dois-tip =
    { $count ->
        [one] Interroger Crossref sur 1 article, par son titre, son premier auteur et son année
       *[other] Interroger Crossref sur { $count } articles, par leur titre, leur premier auteur et leur année
    }
weavero-conn-refs-dois-end =
    { $count ->
        [one] Crossref a trouvé un DOI pour 1 article sur { $all }.
       *[other] Crossref a trouvé un DOI pour { $count } articles sur { $all }.
    }
weavero-conn-refs-doi-add = Ajouter le DOI au document
weavero-conn-refs-doi-no = Pas cet article
weavero-conn-refs-doi-maybe = C’est peut-être un autre article : comparez-le d’abord avec votre document.
weavero-conn-refs-doi-has = Le document a maintenant un DOI : rien n’a été modifié.
weavero-conn-card-list =
    { $kind ->
        [references] { $count ->
            [0] Il ne cite aucun article connu ici
           *[other] Il en cite { $count }
        }
       *[citing] { $count ->
            [0] Aucun article connu ici ne le cite
            [one] { $count } le cite
           *[other] { $count } le citent
        }
    }
weavero-conn-card-here = { $count } sur la carte
weavero-conn-card-back = Revenir à la liste
weavero-conn-word-tip = « { $word } » : dans { $count } des { $total } titres de ce groupe
weavero-conn-group-none = Dans aucune collection
weavero-conn-lane-other = Autres
weavero-conn-group-hint = Clic : seulement ceux-ci dans la liste
weavero-conn-list-group =
    { $group } : { $count ->
        [0] aucun article sur la carte
        [one] { $count } article
       *[other] { $count } articles
    }
weavero-conn-around = Autour de { $name }
weavero-conn-why =
    { $pos ->
        [together] { $count } articles, cités ensemble plus souvent qu’avec le reste de la carte
       *[other] { $count } articles, liés entre eux par des citations plus souvent qu’au reste de la carte
    }
weavero-conn-why-cited = Ils citent surtout : { $names }
weavero-conn-why-one = { $name } ({ $count })
weavero-conn-why-comma = ,{ " " }
weavero-conn-why-hub = { $name } est lié à { $count } d’entre eux
weavero-conn-year-to = jusqu’à { $year }
weavero-conn-year-none = Sans année
weavero-conn-act =
    { $act ->
        [open] Ouvrir le PDF
        [goto] Aller à la référence
        [show] Afficher dans la bibliothèque
        [seed] Ajouter aux points de départ
        [unseed] Retirer des points de départ
       *[center] Mettre au centre
    }
weavero-conn-goto-tip =
    { $kind ->
        [references] La montrer dans la liste de références de { $name }
       *[citing] Montrer { $name } dans la liste de références de cet article
    }
weavero-conn-center-tip = Afficher la carte de cet article seul
weavero-conn-seed-tip = Garder les articles du centre et ajouter celui-ci à côté d’eux
weavero-conn-unseed-tip = Le retirer du centre ; les autres restent
weavero-conn-seeds-n =
    { $count ->
        [one] { $count } point de départ
       *[other] { $count } points de départ
    }
weavero-conn-seeds-more = +{ $count } de plus
weavero-conn-seeds-full = { $count } points de départ au plus. En retirer un pour en ajouter un autre.
weavero-conn-seeds-cut = { $count } articles sur { $total }, les derniers ajoutés
weavero-conn-seeds-least = au moins { $count }
weavero-conn-seeds-lines =
    { $kind ->
        [references] les points de départ en citent { $count }
        [citing] { $count ->
            [one] { $count } cite un point de départ
           *[other] { $count } citent un point de départ
        }
        [references-short] ils en citent { $count }
       *[citing-short] { $count ->
            [one] { $count } les cite
           *[other] { $count } les citent
        }
    }
weavero-conn-seeds-list =
    { $kind ->
        [references] { $count ->
            [one] { $count } ouvrage cité par les points de départ
           *[other] { $count } ouvrages cités par les points de départ
        }
        [citing] { $count ->
            [one] { $count } article cite un point de départ
           *[other] { $count } articles citent un point de départ
        }
        [similar] { $count ->
            [one] { $count } article similaire à un point de départ
           *[other] { $count } articles similaires à un point de départ
        }
       *[own] { $count ->
            [one] { $count } article cité par les points de départ ou qui les cite
           *[other] { $count } articles cités par les points de départ ou qui les citent
        }
    }
weavero-conn-seeds-closer = Plus près que { $count } des { $total } articles liés directement à un point de départ.
weavero-conn-seeds-through =
    { $count ->
        [one] Lié à { $name } par { $count } article
       *[other] Lié à { $name } par { $count } articles
    }
weavero-conn-seeds-ways =
    { $count ->
        [one] et { $count } autre point de départ
       *[other] et { $count } autres points de départ
    }
weavero-conn-filter-tip = Filtrer la carte et la liste
weavero-conn-filter-find-tip = Mots du titre, des auteurs, de la revue et de l’année. 2015-2020 : ces années. -mot : sans ce mot.
weavero-conn-filter-kind =
    { $kind ->
        [similar] { $count ->
            [0] Articles similaires : aucun à afficher pour { $name }
           *[other] Articles similaires : { $count } dans aucune de mes bibliothèques
        }
        [references] { $count ->
            [0] Références : aucune connue pour { $name }
            [one] Références : { $name } en cite { $count }
           *[other] Références : { $name } en cite { $count }
        }
        [citing] { $count ->
            [0] Articles citants : aucun connu pour { $name }
            [one] Articles citants : { $count } cite { $name }
           *[other] Articles citants : { $count } citent { $name }
        }
        [links] { $count ->
            [0] Liens de document : aucun dans { $name }
            [one] Liens de document : { $count } dans { $name }
           *[other] Liens de document : { $count } dans { $name }
        }
       *[backlinks] { $count ->
            [0] Rétroliens : aucun vers { $name }
            [one] Rétroliens : { $count } vers { $name }
           *[other] Rétroliens : { $count } vers { $name }
        }
    }
weavero-conn-filter-count = { $shown } sur { $total } articles
weavero-conn-filter-chip =
    { $out ->
        [yes] Masqués : { $name }
       *[no] Affichés : { $name }
    }
weavero-conn-tile-tip =
    { $kind ->
        [pdf] { $filters ->
            [yes] Articles de vos bibliothèques avec un PDF ou un EPUB que des citations relient à { $name }, directement ou par d’autres, et qui passent les filtres : { $total }.
           *[no] Articles de vos bibliothèques avec un PDF ou un EPUB que des citations relient à { $name }, directement ou par d’autres : { $total }.
        }
        [nopdf] { $filters ->
            [yes] Articles de vos bibliothèques sans PDF que des citations relient à { $name }, directement ou par d’autres, et qui passent les filtres : { $total }.
           *[no] Articles de vos bibliothèques sans PDF que des citations relient à { $name }, directement ou par d’autres : { $total }.
        }
       *[web] { $filters ->
            [yes] Travaux absents de vos bibliothèques que des citations relient à { $name }, directement ou par d’autres, et qui passent les filtres : { $total }.
           *[no] Travaux absents de vos bibliothèques que des citations relient à { $name }, directement ou par d’autres : { $total }.
        }
    }
weavero-conn-tile-on =
    { $part ->
        [all] Tous sont sur la carte.
        [back] { $back } sont sur la carte, pâles et non comptés.
       *[some] { $shown } sont sur la carte.
    }
weavero-conn-tile-hint = Clic : seulement les plus proches de ceux-ci · Alt+clic : masquer ceux-ci
weavero-conn-filter-clear-tip = Afficher de nouveau tous les articles
weavero-conn-let = Effacer : afficher de nouveau les { $count }
weavero-conn-filter-none = Aucun article ne correspond à ces filtres.
weavero-conn-filter-least = Cité par ≥ { $count }
weavero-conn-filter-group =
    { $group ->
        [journal] Revue
        [collection] Collection
        [least] Cité par au moins … de vos articles
        [mine] Annotations et notes
       *[unsure] Citations
    }
weavero-conn-filter-value =
    { $value ->
        [ann] Annoté
        [note] Avec une note
       *[unsure] Citations incertaines
    }
weavero-conn-filter-author-tip = Distingués par le nom et l’initiale du prénom : deux personnes peuvent partager une entrée.
weavero-conn-filter-known =
    { $known ->
        [lib] Connu seulement pour les articles de vos bibliothèques : en choisir un masque les autres articles, en exclure un les garde.
       *[names] Pas connu pour tous les articles : en choisir un masque ceux qui ne l’indiquent pas, en exclure un les garde.
    }
weavero-conn-filter-least-tip = Seuls les articles dont Weavero a lu les références sont comptés.
weavero-conn-filter-year-tip = Clic : seulement ces années. Maj+clic : jusqu’ici. Alt+clic : masquer ces années.
weavero-conn-filter-year-end =
    { $end ->
        [from] De l’année
       *[to] À l’année
    }

# ---- The Suggested tab (suggested.ts, 2026-12-26): papers in none of the user's libraries that a set of theirs leads to. ----
# "These papers" are the papers the suggestions are based on; a paper "leads to" a work that it cites, that cites it, or that
# OpenAlex finds similar to it. $way: "cited" (these papers cite the work), "citing" (it cites them), "near" (similar).
weavero-suggested-menu-show =
    .label = Afficher les articles suggérés
weavero-suggested-tab-title = Suggestions
weavero-suggested-tb-hide =
    .label = Masquer le bouton Suggestions
weavero-lt-menu-suggested-button =
    .label = Bouton Suggestions
weavero-suggested-tb-tip =
    { $kind ->
        [items] Articles suggérés pour { $count } articles sélectionnés
       *[place] Articles suggérés pour « { $name } »
    }
weavero-suggested-tb-instead = Les suggestions ne peuvent pas partir de « { $name } » : celles-ci sont pour toute la bibliothèque
weavero-suggested-based-on = À partir de
weavero-suggested-search = Rechercher dans les suggestions
weavero-suggested-base-tip = Choisir les articles à partir desquels les suggestions sont faites
weavero-suggested-base-sub = Inclure les sous-collections
weavero-suggested-base-linked = Inclure vos articles liés à celui-ci
weavero-suggested-base-linked-tip =
    { $known ->
        [no] Les articles de vos bibliothèques qu’il cite ou qui le citent
       *[yes] { $count ->
            [0] Aucun de vos articles ne le cite ni n’est cité par lui, d’après les listes de références connues.
            [one] { $count } de vos articles le cite ou est cité par lui.
           *[other] { $count } de vos articles le citent ou sont cités par lui.
        }
    }
weavero-suggested-base-selection = Sélection dans la bibliothèque : { $name }
weavero-suggested-base-gone = N’existe plus
weavero-suggested-base-tag = Marqueur « { $tag } »
weavero-suggested-base-tags =
    { $any ->
        [yes] { $more ->
            [0] Marqueurs « { $first } » ou « { $second } »
            [one] Marqueurs « { $first } », « { $second } » ou 1 autre
           *[other] Marqueurs « { $first } », « { $second } » ou { $more } autres
        }
       *[no] { $more ->
            [0] Marqueurs « { $first } » et « { $second } »
            [one] Marqueurs « { $first } », « { $second } » et 1 autre
           *[other] Marqueurs « { $first } », « { $second } » et { $more } autres
        }
    }
weavero-suggested-base-tags-whole =
    { $any ->
        [yes] Avec au moins un de ces marqueurs : { $tags }
       *[no] Avec tous ces marqueurs : { $tags }
    }
weavero-suggested-base-tags-menu = Marqueurs…
weavero-suggested-base-tags-menu-tip = Les articles qui ont un ou plusieurs marqueurs de cette bibliothèque
weavero-suggested-tags-title = Basé sur des marqueurs
weavero-suggested-tags-go = Afficher les suggestions
weavero-suggested-tags-counts-tip = Un marqueur sur un fichier, une note ou une annotation compte pour son article.
weavero-suggested-tags-how =
    { $any ->
        [yes] L’un de ces marqueurs
       *[no] Tous ces marqueurs
    }
weavero-suggested-tags-how-tip =
    { $any ->
        [yes] Les articles qui ont au moins un des marqueurs cochés
       *[no] Les articles qui ont tous les marqueurs cochés
    }
weavero-suggested-tags-none =
    { $typed ->
        [yes] Aucun marqueur trouvé
       *[no] Aucun marqueur dans cette bibliothèque
    }
weavero-suggested-base-recent = Ajoutés ou annotés ces { $days } derniers jours
weavero-suggested-base-note = Cités dans « { $title } »
weavero-suggested-base-person = Articles de { $name }
weavero-suggested-ask = Interroger OpenAlex…
weavero-suggested-ask-tip = Chercher d’autres suggestions sur OpenAlex (openalex.org). Rien n’est envoyé avant votre choix.
weavero-suggested-reasons = Raison de la suggestion
weavero-suggested-reason =
    { $reason ->
        [citing] Cite les vôtres
        [similar] Semblable aux vôtres
       *[references] Cité par les vôtres
    }
weavero-suggested-reason-ask =
    { $can ->
        [never] OpenAlex ne peut pas être interrogé : ces articles n’ont pas de DOI, ou il est désactivé dans les paramètres de Weavero.
        [now] Demande en cours : le nombre vient avec les suggestions.
       *[no] Pas encore demandé : choisissez Interroger OpenAlex…
    }
weavero-suggested-show-tip = Cliquez pour l’afficher dans la bibliothèque
weavero-suggested-no-tip = Pas intéressé : ne plus suggérer cet article dans cette bibliothèque (Suppr)
weavero-suggested-undo = Annuler
weavero-suggested-again = Suggérer à nouveau
weavero-suggested-reading-first = Lecture des listes de références…
weavero-suggested-reading = Lecture des listes de références : { $done } sur { $count }…
weavero-oaask-line =
    { $step ->
        [adding] Ajout des réponses à la liste…
        [stopping] Arrêt en cours…
       *[asking] Interrogation d’OpenAlex : { $done } sur { $count }…
    }
weavero-oaask-what =
    { $way ->
        [citing] Demande quels articles citent { $papers } de vos articles.
       *[near] Demande quels articles sont semblables à { $papers } de vos articles (requêtes : { $count }).
    }
weavero-oaask-sent = Envoyés : des DOI, les identifiants d’OpenAlex, et votre clé OpenAlex si vous en avez une. Rien d’autre.
weavero-oaask-stop = Arrêter garde les réponses arrivées.
weavero-oaask-then =
    { $step ->
        [adding] Les réponses sont arrivées. Leurs articles sont comparés à vos bibliothèques et ajoutés à la liste.
       *[stopping] Attend la réponse à ce qui est déjà demandé. Les réponses arrivées sont gardées.
    }
weavero-suggested-added =
    { $count ->
        [0] Aucune nouvelle suggestion d’OpenAlex
        [one] { $count } suggestion ajoutée depuis OpenAlex
       *[other] { $count } suggestions ajoutées depuis OpenAlex
    }
weavero-suggested-stopped = Arrêté : { $done } réponses sur { $count }
weavero-suggested-added-way =
    { $way ->
        [citing] Cite les vôtres : { $count }. Vos articles pour lesquels OpenAlex a répondu : { $papers }.
       *[near] Semblable aux vôtres : { $count }. Vos articles pour lesquels OpenAlex a répondu : { $papers }.
    }
weavero-suggested-kept = Réponses du { $date }, gardées jusqu’au { $until }.
weavero-suggested-kept-none = Réponses du { $date } sans article citant : { $count }, gardées jusqu’au { $until }.
weavero-suggested-took =
    { $unit ->
        [minutes] Durée : { $count } min
       *[seconds] Durée : { $count } s
    }
weavero-suggested-ask-all = OpenAlex a été interrogé pour tous ces articles qui ont un DOI.
weavero-suggested-ask-from = La première réponse expire le { $date }. Ensuite, OpenAlex pourra être interrogé à nouveau après un redémarrage de Zotero.
weavero-suggested-reading-tip = Elles viennent des listes de références dans les PDF de vos articles. Rien n’est envoyé.
weavero-suggested-base-items =
    { $count ->
        [one] { $count } article sélectionné
       *[other] { $count } articles sélectionnés
    }
weavero-suggested-papers =
    { $count ->
        [one] { $count } article
       *[other] { $count } articles
    }
weavero-suggested-count =
    { $count ->
        [one] { $count } suggestion
       *[other] { $count } suggestions
    }
weavero-suggested-count-of =
    { $count ->
        [one] { $shown } suggestion sur { $count }
       *[other] { $shown } suggestions sur { $count }
    }
weavero-suggested-unread =
    { $count ->
        [one] La liste de références de { $count } de ces articles n’est pas connue.
       *[other] Les listes de références de { $count } de ces articles ne sont pas connues.
    }
weavero-suggested-view =
    { $view ->
        [new] Nouveautés
        [classics] Classiques
        [beaten] Hors des sentiers battus
        [hidden] Pas intéressé
       *[best] Meilleures correspondances
    }
weavero-suggested-view-tip =
    { $view ->
        [new] Publiés au cours des { $recent } dernières années civiles, celle-ci comprise
        [classics] Au moins { $old } ans, et au moins { $least } de ces articles y mènent
        [beaten] Semblables à ces articles selon l’estimation d’OpenAlex, sans citation trouvée entre eux
        [hidden] Articles que vous ne voulez plus voir suggérés dans cette bibliothèque
       *[best] Toutes les suggestions : d’abord celles auxquelles plusieurs de ces articles mènent, et de plusieurs façons
    }
weavero-suggested-mode =
    { $mode ->
        [both] Les deux
        [map] Carte
       *[list] Liste
    }
weavero-suggested-source-lists = Références : lues dans les PDF de { $read } articles sur { $count }.
weavero-suggested-source-near =
    { $count ->
        [one] Articles semblables : d’OpenAlex, pour { $count } article.
       *[other] Articles semblables : d’OpenAlex, pour { $count } articles.
    }
weavero-suggested-source-citing =
    { $count ->
        [one] Articles citants : d’OpenAlex, pour { $count } article.
       *[other] Articles citants : d’OpenAlex, pour { $count } articles.
    }
weavero-suggested-source-day = Réponse d’OpenAlex la plus ancienne : { $date }.
weavero-suggested-source-own =
    { $count ->
        [one] Écarté : { $count } travail que cet article cite ou qui le cite.
       *[other] Écartés : { $count } travaux que cet article cite ou qui le citent.
    }
weavero-suggested-source-left =
    { $alone ->
        [yes] Laissés de côté : les articles de vos bibliothèques, et les travaux auxquels un seul article mène, sauf si OpenAlex les trouve semblables.
       *[no] Laissés de côté : les articles de vos bibliothèques.
    }
weavero-suggested-ask-way =
    { $way ->
        [citing] Chercher les articles citants
       *[near] Chercher des articles semblables
    }
weavero-suggested-ask-way-tip =
    { $way ->
        [citing] Ajoute les articles qui citent ceux-ci. Environ { $count } requêtes à OpenAlex ; seuls sont envoyés des DOI, les identifiants d’OpenAlex, et votre clé OpenAlex si vous en avez une. Les réponses sont gardées 30 jours, 7 quand il n’y en a aucun.
       *[near] Ajoute les articles qu’OpenAlex trouve semblables à ceux-ci. Jusqu’à { $count } requêtes à OpenAlex ; seuls sont envoyés des DOI, les identifiants d’OpenAlex, et votre clé OpenAlex si vous en avez une. Les réponses sont gardées 30 jours.
    }
weavero-suggested-why =
    { $way ->
        [citing] { $one ->
            [yes] Cite { $name }
           *[no] Cite { $count } de ces articles
        }
        [near] { $one ->
            [yes] Semblable à { $name }
           *[no] Semblable à { $count } de ces articles
        }
       *[cited] { $one ->
            [yes] Cité par { $name }
           *[no] Cité par { $count } de ces articles
        }
    }
weavero-suggested-why-tip =
    { $way ->
        [citing] D’après OpenAlex. Cliquez pour voir quels articles.
        [near] Estimation d’OpenAlex. Cliquez pour voir quels articles.
       *[cited] D’après les listes de références des PDF. Cliquez pour voir quels articles.
    }
weavero-suggested-empty =
    { $state ->
        [hidden] Aucun article n’est mis de côté dans cette bibliothèque.
        [off] Les suggestions ont besoin des articles citants, désactivés dans les paramètres de Weavero.
        [noindex] La liste de vos articles n’est pas encore prête. Rouvrez cet onglet dans un instant.
        [noindex1] La liste de vos articles n’est pas encore prête.
        [failed] Un problème est survenu, aucune suggestion n’a pu être établie.
        [nopapers] Il n’y a ici aucun article sur lequel fonder des suggestions.
        [search] Aucune suggestion ne correspond à la recherche.
        [searchmany] Aucune suggestion ne correspond à la recherche. Les titres des { $count } premières ont été parcourus ; pour les autres, le premier auteur et l’année.
        [nolists] Aucune liste de références n’est encore connue pour ces articles. Les suggestions viennent des listes de références de leurs PDF, ou d’OpenAlex.
        [nodoi] Aucune liste de références n’est encore connue pour ces articles. OpenAlex ne peut pas être interrogé non plus : aucun n’a de DOI.
        [view] Aucune suggestion dans cette vue.
        [nolists1] La liste de références de cet article n’est pas encore connue. Les suggestions viennent de la liste de références de son PDF, ou d’OpenAlex.
        [nodoi1] La liste de références de cet article n’est pas encore connue. OpenAlex ne peut pas être interrogé non plus : l’article n’a pas de DOI.
        [own] Aucune suggestion en dehors des travaux que cet article cite ou qui le citent.
        [none1] Aucune suggestion : cet article ne mène à aucun travail absent de vos bibliothèques.
       *[none] Aucune suggestion : ces articles ne mènent à aucun travail absent de vos bibliothèques.
    }
weavero-suggested-legend-color =
    { $dot ->
        [green] À vous, avec PDF
        [blue] À vous, sans PDF
       *[ring] Suggéré
    }
weavero-suggested-legend =
    { $row ->
        [size] de vos articles y mènent
       *[distance] Plus près du centre : plus haut dans Meilleures correspondances
    }
weavero-suggested-legend-tip =
    { $row ->
        [size] L’aire du cercle d’un article suggéré suit le nombre de ces articles qui y mènent. Vos propres articles ont tous la même taille.
        [color] Les anneaux sont les articles suggérés, absents de vos bibliothèques. Les points pleins sont vos articles.
        [edge] Pour les tailles et l’ordre, tous les articles à partir desquels les suggestions sont faites comptent. La carte dessine au plus 60 de ceux qui mènent aux suggestions qu’elle montre : ceux qui mènent au plus grand nombre d’entre elles. Chacun est dans la direction des suggestions auxquelles il mène ; sa distance n’a pas de sens.
        [shown] Les premières dans l’ordre de Meilleures correspondances. Le curseur en montre plus ou moins, jusqu’à 600. Agrandissez la carte pour les distinguer et voir plus de noms. La liste les a toutes.
       *[distance] Pour les articles suggérés seulement : l’ordre de Meilleures correspondances, du centre vers l’extérieur. Vos propres articles sont autour, près de ceux auxquels ils mènent ; leur distance n’a pas de sens.
    }
weavero-suggested-legend-row =
    { $row ->
        [shown] Affichées
       *[edge] Bord
    }
# A sample circle that stands for every number up to this one.
weavero-suggested-legend-upto = jusqu’à { $count }
weavero-suggested-legend-edge =
    { $part ->
        [all] { $all ->
            [one] Votre article qui mène à ces suggestions, à côté de celles auxquelles il mène
           *[other] Vos { $all } articles qui mènent à ces suggestions, chacun à côté de celles auxquelles il mène
        }
       *[some] { $count } de vos { $all } articles qui mènent à ces suggestions, chacun à côté de celles auxquelles il mène
    }
# $why: “Cited by 229 of these papers”.
weavero-suggested-why-map =
    { $count ->
        [0] { $why }, aucun sur la carte
       *[other] { $why }, { $count } sur la carte
    }
weavero-suggested-middle =
    { $count ->
        [one] L’article à partir duquel les suggestions sont faites
       *[other] Les { $count } articles à partir desquels les suggestions sont faites
    }
weavero-suggested-leads =
    { $count ->
        [one] Mène à { $count } suggestion de la carte
       *[other] Mène à { $count } suggestions de la carte
    }

weavero-lo-tab-title = Vue d’ensemble
weavero-lo-menu-show =
    .label = Afficher la vue d’ensemble de la bibliothèque
weavero-lo-file =
    .label = Vue d’ensemble de la bibliothèque
weavero-lo-scope-tip = Choisir une bibliothèque ou une collection
weavero-lo-all-libs = Toutes les bibliothèques
weavero-lo-sub = Inclure les sous-collections
weavero-lo-gone = N’existe plus
weavero-lo-view-tip = Affichage
weavero-lo-arr-whole = Tout en vue
weavero-lo-arr-dense = Vue compacte
weavero-lo-lay-above = Articles en dessous
weavero-lo-lay-right = Articles à droite
weavero-lo-lay-left = Filtres à gauche
weavero-lo-place = Où sont les articles
weavero-lo-small-charts = Petits graphiques par année
weavero-lo-said = Chaque nombre compte des articles. Pour une personne, un livre compte une fois avec ses chapitres. Un clic dans un bloc recompte les autres.
weavero-lo-split-tip = Redimensionner la vue d’ensemble
weavero-lo-years = Années
weavero-lo-legend = Les couleurs des barres, chacune un filtre
weavero-lo-published = Publication
weavero-lo-added = Ajout
weavero-lo-modified = Modification
weavero-lo-no-date = Sans date
weavero-lo-before = Avant { $year }
weavero-lo-span-added = Ajout { $years }
weavero-lo-span-modified = Modification { $years }
weavero-lo-since = Depuis { $year }
weavero-lo-since-added = Ajout depuis { $year }
weavero-lo-since-modified = Modification depuis { $year }
weavero-lo-year-tip =
    { $n ->
        [one] { $years } : { $n } article publié
       *[other] { $years } : { $n } articles publiés
    }
weavero-lo-year-tip-added =
    { $n ->
        [one] { $years } : { $n } article ajouté
       *[other] { $years } : { $n } articles ajoutés
    }
weavero-lo-year-tip-modified =
    { $n ->
        [one] { $years } : { $n } article modifié
       *[other] { $years } : { $n } articles modifiés
    }
weavero-lo-year-tip-nopdf = { $n } sans PDF
weavero-lo-click-tip = Clic : seulement ceci. Clic sur un autre : les deux. Alt+clic : masquer. Glisser : une période.
weavero-lo-word-tip = « { $word } » figure dans { $n } des { $all } titres ajoutés en { $month }. Une indication, pas un classement. Clic : les articles ajoutés en { $year } avec ces mots.
weavero-lo-one-year = Tous ont été ajoutés en { $year }
weavero-lo-big =
    { $n ->
        [one] { $n } de ces articles a été modifié le { $day }
       *[other] { $n } de ces articles ont été modifiés le { $day }
    }
weavero-lo-aside = Mettre de côté
weavero-lo-aside-chip = Sans le { $day }
weavero-lo-au = Chercheurs
weavero-lo-jo = Revues
weavero-lo-co = Collections
weavero-lo-tag = Marqueurs
weavero-lo-find-au = Trouver un chercheur
weavero-lo-find-jo = Trouver une revue
weavero-lo-find-co = Trouver une collection
weavero-lo-find-tag = Trouver un marqueur
weavero-lo-found-none = Aucun résultat
weavero-lo-order-tip = Ordre
weavero-lo-by-n = Articles
weavero-lo-by-cited = Cités ici
weavero-lo-by-name = Nom
weavero-lo-cited-tip = Combien d’articles de cette bibliothèque citent ceux-ci, d’après les listes de références de leurs PDF
weavero-lo-pos-first = Premier auteur
weavero-lo-pos-last = Dernier auteur
weavero-lo-pos-both = Premier ou dernier auteur
weavero-lo-pos-not-first = Pas premier auteur
weavero-lo-pos-not-last = Pas dernier auteur
weavero-lo-pos-neither = Ni premier ni dernier auteur
weavero-lo-pos-short-first = Premier
weavero-lo-pos-short-last = Dernier
weavero-lo-more = +{ $n }
weavero-lo-less = Afficher moins
weavero-lo-n-of = { $n } sur { $all }
weavero-lo-row-tip =
    { $all ->
        [one] { $n } sur { $all } article dans { $library }
       *[other] { $n } sur { $all } articles dans { $library }
    }
weavero-lo-books-tip =
    { $books ->
        [one] { $chapters ->
            [one] { $books } livre, { $chapters } chapitre ; un livre compte une fois
           *[other] { $books } livre, { $chapters } chapitres ; un livre compte une fois
        }
       *[other] { $chapters ->
            [one] { $books } livres, { $chapters } chapitre ; un livre compte une fois
           *[other] { $books } livres, { $chapters } chapitres ; un livre compte une fois
        }
    }
weavero-lo-forms-tip = Aussi écrit : { $names }
weavero-lo-order-tip-tag = Ordre, et quels marqueurs
weavero-lo-tags-own = Manuels
weavero-lo-tags-auto = Automatiques
weavero-lo-tags-not-own = Pas manuels
weavero-lo-tags-not-auto = Pas automatiques
weavero-lo-tag-own = Marqueur manuel
weavero-lo-tag-auto = Marqueur automatique
weavero-lo-tag-tip = Manuel sur { $own }, automatique sur { $auto }
weavero-lo-tag-tip-all = Dans { $library } : manuel sur { $own }, automatique sur { $auto }
weavero-lo-tags-hidden = Le sélecteur de marqueurs de Zotero masque les marqueurs automatiques
weavero-lo-tags-none-own = Aucun marqueur manuel ici
weavero-lo-tags-none-auto = Aucun marqueur ici n’est seulement automatique
weavero-lo-tags-none-both = Les marqueurs manuels et automatiques sont tous exclus
weavero-lo-left-none-au = { $n } sans chercheur
weavero-lo-left-only = { $n } avec un seul auteur
weavero-lo-left-two = { $n } avec deux auteurs
weavero-lo-left-none-jo =
    { $n ->
        [one] { $n } article sans revue
       *[other] { $n } articles sans revue
    }
weavero-lo-left-pre = { $n } sur des serveurs de prépublications
weavero-lo-left-other = { $n } hors d’une revue
weavero-lo-left-none-co = { $n } dans aucune collection
weavero-lo-left-none-part = { $n } dans aucune de ses parties
weavero-lo-left-none-tag = { $n } sans marqueur
weavero-lo-left-more = Ce que cette liste laisse encore de côté
weavero-lo-pdf-yes = Avec PDF
weavero-lo-pdf-no = Sans PDF
weavero-lo-hint =
    { $what ->
        [with] Affichés avec les autres choix · cliquer à nouveau : retirer ceux-ci
       *[add] Clic : afficher aussi ceux-ci · Alt+clic : masquer ceux-ci
    }
weavero-lo-types = Types de document
weavero-lo-reviews = Articles de synthèse
weavero-lo-reviews-tip = Articles que leur titre présente comme une synthèse (« review »), ou parus dans une revue de synthèses. Zotero n’a pas de champ pour le dire.
weavero-lo-others = Autres
weavero-lo-others-tip = Articles de revue qui ne sont pas des synthèses : { $n }
weavero-lo-review = Synthèse
weavero-lo-why-title = Article de synthèse : son titre le dit
weavero-lo-why-journal = Article de synthèse : paru dans une revue de synthèses
weavero-lo-ann = Annotés
weavero-lo-ann-legend = Le second vert des barres
weavero-lo-n-ann = { $n } annotés
weavero-lo-todo = À compléter
weavero-lo-todo-doi = Sans DOI
weavero-lo-todo-year = Sans année
weavero-lo-todo-author = Sans créateur
weavero-lo-todo-journal = Sans revue
weavero-lo-todo-articles = Articles de revue seulement
weavero-lo-todo-files = Articles, articles de colloque, prépublications, chapitres de livre, thèses et rapports seulement
weavero-lo-todo-dated = Tous sauf les pages web et les logiciels
weavero-lo-todo-none = Il ne manque rien à ces articles
weavero-lo-search = Rechercher dans les articles
weavero-lo-papers =
    { $n ->
        [one] { $n } article
       *[other] { $n } articles
    }
weavero-lo-papers-of =
    { $all ->
        [one] { $n } sur { $all } article
       *[other] { $n } sur { $all } articles
    }
weavero-lo-clear-tip = Annuler tout ce qui est choisi
weavero-lo-chosen-more =
    { $n ->
        [one] { $n } autre choix
       *[other] { $n } autres choix
    }
weavero-lo-chip-first = { $name }, premier auteur
weavero-lo-chip-last = { $name }, dernier auteur
weavero-lo-chip-both = { $name }, premier ou dernier auteur
weavero-lo-chip-not-first = { $name }, pas premier auteur
weavero-lo-chip-not-last = { $name }, pas dernier auteur
weavero-lo-chip-neither = { $name }, ni premier ni dernier auteur
weavero-lo-col-cited = Cités ici
weavero-lo-all-papers = Tous les articles
weavero-lo-all-papers-tip = Affiche de nouveau tous les articles
weavero-lo-col-lacks = Manque
weavero-lo-lacks = Manque : { $what }
weavero-lo-lack-pdf = PDF
weavero-lo-lack-doi = DOI
weavero-lo-lack-year = Année
weavero-lo-lack-author = Créateur
weavero-lo-lack-journal = Revue
weavero-lo-no-title = [Sans titre]
weavero-lo-reading = Lecture de { $done } documents sur { $all }…
weavero-lo-updating = Mise à jour…
weavero-lo-failed = La bibliothèque n’a pas pu être lue
weavero-lo-again = Réessayer
weavero-lo-empty = Aucun article ici
weavero-lo-empty-lib = Cette bibliothèque n’a pas encore d’articles
weavero-lo-none = Aucun article ne correspond à tout cela
weavero-lo-nothing-au = Aucun chercheur ici
weavero-lo-nothing-jo = Aucune revue ici
weavero-lo-nothing-co = Aucune collection ici
weavero-lo-nothing-tag = Aucun marqueur ici
weavero-lo-facts = En bref
weavero-lo-facts-lib = toute la bibliothèque, quel que soit le choix
weavero-lo-facts-lib-short = toute la bibliothèque
weavero-lo-facts-coll = toute la collection, quel que soit le choix
weavero-lo-facts-coll-short = toute la collection
weavero-lo-facts-own = cette collection sans ses sous-collections, quel que soit le choix
weavero-lo-facts-own-short = cette collection seule
weavero-lo-facts-all = toutes les bibliothèques, quel que soit le choix
weavero-lo-facts-all-short = toutes les bibliothèques
weavero-lo-facts-hide = Masquer En bref
weavero-lo-facts-show = Afficher En bref
weavero-lo-facts-split = Redimensionner En bref
weavero-lo-facts-papers = Articles
weavero-lo-facts-contents = Contenu
weavero-lo-facts-contents-sum = chercheurs, revues, marqueurs
weavero-lo-facts-marks = Repères
weavero-lo-facts-marks-sum = le plus ancien, le plus cité, le dernier ajouté
weavero-lo-facts-topics = Thèmes ajoutés
weavero-lo-facts-topics-tip = Pour les mois où bien plus d’articles ont été ajoutés qu’avant et après : les mots qui ressortent de leurs titres. Le nombre : les articles ajoutés ce mois-là avec ces mots.
weavero-lo-topics-fewer = Afficher moins
weavero-lo-topic-in = { $month } : { $word }, { $n } articles sur { $all }
weavero-lo-fact-items = Documents
weavero-lo-fact-items-tip = La page compte un article une fois ; ses copies sont réunies
weavero-lo-fact-copies =
    { $n ->
        [one] { $t } doublon
       *[other] { $t } doublons
    }
weavero-lo-fact-copies-tip = Doublons : le même article plusieurs fois dans une bibliothèque, avec le même type de document. Une prépublication et son article ne sont pas des doublons.
weavero-lo-fact-half = moitié depuis { $year }
weavero-lo-fact-half-tip = { $year } est l’année médiane des articles datés
weavero-lo-fact-in = En { $year }
weavero-lo-fact-now =
    { $n ->
        [one] { $t } ajouté · { $past } en { $before }
       *[other] { $t } ajoutés · { $past } en { $before }
    }
weavero-lo-fact-pdf = PDF
weavero-lo-fact-pages =
    { $n ->
        [one] { $files ->
            [one] { $t } page dans { $f } fichier
           *[other] { $t } page dans { $f } fichiers
        }
       *[other] { $files ->
            [one] { $t } pages dans { $f } fichier
           *[other] { $t } pages dans { $f } fichiers
        }
    }
weavero-lo-fact-files =
    { $n ->
        [one] { $t } fichier
       *[other] { $t } fichiers
    }
weavero-lo-fact-no-pages =
    { $n ->
        [one] { $t } PDF sans nombre de pages dans Zotero
       *[other] { $t } PDF sans nombre de pages dans Zotero
    }
weavero-lo-fact-ann = Annotations
weavero-lo-fact-notes = Notes
weavero-lo-fact-on =
    { $n ->
        [one] { $t } dans { $p } article
       *[other] { $t } dans { $p } articles
    }
weavero-lo-fact-papers =
    { $n ->
        [one] { $t } article
       *[other] { $t } articles
    }
weavero-lo-fact-lacking = Incomplets
weavero-lo-fact-lacking-tip = Articles sans PDF, année, créateur, DOI ou revue alors que leur type de document devrait en avoir. Un livre sans DOI ou une présentation sans PDF n’est pas incomplet.
weavero-lo-fact-lacking-go = Affiche seulement ces articles, avec ce qui manque à chacun. « Tous les articles », au-dessus de la liste, les affiche tous de nouveau.
weavero-lo-fact-gone = Rétractés
weavero-lo-fact-gone-go = Quitte cette page : ouvre { $name } dans { $library }
weavero-lo-fact-show = Afficher
weavero-lo-fact-open = Ouvrir
weavero-lo-fact-open-tip = Ouvre la page Chercheurs
weavero-lo-fact-people-tip = Les graphies d’un même nom comptent une fois
weavero-lo-fact-kept = { $t } avec une page
weavero-lo-fact-top = { $n } au premier niveau
weavero-lo-fact-bare = { $t } de plus à ce niveau, sans article
weavero-lo-fact-bare-coll = dont { $t } sans article
weavero-lo-fact-inside = { $t } à l’intérieur
weavero-lo-fact-direct = { $t } directement dans cette collection
weavero-lo-fact-own =
    { $n ->
        [one] { $t } mis à la main
       *[other] { $t } mis à la main
    }
weavero-lo-fact-tags-tip = Les graphies d’un même marqueur comptent une fois
weavero-lo-fact-cites = Citations
weavero-lo-fact-cites-lib = { $t } entre ces articles
weavero-lo-fact-cites-coll = { $t } depuis cette bibliothèque
weavero-lo-fact-cites-tip = Combien de fois les articles de { $library } citent ceux-ci, comme dans « Cités ici »
weavero-lo-fact-oldest = Le plus ancien
weavero-lo-fact-cited = Le plus cité
weavero-lo-fact-cited-tip = Par les articles de { $library }, comme dans « Cités ici »
weavero-lo-fact-times =
    { $n ->
        [one] { $t } fois
       *[other] { $t } fois
    }
weavero-lo-fact-most = Le plus annoté
weavero-lo-fact-n-ann =
    { $n ->
        [one] { $t } annotation
       *[other] { $t } annotations
    }
weavero-lo-fact-newest = Dernier ajouté
weavero-lo-fact-month = Mois le plus actif
weavero-lo-fact-month-n =
    { $n ->
        [one] { $t } article ajouté
       *[other] { $t } articles ajoutés
    }
weavero-lo-fact-pick = Sélectionne cet article ; rien n’est filtré
weavero-lo-fact-away =
    { $n ->
        [0] Aucun article affiché
        [one] Pas l’article affiché
       *[other] Pas parmi les { $t } articles affichés
    }
weavero-lo-fact-away-close = Fermer
weavero-lo-ip-label = Article sélectionné
weavero-lo-ip-count =
    { $n ->
        [0] Aucun article dans cette vue
        [one] { $t } article dans cette vue
       *[other] { $t } articles dans cette vue
    }
weavero-lo-ip-selected =
    { $n ->
        [one] { $t } article sélectionné
       *[other] { $t } articles sélectionnés
    }
weavero-lo-fact-l-items =
    { $n ->
        [one] { $t } document
       *[other] { $t } documents
    }
weavero-lo-fact-l-years = publiés { $years }
weavero-lo-fact-l-now =
    { $n ->
        [one] { $t } ajouté en { $year }
       *[other] { $t } ajoutés en { $year }
    }
weavero-lo-fact-l-lacking =
    { $n ->
        [one] { $t } incomplet
       *[other] { $t } incomplets
    }
weavero-lo-fact-l-pages =
    { $n ->
        [one] { $t } page de PDF
       *[other] { $t } pages de PDF
    }
weavero-lo-fact-l-people =
    { $n ->
        [one] { $t } chercheur
       *[other] { $t } chercheurs
    }
weavero-lo-fact-l-journals =
    { $n ->
        [one] { $t } revue
       *[other] { $t } revues
    }
weavero-lo-fact-l-colls =
    { $n ->
        [one] { $t } collection
       *[other] { $t } collections
    }
weavero-lo-fact-l-tags =
    { $n ->
        [one] { $t } marqueur
       *[other] { $t } marqueurs
    }
