/* eslint max-len: 0 */
const _ = require('lodash');
const run = require('../helpers/run');

// Builds a file with the given audio and subtitle streams
const buildFile = (audio, subtitles = []) => {
  const file = _.cloneDeep(require('../sampleData/media/sampleH264_1.json'));
  const video = file.ffProbeData.streams[0];
  const [general, videoMI] = file.mediaInfo.track;
  const others = [
    ...audio.map((stream) => ({ codec_type: 'audio', ...stream })),
    ...subtitles.map((stream) => ({ codec_type: 'subtitle', ...stream })),
  ];
  file.ffProbeData.streams = [video, ...others.map((stream, i) => ({ index: i + 1, ...stream }))];
  file.mediaInfo.track = [general, videoMI, ...others.map((stream, i) => ({
    StreamOrder: String(i + 1),
    BitRate: stream.bit_rate,
    CodecID: stream.CodecID,
  }))];
  return file;
};

const audio = (language, channels, title, disposition = {}, extra = {}) => ({
  codec_name: 'ac3',
  channels,
  channel_layout: channels === 6 ? '5.1(side)' : 'stereo',
  bit_rate: channels === 6 ? '640000' : '192000',
  tags: { language, title },
  disposition,
  ...extra,
});

// Only checks which streams are mapped, in order
const languageTest = (streams, expected, inputs = {}, subtitles = []) => ({
  input: {
    file: buildFile(streams, subtitles),
    librarySettings: {},
    inputs: { test: true, ...inputs },
    otherArguments: {},
  },
  outputModify: (output) => [...output.preset.matchAll(/-map 0:(\d+)/g)].map((match) => Number(match[1])).slice(1),
  output: expected,
});

const languageTests = [
  // Pan's Labyrinth, Spanish movie where the only English track is the commentary
  languageTest([audio('spa', 6, 'Surround'), audio('eng', 2, 'Commentary with Director Guillermo del Toro')], [1]),
  // Commentary by flag, not by title
  languageTest([audio('spa', 6), audio('eng', 2, undefined, { comment: 1 })], [1]),
  // Untitled commentary can not be recognized, but must never replace the original
  languageTest([audio('spa', 6), audio('eng', 2)], [1, 2]),
  // English dub first and default, original second
  languageTest([audio('eng', 6, 'Dub', { default: 1 }), audio('jpn', 2)], [2, 1]),
  // English movie with a pile of dubs and commentary with more channels
  languageTest(
    [audio('eng', 2), audio('eng', 6, 'Commentary'), audio('fre', 6), audio('ger', 6), audio('spa', 6)],
    [1],
  ),
  languageTest([audio('eng', 6), audio('fre', 6), audio('spa', 6)], [1, 3], { Target_Audio_Language: 'eng, es' }),
  // The original flag wins
  languageTest([audio('eng', 6, '', { default: 1 }), audio('fre', 6), audio('kor', 6, '', { original: 1 })], [3, 1]),
  // More listed languages, in the order given
  languageTest(
    [audio('eng', 6), audio('fre', 6), audio('spa', 6)],
    [3, 1],
    { Target_Audio_Language: 'spa,eng', Keep_Original_Audio: false },
  ),
  // Best track per language, and "Director's Cut" is not commentary
  languageTest([audio('eng', 2), audio('eng', 6, 'Director\'s Cut')], [2]),
  // Nothing but commentary, never end up without audio
  languageTest([audio('eng', 2, 'Commentary')], [1]),
  // Old behavior
  languageTest([audio('spa', 6), audio('eng', 2)], [2], { Keep_Original_Audio: false }),
  // Unreadable subtitles only drop that one stream
  languageTest([audio('eng', 6)], [1, 2, 4], {}, [
    { codec_name: 'subrip' },
    { CodecID: 'S_TEXT/WEBVTT', codec_name: 'unknown' },
    { codec_name: 'hdmv_pgs_subtitle' },
  ]),
  // No bitrate anywhere used to crash
  languageTest([audio('eng', 6, '', {}, { bit_rate: undefined })], [1]),
];

// Only checks the video part of the command
const videoTest = (stream, mediaInfo, expected, inputs = {}) => {
  const file = buildFile([audio('eng', 2)]);
  Object.assign(file.ffProbeData.streams[0], { width: 1920, height: 1080, avg_frame_rate: '24000/1001' }, stream);
  Object.assign(file.mediaInfo.track[1], { FrameRate: '23.976', FrameRate_Mode: 'CFR' }, mediaInfo);
  return {
    input: {
      file, librarySettings: {}, inputs: { test: true, ...inputs }, otherArguments: {},
    },
    outputModify: ({ preset }) => [
      preset.includes('-c:v:0 copy') ? 'copy' : 'encode',
      preset.includes('-hwaccel') ? 'hw' : 'sw',
      (preset.match(/-vf "(.*?)"/) || [])[1],
      Number((preset.match(/-b:v (\d+)/) || [])[1] || 0),
    ],
    output: expected,
  };
};

const hevc8 = { codec_name: 'hevc', profile: 'Main', pix_fmt: 'yuv420p' };
const hevc10 = { codec_name: 'hevc', profile: 'Main 10', pix_fmt: 'yuv420p10le' };
const h264 = { codec_name: 'h264', profile: 'High', pix_fmt: 'yuv420p' };
const high10 = { codec_name: 'h264', profile: 'High 10', pix_fmt: 'yuv420p10le' };
const uhd = { width: 3840, height: 2160 };
const big = { BitRate: '60000000' };

const videoTests = [
  // Frame rate is kept and the bitrate follows it
  videoTest(h264, big, ['encode', 'hw', 'scale_vaapi=format=p010', 3977330]),
  videoTest(h264, { ...big, FrameRate: '29.970' }, ['encode', 'hw', 'scale_vaapi=format=p010', 4971663]),
  videoTest(h264, { ...big, FrameRate: '60.000' }, ['encode', 'hw', 'scale_vaapi=format=p010', 7464960]),
  videoTest(h264, { ...big, FrameRate: '120.000' }, ['encode', 'hw', 'fps=60,scale_vaapi=format=p010', 7464960]),
  // Variable frame rate uses the average and is not touched
  videoTest(h264, { ...big, FrameRate_Mode: 'VFR' }, ['encode', 'hw', 'scale_vaapi=format=p010', 3977330]),
  // hevc is only encoded when there is something to gain
  videoTest(hevc8, { BitRate: '2000000' }, ['copy', 'sw', undefined, 0]),
  videoTest(hevc10, { BitRate: '4500000' }, ['copy', 'sw', undefined, 0]),
  videoTest(hevc8, big, ['encode', 'hw', 'scale_vaapi=format=p010', 3977330]),
  videoTest(hevc10, big, ['encode', 'hw', undefined, 3977330]),
  // 10 bit h264 stays 10 bit
  videoTest(high10, big, ['encode', 'sw', 'format=p010,hwupload', 3977330]),
  videoTest(high10, big, ['encode', 'sw', 'format=nv12,hwupload', 3977330], { Use_10bit_Video: false }),
  // Scaling
  videoTest({ ...h264, width: 7680, height: 4320 }, big, ['encode', 'hw', 'scale_vaapi=w=-2:h=2160:format=p010', 15909322]),
  // Dolby Vision
  videoTest({ ...hevc10, ...uhd }, { ...big, HDR_Format: 'Dolby Vision / SMPTE ST 2086' }, ['copy', 'sw', undefined, 0]),
  videoTest(
    { ...hevc10, ...uhd },
    { ...big, HDR_Format: 'Dolby Vision', HDR_Format_Profile: 'dvhe.08' },
    ['encode', 'hw', undefined, 15909322],
    { Keep_Dolby_Vision: false },
  ),
  videoTest(
    { ...hevc10, ...uhd, side_data_list: [{ dv_profile: 5 }] },
    big,
    ['copy', 'sw', undefined, 0],
    { Keep_Dolby_Vision: false },
  ),
];

const tests = [
  {
    input: {
      file: _.cloneDeep(require('../sampleData/media/sampleH264_1.json')),
      librarySettings: {},
      inputs: {
        test: true,
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: ' -hwaccel vaapi -hwaccel_device /dev/dri/renderD128 -hwaccel_output_format vaapi  <io> -max_muxing_queue_size 8000 -map 0:0  -c:v:0 hevc_vaapi  -vf "scale_vaapi=format=p010"  -b:v 964767  -map 0:1  -c:a:0 copy  -disposition:a:0 default  -map_metadata:g -1 -metadata JBDONEVERSION=1 -metadata JBDONEDATE=2023-10-12T00:00:49.483Z  -map_chapters 0  ',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: true,
      infoLog: 'Index 0 MediaInfo stream: 1 \n'
      + 'Video stream 0:0:h264:1280x720x25:1205959bps \n'
      + 'Audio stream 1:und:aac:6:384000bps \n'
      + 'Pre Video Calc: 720, 1280, 25, 1843200 \n'
      + 'Video existing Codex is h264, need to convert to hevc(10) \n'
      + 'Low source bitrate! \n'
      + 'Video existing Bitrate, 1205959, is close to, or lower than, target Bitrate, 1843200, with a codec change, using 80% of existing \n'
      + 'Post Video Calc: 720, 1280, 25, 964767 \n'
      + 'Original Audio Language: und (default or first track) \n'
      + 'Keeping Audio streams: 1:und \n'
      + 'File needs work. Transcoding. \n',
    },
  },
  {
    input: {
      file: _.cloneDeep(require('../sampleData/media/sampleH264_2.json')),
      librarySettings: {},
      inputs: {
        test: true,
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: ' -hwaccel vaapi -hwaccel_device /dev/dri/renderD128 -hwaccel_output_format vaapi  <io> -max_muxing_queue_size 8000 -map 0:0  -c:v:0 hevc_vaapi  -vf "scale_vaapi=format=p010"  -b:v 4142880  -map 0:4  -c:a:0 copy  -disposition:a:0 default  -map 0:2  -c:a:1 aac -b:a:1 128000  -disposition:a:1 0  -map 0:6 -c:s:0 copy  -map_metadata:g -1 -metadata JBDONEVERSION=1 -metadata JBDONEDATE=2023-10-12T00:00:49.483Z  -map_chapters 0  ',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: true,
      infoLog: 'StatsThres: 1696281941214, StatsDate: 1528998569000\n'
      + 'Index 0 MediaInfo stream: 1 \n'
      + 'Video stream 0:1:h264:1918x1080x25:6453995bps \n'
      + 'Audio stream 1:eng:flac:2:96000bps \n'
      + 'Audio stream 2:eng:ac3:2:192000bps \n'
      + 'Audio stream 3:eng:eac3:2:192000bps \n'
      + 'Audio stream 4:fre:aac:2:96000bps \n'
      + 'Audio stream 5:eng:aac:2:96000bps \n'
      + 'SubTitles Found 6, will copy \n'
      + 'Pre Video Calc: 1080, 1918, 25, 4142880 \n'
      + 'Video existing Codex is h264, need to convert to hevc(10) \n'
      + 'Video existing Bitrate, 6453995, is higher than target, 4142880, transcoding \n'
      + 'Post Video Calc: 1080, 1918, 25, 4142880 \n'
      + 'Original Audio Language: fre (default or first track) \n'
      + 'Audio 4:fre existing Bitrate, 96000, is lower than target, 128000, using existing stream \n'
      + 'Audio 2:eng existing Bitrate, 192000, is higher than target, 128000 \n'
      + 'Audio 2:eng Codec, ac3, is different than target, aac, Changing \n'
      + 'Keeping Audio streams: 4:fre, 2:eng \n'
      + 'File needs work. Transcoding. \n',
    },
  },
  {
    input: {
      file: _.cloneDeep(require('../sampleData/media/sampleH264_3.json')),
      librarySettings: {},
      inputs: {
        test: true,
      },
      otherArguments: {},
    },
    output: {
      processFile: true,
      preset: ' -hwaccel vaapi -hwaccel_device /dev/dri/renderD128 -hwaccel_output_format vaapi  <io> -max_muxing_queue_size 8000 -map 0:0  -c:v:0 hevc_vaapi  -vf "scale_vaapi=format=p010"  -b:v 4142880  -map 0:4  -c:a:0 copy  -disposition:a:0 default  -map 0:2  -c:a:1 aac -b:a:1 128000  -disposition:a:1 0  -map 0:6 -c:s:0 copy  -map 0:7 -c:s:1 copy  -map_metadata:g -1 -metadata JBDONEVERSION=1 -metadata JBDONEDATE=2023-10-12T00:00:49.483Z  -map_chapters 0  ',
      container: '.mkv',
      handBrakeMode: false,
      FFmpegMode: true,
      reQueueAfter: true,
      infoLog: 'StatsThres: 1696281941214, StatsDate: 1528998569000\n'
      + 'Index 0 MediaInfo stream: 1 \n'
      + 'Video stream 0:1:h264:1918x1080x25:6453995bps \n'
      + 'Audio stream 1:eng:flac:2:96000bps \n'
      + 'Audio stream 2:eng:ac3:2:192000bps \n'
      + 'Audio stream 3:eng:eac3:2:192000bps \n'
      + 'Audio stream 4:fre:aac:2:96000bps \n'
      + 'Audio stream 5:eng:aac:2:96000bps \n'
      + 'SubTitles Found 6, will copy \n'
      + 'SubTitles Found 7, will copy \n'
      + 'Pre Video Calc: 1080, 1918, 25, 4142880 \n'
      + 'Video existing Codex is h264, need to convert to hevc(10) \n'
      + 'Video existing Bitrate, 6453995, is higher than target, 4142880, transcoding \n'
      + 'Post Video Calc: 1080, 1918, 25, 4142880 \n'
      + 'Original Audio Language: fre (default or first track) \n'
      + 'Audio 4:fre existing Bitrate, 96000, is lower than target, 128000, using existing stream \n'
      + 'Audio 2:eng existing Bitrate, 192000, is higher than target, 128000 \n'
      + 'Audio 2:eng Codec, ac3, is different than target, aac, Changing \n'
      + 'Keeping Audio streams: 4:fre, 2:eng \n'
      + 'File needs work. Transcoding. \n',
    },
  },
  ...languageTests,
  ...videoTests,
];

void run(tests);
