// Playlist order is playback order. Each clip plays to its actual end.
window.repertoire = [1, 2, 3].map(n => ({
  title: 'Minute Waltz',
  credit: 'Frédéric Chopin · Op. 64 No. 1',
  label: ['0:00 – 0:30', '0:30 – 1:00', '1:00 – 1:30'][n - 1],
  video: `assets/repertoire/passage-${n}.mp4`,
  poster: `assets/repertoire/passage-${n}.jpg`,
}));

// One entry per hardware session. Keep the recordings in round order, starting at R00.
// Metrics and the slow-motion case study are optional and belong to this piece alone.
window.rlSessions = [
  {
    piece: 'Minute Waltz',
    composer: 'Frédéric Chopin',
    videos: Array.from({length: 31}, (_, i) => `assets/waltz-rl/R${String(i).padStart(2, '0')}.mp4`),
    poster: 'assets/waltz-rl/poster.jpg',
    metrics: window.roundData,
    passageSeconds: 2,
    duration: 30,
    start: 24,
    study: {
      text: 'In round 00, the robot holds F3 across two notes in Minute Waltz. By round 30, it releases the key for 65 ms before striking it again.',
      video: 'assets/waltz-rl/two-strikes.mp4',
      poster: 'assets/waltz-rl/film.jpg',
      caption: 'At 0:25 in round 00, the robot also hits F♯3 by mistake. By round 05, the piano registers a 20 ms gap between the two F3 strikes. The close-ups show the same passage at 0.1× with freeze frames. The original audio plays at normal speed.',
      chapters: [
        {label: 'Play from start', at: 0},
        {label: 'First strike', at: 5.3},
        {label: 'Release', at: 8.1},
        {label: 'Final release', at: 11.4},
      ],
    },
  },
];
