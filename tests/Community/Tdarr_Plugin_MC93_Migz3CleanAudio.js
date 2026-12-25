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
      infoLog: "☑File doesn't contain audio tracks which are unwanted or that require tagging.\n",
    },
  },
  {
    input: {
      file: _.cloneDeep(require('../sampleData/media/sampleH264_2.json')),
      librarySettings: {},
      inputs: {
        language: 'eng',
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: ', -map 0 -map -0:a:3  -c copy -max_muxing_queue_size 9999',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: true,
      infoLog: '☒Audio stream 0:a:3 has unwanted language tag fre, removing. \n',
    },
  },
  {
    input: {
      file: (() => {
        const file = _.cloneDeep(require('../sampleData/media/sampleH264_2.json'));
        file.ffProbeData.streams[3].tags.title = 'description';
        return file;
      })(),
      librarySettings: {},
      inputs: {
        language: 'eng',
        commentary: 'true',
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: ', -map 0 -map -0:a:2 -map -0:a:3  -c copy -max_muxing_queue_size 9999',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: true,
      infoLog: '☒Audio stream 0:a:2 detected as being descriptive, removing. \n'
        + '☒Audio stream 0:a:3 has unwanted language tag fre, removing. \n',
    },
  },
  {
    input: {
      file: (() => {
        const file = _.cloneDeep(require('../sampleData/media/sampleH264_2.json'));
        file.ffProbeData.streams[2].tags.title = 'description';
        file.ffProbeData.streams[3].tags.language = 'und';
        return file;
      })(),
      librarySettings: {},
      inputs: {
        language: 'eng',
        commentary: 'true',
        tag_language: 'eng',
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: ', -map 0 -map -0:a:1 -map -0:a:2 -map -0:a:3  -c copy -max_muxing_queue_size 9999',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: true,
      infoLog: '☒Audio stream 0:a:1 detected as being descriptive, removing. \n'
        + '☒Audio stream 0:a:2 has unwanted language tag und, removing. \n'
        + '☒Audio stream 0:a:3 has unwanted language tag fre, removing. \n',
    },
  },
  {
    input: {
      file: (() => {
        const file = _.cloneDeep(require('../sampleData/media/sampleH264_1.json'));
        file.ffProbeData.streams = file.ffProbeData.streams.filter((s) => s.codec_type !== 'audio');
        return file;
      })(),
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
      infoLog: "☑File doesn't contain audio tracks which are unwanted or that require tagging.\n",
    },
  },
  {
    input: {
      file: _.cloneDeep(require('../sampleData/media/sampleH264_1.json')),
      librarySettings: {},
      inputs: {
        language: 'jpn',
      },
      otherArguments: {},
    },
    output: {
      processFile: false,
      preset: '',
      container: '.mp4',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: false,
      infoLog: '☒Audio stream 0:a:0 has unwanted language tag und, removing. \n'
        + '☒Cancelling plugin otherwise all audio tracks would be removed. \n',
    },
  },
  {
    input: {
      file: (() => {
        const file = _.cloneDeep(require('../sampleData/media/sampleH264_2.json'));
        file.ffProbeData.streams[1].tags.language = 'fre';
        file.ffProbeData.streams[2].tags.language = 'und';
        file.ffProbeData.streams[3].tags.language = 'jpn';
        return file;
      })(),
      librarySettings: {},
      inputs: {
        language: 'eng,und,jpn',
        tag_language: 'eng',
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: ', -map 0 -map -0:a:0 -metadata:s:a:0 language=eng -map -0:a:3  -c copy -max_muxing_queue_size 9999',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: true,
      infoLog: '☒Audio stream 0:a:0 has unwanted language tag fre, removing. \n'
        + '☒Audio stream 0:a:1 detected as having no language, tagging as eng. \n'
        + '☒Audio stream 0:a:3 has unwanted language tag fre, removing. \n',
    },
  },
  {
    input: {
      file: (() => {
        const file = _.cloneDeep(require('../sampleData/media/sampleH264_2.json'));
        const { streams } = file.ffProbeData;
        streams[1].tags = { language: 'fre' };
        streams[2].tags = {};
        streams[2].channels = 6;
        streams[3].tags = { language: 'eng' };
        streams[3].channels = 8;
        streams[4].tags = { language: 'eng' };
        delete streams[5].tags;
        return file;
      })(),
      librarySettings: {},
      inputs: {
        language: 'eng,und',
        tag_language: 'eng',
        tag_title: 'true',
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: ', -map 0 -map -0:a:0 -metadata:s:a:0 language=eng -metadata:s:a:0 title="5.1" -metadata:s:a:1 title="7.1" -metadata:s:a:2 title="2.0" -metadata:s:a:3 language=eng  -c copy -max_muxing_queue_size 9999',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: true,
      infoLog: '☒Audio stream 0:a:0 has unwanted language tag fre, removing. \n'
        + '☒Audio stream 0:a:1 detected as having no language, tagging as eng. \n'
        + '☒Audio stream 0:a:1 detected as 6 channel with no title, tagging. \n'
        + '☒Audio stream 0:a:2 detected as 8 channel with no title, tagging. \n'
        + '☒Audio stream 0:a:3 detected as 2 channel with no title, tagging. \n'
        + '☒Audio stream 0:a:4 detected as having no language, tagging as eng. \n',
    },
  },
];

void run(tests);
