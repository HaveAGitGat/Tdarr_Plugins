/* eslint max-len: 0 */
const _ = require('lodash');
const run = require('../helpers/run');

const tests = [
  {
    input: {
      file: _.cloneDeep(require('../sampleData/media/sampleH264_1.json')),
      librarySettings: {},
      inputs: {},
      otherArguments: {},
    },
    output: {
      processFile: false,
      preset: '',
      container: '.mp4',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: "☑File doesn't contain subtitle tracks which are unwanted or that require tagging.\n",
    },
  },
  {
    input: {
      file: _.cloneDeep(require('../sampleData/media/sampleH264_2.json')),
      librarySettings: {},
      inputs: {},
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: ', -map 0 -map -0:s:0  -c copy -max_muxing_queue_size 9999',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: true,
      infoLog: '☒Subtitle stream 0:s:0 has unwanted language tag fre, removing. \n',
    },
  },
  {
    // Spaces around the commas are ignored.
    input: {
      file: _.cloneDeep(require('../sampleData/media/sampleH264_2.json')),
      librarySettings: {},
      inputs: {
        language: 'eng, fre',
      },
      otherArguments: {},
    },
    output: {
      processFile: false,
      preset: '',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: "☑File doesn't contain subtitle tracks which are unwanted or that require tagging.\n",
    },
  },
  {
    // Entries are not case sensitive.
    input: {
      file: _.cloneDeep(require('../sampleData/media/sampleH264_2.json')),
      librarySettings: {},
      inputs: {
        language: 'ENG,FRE',
      },
      otherArguments: {},
    },
    output: {
      processFile: false,
      preset: '',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: "☑File doesn't contain subtitle tracks which are unwanted or that require tagging.\n",
    },
  },
  {
    // A value without any language is treated as not configured.
    input: {
      file: _.cloneDeep(require('../sampleData/media/sampleH264_2.json')),
      librarySettings: {},
      inputs: {
        language: ',',
      },
      otherArguments: {},
    },
    output: {
      processFile: false,
      preset: '',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: '☒Language/s to keep have not been configured, '
        + 'please configure required options. Skipping this plugin.  \n',
    },
  },
  {
    input: {
      file: (() => {
        const file = _.cloneDeep(require('../sampleData/media/sampleH264_2.json'));

        file.ffProbeData.streams[7] = _.cloneDeep(file.ffProbeData.streams[6]);
        file.ffProbeData.streams[6].tags.title = 'description';
        file.ffProbeData.streams[7].tags.language = 'und';
        return file;
      })(),
      librarySettings: {},
      inputs: {
        language: 'eng,und',
        commentary: 'true',
        tag_language: 'eng',
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: ', -map 0 -map -0:s:0 -map -0:s:0 -metadata:s:s:1 language=eng  -c copy -max_muxing_queue_size 9999',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: true,
      infoLog: '☒Subtitle stream 0:s:0 has unwanted language tag fre, removing. \n'
        + '☒Subtitle stream 0:s:0 detected as being descriptive, removing. \n'
        + '☒Subtitle stream 0:s:1 has no language, tagging as eng. \n',
    },
  },
  {
    // SDH track is preserved when the user opts out via sdh=false, even
    // with commentary removal enabled. Fix for issue #883.
    input: {
      file: (() => {
        const file = _.cloneDeep(require('../sampleData/media/sampleH264_2.json'));
        file.ffProbeData.streams[6].tags.language = 'eng';
        file.ffProbeData.streams[6].tags.title = 'English (SDH)';
        return file;
      })(),
      librarySettings: {},
      inputs: {
        language: 'eng',
        commentary: 'true',
        sdh: 'false',
        tag_language: '',
      },
      otherArguments: {},
    },
    output: {
      processFile: false,
      preset: '',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: "☑File doesn't contain subtitle tracks which are unwanted or that require tagging.\n",
    },
  },
  {
    // Default behaviour preserved: with commentary=true and sdh left at its
    // default (true), SDH-tagged tracks are still removed.
    input: {
      file: (() => {
        const file = _.cloneDeep(require('../sampleData/media/sampleH264_2.json'));
        file.ffProbeData.streams[6].tags.language = 'eng';
        file.ffProbeData.streams[6].tags.title = 'English (SDH)';
        return file;
      })(),
      librarySettings: {},
      inputs: {
        language: 'eng',
        commentary: 'true',
        tag_language: '',
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: ', -map 0 -map -0:s:0  -c copy -max_muxing_queue_size 9999',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: true,
      infoLog: '☒Subtitle stream 0:s:0 detected as SDH, removing. \n',
    },
  },
];

void run(tests);
