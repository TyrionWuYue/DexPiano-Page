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

// One entry per hardware session. Keep the recordings in round order, starting at R00.
// Metrics and the slow-motion case study are optional and belong to this piece alone.
window.rlSessions = [
  {
    id: 'minute-waltz', piece: 'Minute Waltz',
    composer: 'Frédéric Chopin',
    videos: Array.from({length: 31}, (_, i) => `assets/waltz-rl/R${String(i).padStart(2, '0')}.mp4`),
    poster: 'assets/waltz-rl/poster.jpg',
    metrics: window.roundData,
    passageSeconds: 2,
    duration: 30,
    start: 24,
    study: {
      rounds: [0, 5, 30],
      text: 'A 65 ms release separates two strikes on F3 that once sounded as one.',
      video: 'assets/waltz-rl/two-strikes.mp4',
      poster: 'assets/waltz-rl/film.jpg',
      chapters: [
        {label: 'Play from start', at: 0},
        {label: 'First strike', at: 5.3},
        {label: 'Release', at: 8.1},
        {label: 'Final release', at: 11.4},
      ],
    },
  },
  {
    id: 'winter-wind', piece: 'Winter Wind', composer: 'Frédéric Chopin · Op. 25 No. 11',
    videos: Array.from({length: 6}, (_, i) => 'assets/winter-wind-rl/R0' + i + '.mp4'),
    poster: 'assets/winter-wind-rl/poster.jpg',
    metrics: window.winterWindData,
    passageSeconds: 2,
    duration: 60,
    start: 38,
    study: {
      rounds: [0, 2, 5],
      text: 'The right hand hits one, then two, then all three notes in a 0.2 s passage.',
      video: 'assets/winter-wind-rl/right-hand.mp4',
      poster: 'assets/winter-wind-rl/film.jpg',
      chapters: [
        {label: 'Play from start', at: 0},
        {label: 'G5', at: 5.1},
        {label: 'A6', at: 7.1},
        {label: 'C6', at: 9.2},
      ],
    },
  },
];
