// Music genres for The Café's song suggestions (Yolanda, 2026-12-03): wide and deep, not generic.
// Grouped into families so a writer can find what she loves; she can add her own too.

export const GENRE_FAMILIES: { family: string; genres: string[] }[] = [
  { family: 'Jazz', genres: ['Bebop', 'Cool Jazz', 'Hard Bop', 'Modal Jazz', 'Spiritual Jazz', 'Soul Jazz', 'Vocal Jazz', 'Jazz Piano Trio', 'Chamber Jazz', 'Jazz Fusion', 'Smooth Jazz', 'Gypsy Jazz', 'Latin Jazz', 'Afro-Cuban Jazz', 'Ethio-Jazz', 'Nu Jazz', 'Big Band and Swing', 'Dixieland', 'Free Jazz'] },
  { family: 'Blues', genres: ['Delta Blues', 'Chicago Blues', 'Piedmont Blues', 'Texas Blues', 'Jump Blues', 'Soul Blues', 'Electric Blues', 'Desert Blues'] },
  { family: 'Soul, R&B and Funk', genres: ['Motown', 'Philly Soul', 'Southern Soul', 'Northern Soul', 'Quiet Storm', 'Neo-Soul', 'Classic R&B', 'Contemporary R&B', 'Alternative R&B', 'New Jack Swing', 'Funk', 'P-Funk', 'Disco', 'Boogie', 'Go-Go'] },
  { family: 'Gospel and Sacred', genres: ['Traditional Gospel', 'Contemporary Gospel', 'Gospel Choir', 'Gospel Quartet', 'Negro Spirituals', 'Hymns', 'Praise and Worship', 'Southern Gospel', 'Sacred Harp', 'Gregorian Chant', 'Sacred Choral'] },
  { family: 'Hip-Hop', genres: ['Boom Bap', 'Jazz Rap', 'Conscious Hip-Hop', 'Golden Age Hip-Hop', 'Lo-Fi Hip-Hop', 'Instrumental Hip-Hop', 'Southern Hip-Hop', 'Chopped and Screwed', 'Trap', 'West Coast G-Funk', 'Afro-Futurist Hip-Hop'] },
  { family: 'Classical', genres: ['Baroque', 'Classical Era', 'Romantic Era', 'Romantic Piano', 'Impressionist', 'Art Song', 'Opera', 'String Quartets', 'Solo Cello', 'Solo Guitar', 'Early Music', 'Minimalism', 'Neoclassical', 'Contemporary Classical', 'Modern Choral'] },
  { family: 'Film, Stage and Game Scores', genres: ['Orchestral Film Score', 'Noir Score', 'Western Score', 'Epic Fantasy Score', 'Suspense Score', 'Romantic Drama Score', 'Period Drama Score', 'Animation Score', 'Video Game Score', 'Musical Theater', 'Cabaret'] },
  { family: 'Ambient and Electronic', genres: ['Ambient', 'Dark Ambient', 'Drone', 'Downtempo', 'Trip-Hop', 'Chillwave', 'Synthwave', 'Vaporwave', 'IDM', 'Deep House', 'Soulful House', 'Detroit Techno', 'Drum and Bass', 'Liquid Drum and Bass', 'UK Garage', 'Footwork', 'Electronica', 'Glitch'] },
  { family: 'Rock and Indie', genres: ['Classic Rock', 'Soft Rock', 'Folk Rock', 'Southern Rock', 'Psychedelic Rock', 'Progressive Rock', 'Post-Rock', 'Math Rock', 'Shoegaze', 'Dream Pop', 'Indie Rock', 'Indie Folk', 'Slowcore', 'Post-Punk', 'Grunge', 'Garage Rock', 'Art Rock', 'Gothic Rock'] },
  { family: 'Pop', genres: ['Classic Pop', 'Sophisti-Pop', 'Synth-Pop', 'Chamber Pop', 'Baroque Pop', 'Art Pop', 'Bedroom Pop', 'Yacht Rock', 'City Pop', 'K-Pop', 'J-Pop', 'Europop'] },
  { family: 'Country and Folk', genres: ['Classic Country', 'Outlaw Country', 'Honky-Tonk', 'Bluegrass', 'Appalachian Folk', 'Americana', 'Alt-Country', 'Western Swing', 'Cajun', 'Zydeco', 'Celtic', 'British Folk', 'Singer-Songwriter'] },
  { family: 'Africa', genres: ['Afrobeat', 'Afrobeats', 'Highlife', 'Juju', 'Amapiano', 'Kwaito', 'Mbaqanga', 'Soukous', 'Rumba Congolaise', 'Mbalax', 'Gnawa', 'Malian Kora', 'Ethiopian Groove', 'Bongo Flava'] },
  { family: 'Caribbean', genres: ['Roots Reggae', 'Lovers Rock', 'Dub', 'Ska', 'Rocksteady', 'Dancehall', 'Calypso', 'Soca', 'Steelpan', 'Kompa', 'Zouk', 'Bachata', 'Merengue'] },
  { family: 'Latin America', genres: ['Bossa Nova', 'Samba', 'MPB', 'Tropicália', 'Choro', 'Forró', 'Tango', 'Nuevo Tango', 'Bolero', 'Son Cubano', 'Salsa', 'Mambo', 'Cumbia', 'Nueva Canción', 'Mariachi', 'Ranchera', 'Andean Folk'] },
  { family: 'Europe and the Mediterranean', genres: ['Fado', 'Flamenco', 'Chanson', 'Italian Canzone', 'Rebetiko', 'Klezmer', 'Balkan Brass', 'Nordic Folk', 'Celtic Harp', 'French Musette'] },
  { family: 'Middle East, Asia and Pacific', genres: ['Arabic Classical', 'Oud', 'Qawwali', 'Sufi Devotional', 'Hindustani Classical', 'Carnatic', 'Ghazal', 'Bollywood', 'Gamelan', 'Japanese Koto', 'Chinese Guzheng', 'Enka', 'Hawaiian Slack Key', 'Mongolian Throat Singing'] },
  { family: 'Spoken, Sound and Other', genres: ['New Age', 'Meditation', 'Nature Recordings', 'Music Box and Lullaby', 'Solo Piano', 'Acoustic Guitar Instrumental', 'Harp', 'Brass Band', 'Marching Band', 'Barbershop', 'Doo-Wop', 'Rockabilly', 'Exotica', 'Easy Listening', 'Lounge'] },
];

export const ALL_GENRES = GENRE_FAMILIES.flatMap((f) => f.genres);
