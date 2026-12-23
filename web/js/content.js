// V2 bilingual copy (FR first, EN second). Plain sentences, zero em dashes, zero invented facts.
import { getLang, fmtPct, fmtInt, tr } from './i18n.js';

export const COPY = {
  meta: {
    title: {
      fr: 'La révolution du 3 points · lincy',
      en: 'The 3-point revolution · lincy',
    },
    description: {
      fr: 'Trente saisons de tirs NBA sur un demi-terrain : comment le tir à 3 points a remplacé la mi-distance.',
      en: 'Thirty seasons of NBA shots on a half court: how the three-pointer replaced the mid-range shot.',
    },
  },
  skip: {
    fr: 'Aller au contenu',
    en: 'Skip to content',
  },
  header: {
    homeLabel: {
      fr: 'Retour au portfolio de lincy',
      en: 'Back to lincy portfolio',
    },
    langGroup: {
      fr: 'Langue',
      en: 'Language',
    },
    githubLabel: {
      fr: 'Code source sur GitHub',
      en: 'Source code on GitHub',
    },
    githubText: {
      fr: 'GitHub',
      en: 'GitHub',
    },
    themeToDark: {
      fr: 'Passer au thème sombre',
      en: 'Switch to dark theme',
    },
    themeToLight: {
      fr: 'Passer au thème clair',
      en: 'Switch to light theme',
    },
    themeDarkName: {
      fr: 'Noir',
      en: 'Dark',
    },
    themeLightName: {
      fr: 'Blanc',
      en: 'Light',
    },
  },
  groups: {
    close: { fr: 'Près du panier', en: 'Near the basket' },
    mid: { fr: 'Mi-distance', en: 'Mid-range' },
    three: { fr: '3 points', en: '3 points' },
  },
  story: {
    canvasLabel: {
      fr: 'Demi-terrain NBA illustrant l’évolution des tirs de 1997-98 à 2025-26',
      en: 'NBA half court showing how shot selection changed from 1997-98 to 2025-26',
    },
    barCaption: { fr: 'Sur 100 tirs tentés', en: 'Out of 100 shots' },
    open: {
      hint: { fr: 'Faites défiler', en: 'Scroll down' },
      title: {
        fr: 'La révolution du 3 points',
        en: 'The 3-point revolution',
      },
      body: {
        fr: 'En 1998, un tir sur six était un tir à 3 points. Aujourd’hui, c’est quatre sur dix.',
        en: 'In 1998, one shot in six was a three-pointer. Today, it’s four in ten.',
      },
    },
    rule: {
      title: {
        fr: 'Une ligne, deux valeurs',
        en: 'One line, two values',
      },
      body: {
        fr: 'Un panier marqué derrière cette ligne vaut 3 points. Devant la ligne, il en vaut 2.',
        en: 'A basket scored from behind this line is worth 3 points. From inside it, 2.',
      },
      labelHoop: {
        fr: 'Le panier',
        en: 'The hoop',
      },
      labelArc: {
        fr: 'Ligne des 3 points · 7,24 m',
        en: '3-point line · 23.75 ft',
      },
    },
    baseline: {
      title: {
        fr: 'En 1997-98, on tire de partout',
        en: 'In 1997-98, shots come from everywhere',
      },
      body: {
        fr: 'Plus une colonne est haute, plus les joueurs tirent de cet endroit. Entre le panier et la ligne, la mi-distance est encore très utilisée.',
        en: 'The taller the column, the more shots come from that spot. The mid-range, between the basket and the line, is still very popular.',
      },
    },
    shift: {
      body: {
        fr: 'Saison après saison, la mi-distance se vide et les tirs passent derrière la ligne. Près du panier, presque rien ne change.',
        en: 'Season after season, the mid-range empties out and shots move behind the line. Near the basket, almost nothing changes.',
      },
    },
    why: {
      title: {
        fr: 'Parce que ça rapporte plus',
        en: 'Because it pays more',
      },
      unit: {
        fr: 'points pour 100 tirs',
        en: 'points per 100 shots',
      },
    },
  },
  explore: {
    title: {
      fr: 'Explorez les 30 saisons',
      en: 'Explore all 30 seasons',
    },
    play: {
      fr: 'Lire les 30 saisons',
      en: 'Play all 30 seasons',
    },
    pause: {
      fr: 'Mettre en pause',
      en: 'Pause playback',
    },
    viewGroup: {
      fr: 'Angle de vue du terrain',
      en: 'Court camera view',
    },
    viewHero: { fr: '3D', en: '3D' },
    viewTop: { fr: 'Dessus', en: 'Top' },
    sliderLabel: {
      fr: 'Choisir une saison NBA sur le graphique',
      en: 'Select an NBA season on the chart',
    },
    canvasLabel: {
      fr: 'Demi-terrain NBA interactif pour la saison sélectionnée',
      en: 'Interactive NBA half court for the selected season',
    },
    shortLineNote: {
      fr: '1996-97 : ligne raccourcie à 6,71 m',
      en: '1996-97: shorter 22 ft line',
    },
    fallback2d: {
      fr: 'Vue de dessus (WebGL indisponible)',
      en: 'Top view (WebGL unavailable)',
    },
    loading: {
      fr: 'Chargement des données…',
      en: 'Loading shot data…',
    },
    error: {
      fr: 'Impossible de charger les données.',
      en: 'Could not load shot data.',
    },
    tooltip: {
      atRim: { fr: 'Au panier', en: 'At the rim' },
      attempts: { fr: 'Tirs', en: 'Attempts' },
      share: { fr: 'Part des tirs', en: 'Share of shots' },
      fg: { fr: 'Réussite', en: 'Made' },
    },
  },
  duel: {
    title: {
      fr: 'Comparer deux joueurs',
      en: 'Compare two players',
    },
    selectLeft: {
      fr: 'Choisir le premier joueur',
      en: 'Select first player',
    },
    selectRight: {
      fr: 'Choisir le second joueur',
      en: 'Select second player',
    },
    seasonsLabel: {
      fr: 'Saisons couvertes',
      en: 'Seasons covered',
    },
    missingEarlier: {
      fr: 'Les données débutent en 1996-97 : ses saisons précédentes sont absentes.',
      en: 'Data starts in 1996-97, so earlier seasons are missing.',
    },
    avgDist: {
      fr: 'Distance moyenne',
      en: 'Average distance',
    },
    shots: {
      fr: 'Tirs tentés',
      en: 'Shots attempted',
    },
    canvasLabel: {
      fr: 'Carte des tirs de',
      en: 'Shot map for',
    },
  },
  method: {
    title: {
      fr: 'Méthode',
      en: 'Method',
    },
    columnsLabel: {
      fr: 'Lecture des colonnes',
      en: 'Reading the columns',
    },
    columnsText: {
      fr: 'La hauteur de chaque colonne suit la racine carrée de sa part de tirs, sur une échelle fixe pour toutes les saisons et tous les joueurs. Les endroits sous 0,1 % des tirs ne sont pas dessinés. En vue de dessus, c’est la taille de l’hexagone qui augmente avec la part de tirs. Chaque colonne prend la couleur du type de tir le plus fréquent à cet endroit : près du panier (dans la raquette), à mi-distance (tout autre tir à 2 points) ou à 3 points.',
      en: 'Each column’s height follows the square root of its share of shots, on one fixed scale for every season and player. Spots under 0.1% of shots are not drawn. In top view, the hexagon’s size grows with the share instead. Each column takes the colour of the most common shot type there: near the basket (the painted area), mid-range (every other two-pointer), or three-pointer.',
    },
    rimLabel: {
      fr: 'Près du panier avant 2010',
      en: 'Near the basket before 2010',
    },
    rimText: {
      fr: 'Les colonnes à moins de 1,2 m du panier se partagent leurs tirs à égalité, car avant 2010 la NBA les enregistrait presque tous sur un seul point. Cela rend aussi les distances moyennes légèrement plus basses avant 2010.',
      en: 'Columns within 4 ft of the hoop share their shots equally, because before 2010 the NBA logged nearly all of them at one single point. This also makes average distances slightly low before 2010.',
    },
    seasonsLabel: {
      fr: 'Particularités des saisons',
      en: 'Season notes',
    },
    seasonsText: {
      fr: 'En 1996-97, la ligne des 3 points était rapprochée à 6,71 m partout (contre 7,24 m dans l’arc ensuite). Les saisons raccourcies par les lockouts ou le Covid comptent moins de matchs, d’où l’usage de parts plutôt que de totaux. Depuis 2025-26, les tirs manqués en fin de quart-temps ne sont plus comptés dans les tirs des joueurs.',
      en: 'In 1996-97, the three-point line was shortened to 22 ft everywhere (instead of 23.75 ft around the arc). Seasons shortened by lockouts or Covid have fewer games, so the page compares shares rather than totals. From 2025-26, missed end-of-quarter heaves no longer count as player shots.',
    },
    sourceLabel: {
      fr: 'Source et projet',
      en: 'Source and project',
    },
    sourceText: {
      fr: 'Données shufinskiy/nba_data issues de NBA.com, saisons régulières uniquement depuis 1996-97. Projet étudiant indépendant sans lien avec la NBA, réalisé avec des agents IA (Claude et Gemini) dirigés par Lincy.',
      en: 'shufinskiy/nba_data shot coordinates from NBA.com, regular season only since 1996-97. Independent student project with no link to the NBA, built with AI agents (Claude and Gemini) directed by Lincy.',
    },
    backPortfolio: {
      fr: 'Retour au portfolio',
      en: 'Back to portfolio',
    },
    viewCode: {
      fr: 'Voir le code sur GitHub',
      en: 'View code on GitHub',
    },
  },
};

export function computeWhyStats(season) {
  const mid = season?.groups?.mid;
  const three = season?.groups?.three;
  const midPts = mid && mid.a > 0 ? Math.round((mid.m / mid.a) * 200) : 0;
  const threePts = three && three.a > 0 ? Math.round((three.m / three.a) * 300) : 0;
  return { midPts, threePts };
}

export function buildWhyBody(season) {
  if (!season) return '';
  const { midPts, threePts } = computeWhyStats(season);
  if (getLang() === 'fr') {
    return `En ${season.id}, cent tirs à mi-distance rapportent ${fmtInt(midPts)} points. Cent tirs à 3 points en rapportent ${fmtInt(threePts)}.`;
  }
  return `In ${season.id}, a hundred mid-range shots yield ${fmtInt(midPts)} points. A hundred three-pointers yield ${fmtInt(threePts)}.`;
}

export function formatExploreAriaText(season) {
  if (!season || !season.shots) return '';
  const g = season.groups;
  const parts = [
    season.id,
    `${tr(COPY.groups.close)} ${fmtPct(g.close.a / season.shots, 1)}`,
    `${tr(COPY.groups.mid)} ${fmtPct(g.mid.a / season.shots, 1)}`,
    `${tr(COPY.groups.three)} ${fmtPct(g.three.a / season.shots, 1)}`,
  ];
  return parts.join(', ');
}
