/* eslint max-len: 0 */
const _ = require('lodash');
// eslint-disable-next-line import/no-unresolved
const axios = require('axios').default;
const run = require('../helpers/run');

// Each test points radarr_url at its own fake host, so requests are answered
// from this table without touching the network.
const radarrResponses = {
  'http://radarr-jpn:7878': { movie: { imdbId: 'tt0000001', originalLanguage: { name: 'Japanese' } } },
  'http://radarr-nor:7878': { movie: { imdbId: 'tt0000002', originalLanguage: { name: 'Norwegian' } } },
};

axios.get = (url) => {
  const host = Object.keys(radarrResponses).find((h) => url.startsWith(`${h}/`));
  if (!host) {
    return Promise.reject(new Error(`Unexpected request: ${url}`));
  }
  return Promise.resolve({ data: radarrResponses[host] });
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
