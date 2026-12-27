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
    films: {
      lobby: 'Threads of light lead him in.',
      gym: 'It looked like any other day. It wasn’t.',
      studio2: 'The sun already knows the way in.',
      cups: 'Then, two cups.',
      living: 'And just like that, she runs the place.',
      pool: 'Every building is finished twice. Once by its builders. Once by its people.',
      lounge: 'You were only going to stay a minute.',
      birthday: 'Every year, one more candle.',
      bed: 'Master bedroom', bath: 'Bathroom', dining: 'Dining room', dusk: 'Living room, in the dark palette',
      poollobby: 'Pool lobby', poolmeet: 'Pool lobby', play: 'Kids’ play area',
      shopswest: 'West shops', shopssouth: 'South shops', shopseast4: 'East shops'
    },
    day: 'Day', night: 'Night', lamp: 'Lights', shut: 'Close',
    close: 'Back to the tower',
    sound: 'Sound', volume: 'Volume'
  },
  ar: null
};
const T = TEXT[LANG] || TEXT.en;
