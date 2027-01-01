// These line recordings include sustain rendered from the same take's policy output.
const renderedSustain = new Set([
  'Rondo', 'FurElise', 'Impromptu', 'Spring', 'Waltz2', 'Reverie', 'Ballade', 'Sonata',
  'Gymnopedie', 'WinterWind', 'Nocturne', 'Reflets', 'Moonlight2', 'Prelude28_4', 'Consolation',
]);

// Source folder, title, credit, work, excerpt start in seconds, optional partial recording flag and badge.
window.repertoire = [
  ['MinuteWaltz', 'Minute Waltz', 'Frédéric Chopin', 'Op. 64 No. 1', 0.133],
  ['Rondo', 'Rondo alla turca', 'Wolfgang Amadeus Mozart', 'K. 331 · III', 41.133],
  ['FurElise', 'Für Elise', 'Ludwig van Beethoven', 'WoO 59', 0.9, false, 'Zero-shot'],
  ['Lawrence', 'Merry Christmas, Mr. Lawrence', 'Ryuichi Sakamoto', '', 35.067],
  ['Impromptu', 'Fantaisie-Impromptu', 'Frédéric Chopin', 'Op. 66', 266.5],
  ['Spring', 'Spring', 'Antonio Vivaldi', 'The Four Seasons', 41.5],
  ['PianiCast_Summer', 'Summer', 'Joe Hisaishi', '', 32.867],
  ['Waltz2', 'Waltz in C-sharp minor', 'Frédéric Chopin', 'Op. 64 No. 2', 28.9],
  ['PianiCast_PreludeBWV846', 'Prelude in C major', 'Johann Sebastian Bach', 'BWV 846', 0.8],
  ['Reverie', 'Rêverie', 'Claude Debussy', '', 220.4],
  ['PianiCast_GameOfThrones', 'Game of Thrones', 'Ramin Djawadi', 'Main theme', 1.1],
  ['Ballade', 'Ballade No. 1 in G minor', 'Frédéric Chopin', 'Op. 23', 47.267],
  ['Sonata', 'Piano Sonata No. 16', 'Wolfgang Amadeus Mozart', 'K. 545 · I', 134.267],
  ['Gymnopedie', 'Gymnopédie No. 1', 'Erik Satie', '', 149.067],
  ['PianiCast_LuvLetter', 'Luv Letter', 'DJ Okawari', '', 85.267],
  ['WinterWind', 'Winter Wind', 'Frédéric Chopin', 'Étude, Op. 25 No. 11', 153.267],
  ['TraumPiano_Intermezzo', 'Intermezzo in A major', 'Johannes Brahms', 'Op. 118 No. 2', 116.333],
  ['PianiCast_Concerto1', 'Piano Concerto No. 1', 'Pyotr Ilyich Tchaikovsky', 'Opening', 28.1],
  ['Nocturne', 'Nocturne in C-sharp minor', 'Frédéric Chopin', 'No. 20', 71.067, true],
  ['PianiCast_GracefulGhost', 'Graceful Ghost', 'William Bolcom', 'George Winston version', 20.733],
  ['Reflets', 'Reflets dans l’eau', 'Claude Debussy', 'Images, Book I', 188.867],
  ['Moonlight2', 'Moonlight Sonata', 'Ludwig van Beethoven', 'Op. 27 No. 2 · II', 69.8],
  ['PianiCast_BachGMinor', 'Bach in G minor', 'Luo Ni', '', 1.067],
  ['Prelude28_4', 'Prelude in E minor', 'Frédéric Chopin', 'Op. 28 No. 4', 2.267],
  ['Consolation', 'Consolation No. 3', 'Franz Liszt', '', 95.067],
  ['PianiCast_Adeline', 'Ballade pour Adeline', 'Paul de Senneville', '', 0.0, true],
  ['PianiCast_WaltzAMinor', 'Waltz in A minor', 'Frédéric Chopin', 'B. 150', 72.267],
  ['Kassia_Schubert_Moment_Musicaux_No_3', 'Moment musical No. 3', 'Franz Schubert', 'D. 780 · Op. 94 No. 3', 102.6, false, 'Zero-shot'],
  ['Kassia_Pachelbel_Canon_in_D', 'Canon in D', 'Johann Pachelbel', '', 30.2, true, 'Zero-shot'],
  ['Kassia_Petzold_Minuet_No_2_in_G_Minor', 'Minuet in G minor', 'Christian Petzold', 'BWV Anh. 115', 30.3, false, 'Zero-shot'],
  ['Kassia_SaintSaens_The_Swan', 'The Swan', 'Camille Saint-Saëns', 'The Carnival of the Animals', 105.733, false, 'Zero-shot'],
].map(([source, title, credit, label, start, partial = false, badge = '']) => {
  const file = source.replace(/^(PianiCast|TraumPiano)_/, '').toLowerCase();
  return {
    title, credit, label, start, partial, badge,
    sustain: renderedSustain.has(source),
    video: `assets/repertoire/${file}.mp4`,
    poster: `assets/repertoire/${file}.jpg`,
  };
});

// Scores cover every update. Only the listed checkpoints have a camera replay.
function hardwareSession(folder, data, checkpoints, options) {
  const root = 'assets/' + folder + '/';
  const opening = [0,checkpoints.at(-1)].map(n =>
    root + 'R' + String(n).padStart(2, '0') + '-start');
  return {
    ...options, checkpoints, passageSeconds: 2,
    opening: {
      videos: opening.map(path => path + '.mp4'),
      posters: opening.map(path => path + '.webp'),
      origin: options.openingPTS ?? options.start,
    },
    videos: checkpoints.map(n => root + 'R' + String(n).padStart(2, '0') + '.mp4'),
    poster: root + 'poster.jpg',
    lights: root + 'lights.png?per-round',
    history: data.rounds.map(round => round.f1),
    metrics: {
      rounds: checkpoints.map(n => data.rounds[n]),
      segments: data.segments.map(row => checkpoints.map(n => row[n])),
    },
    study: { ...options.study, poster: root + 'film.jpg', video: root + options.study.video },
  };
}

window.rlSessions = [
  hardwareSession('winter-wind-rl', window.winterWindData, [0, 1, 2, 3, 4, 5], {
    id: 'winter-wind', piece: 'Winter Wind', duration: 60, start: 38,
    study: { video: 'right-hand.mp4', length: '0:16', caption: 'Right hand · 3 notes in 0.2 s' },
    camera: {
      width: 1536, height: 312, fps: 30, offset: 0, first: 15, last: 80,
      back: 82, front: 255, blackTop: 140, halfWidth: 10.5,
      whiteBack: [978, 38.1, .032], whiteFront: [1004, 43.35, .046],
      blackBack: [1524, 1475, 1400, 1355, 1308, 1236, 1187, 1114, 1068, 1022, 951, 904, 835, 789, 744, 674, 626, 557, 511, 465, 396, 347, 278, 231, 186, 118, 73],
      blackFront: [1578, 1525, 1451, 1400, 1350, 1273, 1221, 1143, 1092, 1043, 968, 915, 839, 790, 741, 663, 614, 536, 488, 438, 362, 313, 237, 189, 141, 67, 17],
    },
  }),
  hardwareSession('waltz-rl', window.roundData, [0, 5, 10, 15, 20, 25, 30], {
    id: 'minute-waltz', piece: 'Minute Waltz', duration: 30, start: 24,
    // First source frame on or after 24 s: 16 ms edit offset + frame 1438 at 59.94 fps.
    openingPTS: .016 + 1438 * 1001 / 60000,
    study: { video: 'two-strikes.mp4', length: '0:18', caption: 'F3 · 65 ms release' },
    camera: {
      width: 1140, height: 276, fps: 60, offset: -.017, first: 21, last: 69,
      back: 44, front: 229, blackTop: 103, halfWidth: 8,
      whiteBack: [663, 28.4, .022], whiteFront: [672, 32.7, .028],
      blackBack: [974, 939, 903, 850, 814, 763, 728, 693, 639, 604, 551, 518, 483, 431, 397, 347, 313, 280, 224, 189, 137],
      blackFront: [1003, 965, 928, 872, 834, 776, 738, 701, 643, 604, 546, 510, 472, 417, 380, 325, 288, 249, 190, 152, 96],
    },
  }),
];
