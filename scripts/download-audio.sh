#!/bin/bash
# Downloads bundled audio files for Nightune starter pack
# Run: npm run download-audio

set -e
mkdir -p assets/audio

echo "Downloading ambient sounds from Freesound..."

# Rain
curl -sL -o assets/audio/rain_storm.mp3 "https://cdn.freesound.org/previews/332/332496_392324-hq.mp3"
curl -sL -o assets/audio/rain_thunder_forest.mp3 "https://cdn.freesound.org/previews/728/728687_8407191-hq.mp3"
curl -sL -o assets/audio/rain_thunder_highveld.mp3 "https://cdn.freesound.org/previews/787/787923_5796720-hq.mp3"
curl -sL -o assets/audio/rain_inside_car.mp3 "https://cdn.freesound.org/previews/522/522902_1481531-hq.mp3"
curl -sL -o assets/audio/rain_rolling_thunder.mp3 "https://cdn.freesound.org/previews/616/616987_97550-hq.mp3"

# Ocean
curl -sL -o assets/audio/ocean_waves_closeup.mp3 "https://cdn.freesound.org/previews/681/681374_5752443-hq.mp3"
curl -sL -o assets/audio/ocean_waves_coast.mp3 "https://cdn.freesound.org/previews/803/803679_2520418-hq.mp3"
curl -sL -o assets/audio/ocean_wind.mp3 "https://cdn.freesound.org/previews/785/785224_11519060-hq.mp3"
curl -sL -o assets/audio/ocean_rocks.mp3 "https://cdn.freesound.org/previews/620/620213_13601611-hq.mp3"

# Forest
curl -sL -o assets/audio/forest_night_ambient.mp3 "https://cdn.freesound.org/previews/711/711207_15420122-hq.mp3"
curl -sL -o assets/audio/forest_night_river.mp3 "https://cdn.freesound.org/previews/658/658081_14090125-hq.mp3"
curl -sL -o assets/audio/forest_evening_woods.mp3 "https://cdn.freesound.org/previews/324/324409_1648170-hq.mp3"
curl -sL -o assets/audio/forest_cicadas.mp3 "https://cdn.freesound.org/previews/268/268962_2895986-hq.mp3"

# White Noise
curl -sL -o assets/audio/white_noise_pure.mp3 "https://cdn.freesound.org/previews/249/249313_4056007-hq.mp3"
curl -sL -o assets/audio/white_noise_vhs.mp3 "https://cdn.freesound.org/previews/719/719880_7597896-hq.mp3"
curl -sL -o assets/audio/white_noise_radio.mp3 "https://cdn.freesound.org/previews/345/345101_1256155-hq.mp3"

echo "Downloading audiobook chapters from LibriVox..."

# Fairy Tales (Andersen)
curl -sL -o assets/audio/story_little_mermaid.mp3 "https://archive.org/download/fairy_tales_2311_librivox/fairytales_03_andersen_64kb.mp3"
curl -sL -o assets/audio/story_thumbelina.mp3 "https://archive.org/download/fairy_tales_2311_librivox/fairytales_05_andersen_64kb.mp3"
curl -sL -o assets/audio/story_wild_swans.mp3 "https://archive.org/download/fairy_tales_2311_librivox/fairytales_04_andersen_64kb.mp3"

# Fables (Stevenson)
curl -sL -o assets/audio/story_sinking_ship.mp3 "https://archive.org/download/fables_2301_librivox/fables_02_stevenson_64kb.mp3"
curl -sL -o assets/audio/story_two_matches.mp3 "https://archive.org/download/fables_2301_librivox/fables_03_stevenson_64kb.mp3"

# Bedtime
curl -sL -o assets/audio/story_bedtime_poem.mp3 "https://archive.org/download/bedtime_1703.poem_librivox/bedtime_macdonald_bk_64kb.mp3"

echo "Done! Downloaded 22 audio files."
