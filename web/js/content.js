// All French and English strings in one module. Plain sentences, no em dashes, no invented facts.
import { fmtPct, fmtInt, fmtDist, getLang } from './i18n.js';

export const COPY = {
  meta: {
    title: {
      fr: 'La révolution du 3 points · lincy',
      en: 'The three-point revolution · lincy',
    },
    description: {
      fr: 'Trente saisons de tirs NBA sur un demi-terrain en 3D : comment le tir à 3 points a pris le dessus.',
      en: 'Thirty seasons of NBA shots on a 3D half court: how the three-pointer took over.',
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
  stage: {
    title: {
      fr: 'La révolution du 3 points',
      en: 'The three-point revolution',
    },
    subtitle: {
      fr: 'Trente saisons de tirs NBA sur un demi-terrain. La hauteur montre où les joueurs tirent, l\u2019orange indique les tirs à 3 points.',
      en: 'Thirty seasons of NBA shots on a half court. Column height shows where shots are taken; orange marks three-pointers.',
    },
    shareUnit: {
      fr: 'des tirs à 3 points',
      en: 'of all shots from three',
    },
    shortLineBadge: {
      fr: 'ligne rapprochée à 6,71 m',
      en: 'shorter 22 ft line',
    },
    play: {
      fr: 'Lire les 30 saisons',
      en: 'Play all 30 seasons',
    },
    pause: {
      fr: 'Mettre en pause',
      en: 'Pause playback',
    },
    sliderLabel: {
      fr: 'Choisir une saison NBA',
      en: 'Select an NBA season',
    },
    viewGroup: {
      fr: 'Angle de vue du terrain',
      en: 'Court camera view',
    },
    viewHero: {
      fr: '3D',
      en: '3D',
    },
    viewTop: {
      fr: 'Dessus',
      en: 'Top',
    },
    canvasLabel: {
      fr: 'Demi-terrain NBA montrant la répartition des tirs pour la saison sélectionnée',
      en: 'NBA half court showing shot distribution for the selected season',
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
      fr: 'Impossible de charger les données des saisons.',
      en: 'Could not load season data.',
    },
    tooltip: {
      distance: { fr: 'Distance', en: 'Distance' },
      atRim: { fr: 'Au panier', en: 'At the rim' },
      attempts: { fr: 'Tirs', en: 'Attempts' },
      share: { fr: 'Part de la saison', en: 'Season share' },
      fg: { fr: 'Réussite', en: 'Made' },
      threeTag: { fr: '3 points', en: '3-pointer' },
      twoTag: { fr: '2 points', en: '2-pointer' },
    },
  },
  zones: {
    title: {
      fr: 'Où sont passés les tirs',
      en: 'Where the shots went',
    },
    chartLabel: {
      fr: 'Part des tirs NBA par zone sur trente saisons. Utilisez les flèches gauche et droite pour parcourir les saisons.',
      en: 'Share of NBA shots by court zone over thirty seasons. Use left and right arrow keys to inspect seasons.',
    },
    series: {
      three: { fr: '3 points', en: '3 points' },
      mid: { fr: 'Mi-distance', en: 'Mid-range' },
      rim: { fr: 'Au cercle', en: 'At the rim' },
      paint: { fr: 'Raquette', en: 'Short paint' },
    },
  },
  duel: {
    title: {
      fr: 'Duel',
      en: 'Head to head',
    },
    subtitle: {
      fr: 'Deux joueurs affichés sur le même demi-terrain et la même échelle. Les données débutent en 1996-97.',
      en: 'Two players shown on the same half court and the same scale. Data begins in 1996-97.',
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
      fr: 'Les données commencent en 1996-97 : les saisons précédentes ne figurent pas dans ce jeu.',
      en: 'Data begins in 1996-97, so earlier seasons are missing from this dataset.',
    },
    stats: {
      pct3: { fr: 'Part de 3 points', en: 'Three-point share' },
      avgDist: { fr: 'Distance moyenne', en: 'Average distance' },
      fg: { fr: 'Réussite aux tirs', en: 'Field goal rate' },
      shots: { fr: 'Tirs tentés', en: 'Shots attempted' },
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
    sourceLabel: { fr: 'Source', en: 'Source' },
    sourceText: {
      fr: 'Jeu de données shufinskiy/nba_data, issu des coordonnées de tirs de NBA.com. Saisons régulières uniquement, depuis 1996-97. Les saisons raccourcies par les lockouts ou le Covid comptent moins de matchs, d\u2019où la comparaison en parts plutôt qu\u2019en totaux.',
      en: 'shufinskiy/nba_data dataset, built from NBA.com shot coordinates. Regular season games only, starting in 1996-97. Seasons shortened by lockouts or Covid have fewer games, which is why the page compares shares rather than totals.',
    },
    scaleLabel: { fr: 'Échelle et panier', en: 'Scale and rim' },
    scaleText: {
      fr: 'La hauteur de chaque colonne suit la racine carrée de sa part de tirs, sur une échelle fixe pour toutes les saisons et tous les joueurs. Les zones peu utilisées ont aussi des colonnes plus fines : en vue de dessus, l\u2019hexagone grandit avec la part de tirs et atteint sa taille maximale à 0,3 %. Les colonnes à moins de 1,2 m du panier se partagent leurs tirs à égalité, car avant 2010 la NBA les enregistrait presque tous sur un seul point. Les distances moyennes de ces années-là sont donc un peu sous-estimées.',
      en: 'Each column\u2019s height follows the square root of its share of shots, on one fixed scale across every season and player. Rarely used spots also get thinner columns: in the top view, the hexagon grows with the share of shots and reaches full size at 0.3%. Columns within 4 ft of the hoop share their shots equally, because before 2010 the NBA logged nearly all of them at one single point. Average distances from those years are therefore slightly too low.',
    },
    shortLineLabel: { fr: 'Règles de mesure', en: 'Rule changes' },
    shortLineText: {
      fr: 'En 1996-97, la ligne des 3 points était rapprochée à 6,71 m partout (contre 7,24 m dans l\u2019arc ensuite), ce qui explique sa barre plus haute que 1997-98. Depuis 2025-26, les tirs désespérés manqués en fin de quart-temps ne sont plus comptés dans les tirs des joueurs.',
      en: 'In 1996-97, the three-point line was shortened to 22 ft everywhere (instead of 23.75 ft around the arc), which is why that bar sits higher than 1997-98. From 2025-26 on, missed end-of-quarter heaves no longer count as player shots.',
    },
    creditLabel: { fr: 'Projet', en: 'Project' },
    creditText: {
      fr: 'Projet étudiant indépendant sans lien avec la NBA, conçu et dirigé par Lincy avec des agents IA (Claude et Gemini).',
      en: 'Independent student project with no affiliation with the NBA, directed by Lincy with AI agents (Claude and Gemini).',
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

export function formatSliderValueText(season) {
  if (!season) return '';
  const pct = fmtPct(season.pct3, 1);
  if (getLang() === 'fr') {
    return `${season.id}, ${pct} de tirs à 3 points`;
  }
  return `${season.id}, ${pct} three-point share`;
}

export function formatSeasonMeta(season) {
  if (!season) return '';
  const shots = fmtInt(season.shots);
  const dist = fmtDist(season.avgDist, 1);
  if (getLang() === 'fr') {
    return `${shots} tirs · distance moyenne ${dist}`;
  }
  return `${shots} shots · average distance ${dist}`;
}

export function buildZonesSummary(seasons) {
  if (!seasons || seasons.length < 2) return '';
  const base = seasons.find((s) => !s.shortLine) || seasons[0];
  const last = seasons[seasons.length - 1];

  const share = (s, key) => {
    if (!s.shots) return 0;
    if (s.groups && typeof s.groups[key] === 'number') {
      return s.groups[key] / s.shots;
    }
    if (key === 'three') return s.pct3;
    return (s.zones?.[key]?.a || 0) / s.shots;
  };

  const threeFrom = fmtPct(share(base, 'three'), 1);
  const threeTo = fmtPct(share(last, 'three'), 1);
  const midFrom = fmtPct(share(base, 'mid'), 1);
  const midTo = fmtPct(share(last, 'mid'), 1);
  const closeLast = fmtPct(share(last, 'rim') + share(last, 'paint'), 1);
  const closeBase = fmtPct(share(base, 'rim') + share(base, 'paint'), 1);

  if (getLang() === 'fr') {
    return `Entre ${base.id} et ${last.id}, la part des tirs à 3 points est passée de ${threeFrom} à ${threeTo}. Sur la même période, les tirs à mi-distance (entre la raquette et la ligne des 3 points) ont reculé de ${midFrom} à ${midTo}. Les tirs près du panier (au cercle et dans la raquette) représentent toujours ${closeLast} du jeu, contre ${closeBase} en ${base.id}.`;
  }
  return `From ${base.id} to ${last.id}, three-pointers grew from ${threeFrom} to ${threeTo} of all shots. Over the same span, mid-range shots (between the paint and the three-point line) fell from ${midFrom} to ${midTo}. Shots near the basket (at the rim and in the short paint) still make up ${closeLast} of attempts, compared with ${closeBase} in ${base.id}.`;
}
