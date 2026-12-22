/* eslint max-len: 0 */
const _ = require('lodash');
// eslint-disable-next-line import/no-unresolved
const axios = require('axios').default;
const run = require('../helpers/run');

// Each test points radarr_url/sonarr_url at its own fake host, so requests are
// answered from this table without touching the network.
const responses = {
  'http://radarr-jpn:7878/': { movie: { imdbId: 'tt0000001', originalLanguage: { name: 'Japanese' } } },
  'http://radarr-nor:7878/': { movie: { imdbId: 'tt0000002', originalLanguage: { name: 'Norwegian' } } },
  'http://radarr-gre:7878/': { movie: { imdbId: 'tt0000003', originalLanguage: { name: 'Greek' } } },
  // Sonarr v4 returns the original language
  'http://sonarr-v4:8989/': { series: { imdbId: 'tt0000010', originalLanguage: { name: 'Japanese' } } },
  'http://sonarr-heb:8989/': { series: { imdbId: 'tt0000012', originalLanguage: { name: 'Hebrew' } } },
  // Sonarr v4 returns English for languages it doesn't support
  'http://sonarr-tgl:8989/': { series: { imdbId: 'tt0000013', originalLanguage: { name: 'English' } } },
  // Sonarr v3 does not return it
  'http://sonarr-v3:8989/': { series: { imdbId: 'tt0000011' } },
  // TMDB disagrees with Sonarr v4 about tt0000010
  'https://api.themoviedb.org/3/find/tt0000010?': { movie_results: [], tv_results: [{ original_language: 'en' }] },
  'https://api.themoviedb.org/3/find/tt0000011?': { movie_results: [], tv_results: [{ original_language: 'ja' }] },
  'https://api.themoviedb.org/3/find/tt0000013?': { movie_results: [], tv_results: [{ original_language: 'tl' }] },
};

axios.get = (url) => {
  const prefix = Object.keys(responses).find((p) => url.startsWith(p));
  if (!prefix) {
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  }
  if (url.includes('api_key=&')) {
    return Promise.reject(new Error('Request failed with status code 401'));
  }
  return Promise.resolve({ data: responses[prefix] });
};

// sampleH264_2 audio streams: a:0 eng, a:1 eng, a:2 eng, a:3 fre, a:4 eng
const sampleWith = (modify) => {
  const file = _.cloneDeep(require('../sampleData/media/sampleH264_2.json'));
  if (modify) {
    modify(file.ffProbeData.streams);
  }
  return file;
};

const radarrInputs = (host) => ({
  radarr_api_key: 'key',
  radarr_url: host,
});

const sonarrInputs = (host) => ({
  priority: 'sonarr',
  sonarr_api_key: 'key',
  sonarr_url: host,
});

// Changes a:4 to the native language, so there is a native track to keep
const withNativeTrack = (language) => (streams) => {
  // eslint-disable-next-line no-param-reassign
  streams[5].tags.language = language;
};

const preset = (maps) => `, -map 0 ${maps} -c copy -max_muxing_queue_size 9999`;

const japaneseLog = 'Grabbed ID (tt0000001) from Radarr \nOriginal language: ja, Using code: jpn\n';

const tests = [
  {
    // Japanese film: the French track is removed
    input: {
      file: sampleWith(),
      librarySettings: {},
      inputs: radarrInputs('radarr-jpn:7878'),
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: preset('-map -0:a:3 '),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: `${japaneseLog}Keeping languages: Japanese, English, undefined\n☑Removing tracks with languages: French. \n\n`,
    },
  },
  {
    // A track with tags but no language tag still counts towards the audio index
    input: {
      file: sampleWith((streams) => {
        // eslint-disable-next-line no-param-reassign
        streams[2].tags = { title: 'Commentary' };
      }),
      librarySettings: {},
      inputs: radarrInputs('radarr-jpn:7878'),
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: preset('-map -0:a:3 '),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: `${japaneseLog}Keeping languages: Japanese, English, undefined\n☒No language tag found on audio track 1. Keeping it. \n☑Removing tracks with languages: French. \n\n`,
    },
  },
  {
    // A nob (Bokmål) track matches Norwegian from Radarr
    input: {
      file: sampleWith((streams) => {
        // eslint-disable-next-line no-param-reassign
        streams[4].tags.language = 'nob';
      }),
      librarySettings: {},
      inputs: radarrInputs('radarr-nor:7878'),
      otherArguments: {},
    },
    output: {
      processFile: false,
      preset: preset(''),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: 'Grabbed ID (tt0000002) from Radarr \nOriginal language: no, Using code: nor\nKeeping languages: Norwegian, English, undefined\n☒No audio tracks to be removed. \n',
    },
  },
  {
    // user_langs in ISO 639-2/T (fra) keeps the fre track
    input: {
      file: sampleWith(),
      librarySettings: {},
      inputs: {
        ...radarrInputs('radarr-jpn:7878'),
        user_langs: 'fra',
      },
      otherArguments: {},
    },
    output: {
      processFile: false,
      preset: preset(''),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: `${japaneseLog}Keeping languages: Japanese, French, English, undefined\n☒No audio tracks to be removed. \n`,
    },
  },
  {
    // An ell track matches gre, and a removed region tag (es-ES) is named in the log
    input: {
      file: sampleWith((streams) => {
        // eslint-disable-next-line no-param-reassign
        streams[4].tags.language = 'ell';
        // eslint-disable-next-line no-param-reassign
        streams[5].tags.language = 'es-ES';
      }),
      librarySettings: {},
      inputs: {
        ...radarrInputs('radarr-jpn:7878'),
        user_langs: 'gre',
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: preset('-map -0:a:4 '),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: `${japaneseLog}Keeping languages: Japanese, Greek (modern), English, undefined\n☑Removing tracks with languages: Spanish. \n\n`,
    },
  },
  {
    // 2-letter and region tags (en, en-US) match English
    input: {
      file: sampleWith((streams) => {
        // eslint-disable-next-line no-param-reassign
        streams[1].tags.language = 'en';
        // eslint-disable-next-line no-param-reassign
        streams[2].tags.language = 'en-US';
      }),
      librarySettings: {},
      inputs: radarrInputs('radarr-jpn:7878'),
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: preset('-map -0:a:3 '),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: `${japaneseLog}Keeping languages: Japanese, English, undefined\n☑Removing tracks with languages: French. \n\n`,
    },
  },
  {
    // Every audio track would be removed, so nothing is
    input: {
      file: sampleWith((streams) => {
        streams.forEach((stream) => {
          if (stream.codec_type === 'audio') {
            // eslint-disable-next-line no-param-reassign
            stream.tags.language = 'fre';
          }
        });
      }),
      librarySettings: {},
      inputs: radarrInputs('radarr-jpn:7878'),
      otherArguments: {},
    },
    output: {
      processFile: false,
      preset: preset('-map -0:a:0 -map -0:a:1 -map -0:a:2 -map -0:a:3 -map -0:a:4 '),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: `${japaneseLog}Keeping languages: Japanese, English, undefined\n☒Cancelling plugin otherwise all audio tracks would be removed. \n`,
    },
  },
  {
    // Sonarr v4 without a TMDB key uses Sonarr's original language
    input: {
      file: sampleWith(withNativeTrack('jpn')),
      librarySettings: {},
      inputs: sonarrInputs('sonarr-v4:8989'),
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: preset('-map -0:a:3 '),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: 'Grabbed ID (tt0000010) from Sonarr \nOriginal language: ja, Using code: jpn\nKeeping languages: Japanese, English, undefined\n☑Removing tracks with languages: French. \n\n',
    },
  },
  {
    // Sonarr v4 wins over TMDB when they disagree, so the Japanese track is kept
    input: {
      file: sampleWith(withNativeTrack('jpn')),
      librarySettings: {},
      inputs: {
        ...sonarrInputs('sonarr-v4:8989'),
        api_key: 'tmdb',
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: preset('-map -0:a:3 '),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: 'Grabbed ID (tt0000010) from Sonarr \nOriginal language: ja, Using code: jpn\nKeeping languages: Japanese, English, undefined\n☑Removing tracks with languages: French. \n\n',
    },
  },
  {
    // Sonarr v3 has no original language, so TMDB is used
    input: {
      file: sampleWith(withNativeTrack('jpn')),
      librarySettings: {},
      inputs: {
        ...sonarrInputs('sonarr-v3:8989'),
        api_key: 'tmdb',
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: preset('-map -0:a:3 '),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: 'Grabbed ID (tt0000011) from Sonarr \nOriginal language: ja, Using code: jpn\nKeeping languages: Japanese, English, undefined\n☑Removing tracks with languages: French. \n\n',
    },
  },
  {
    // Sonarr's Hebrew is Hebrew (modern) in the language package
    input: {
      file: sampleWith(withNativeTrack('heb')),
      librarySettings: {},
      inputs: sonarrInputs('sonarr-heb:8989'),
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: preset('-map -0:a:3 '),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: 'Grabbed ID (tt0000012) from Sonarr \nOriginal language: he, Using code: heb\nKeeping languages: Hebrew (modern), English, undefined\n☑Removing tracks with languages: French. \n\n',
    },
  },
  {
    // Radarr's Greek is Greek (modern) in the language package
    input: {
      file: sampleWith(withNativeTrack('gre')),
      librarySettings: {},
      inputs: radarrInputs('radarr-gre:7878'),
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: preset('-map -0:a:3 '),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: 'Grabbed ID (tt0000003) from Radarr \nOriginal language: el, Using code: gre\nKeeping languages: Greek (modern), English, undefined\n☑Removing tracks with languages: French. \n\n',
    },
  },
  {
    // Sonarr returns English for a Tagalog series, so TMDB's language is used
    input: {
      file: sampleWith(withNativeTrack('tgl')),
      librarySettings: {},
      inputs: {
        ...sonarrInputs('sonarr-tgl:8989'),
        api_key: 'tmdb',
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: preset('-map -0:a:3 '),
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: 'Grabbed ID (tt0000013) from Sonarr \nOriginal language: tl, Using code: tgl\nKeeping languages: Tagalog, English, undefined\n☑Removing tracks with languages: French. \n\n',
    },
  },
  {
    // No Radarr or Sonarr key: nothing to look up
    input: {
      file: sampleWith(),
      librarySettings: {},
      inputs: {},
      otherArguments: {},
    },
    output: {
      processFile: false,
      preset: ', -map 0 ',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: '☒Couldn\'t find the IMDB id of this file. Skipping. \n',
    },
  },
];

void run(tests);
