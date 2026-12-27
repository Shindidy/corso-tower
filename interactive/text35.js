const LANG = 'en';
const TEXT = {
  en: {
    dir: 'ltr',
    name: 'Corso Tower',
    place: 'Downtown Jebel Ali, Dubai',
    interactive: 'Interactive', render: 'Render', wipe: 'Interactive to render',
    turn: 'Turn the building', drag: 'Drag to turn', tap: 'Tap a light to open the space', still: 'Slide to Interactive to turn it',
    inside: 'Step inside',
    type: 'type',
    stops: {
      lobby: 'Main lobby', gym: 'Residents’ gym', studio: 'Studio', one: 'One bedroom',
      two: 'Two bedroom', pool: 'Pool court', poolLobby: 'Pool lobby', play: 'Kids’ play area', lounge: 'Residents’ lounge', shopsWest: 'West shops', shopsSouth: 'South shops', shopsEast: 'East shops', large: 'Large two bedroom'
    },
    day: 'Day', night: 'Night', lamp: 'Lights', shut: 'Close',
    close: 'Back to the tower',
    sound: 'Sound', volume: 'Volume'
  },
  ar: null
};
const T = TEXT[LANG] || TEXT.en;
