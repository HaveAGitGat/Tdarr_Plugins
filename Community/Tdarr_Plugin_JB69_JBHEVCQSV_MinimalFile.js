// allow isNaN
/* eslint no-restricted-globals: 0 */
/* eslint no-template-curly-in-string: 0 */
/* eslint global-require: 0 */
/* eslint eqeqeq: 1 */

/*
/// ///////////////////////////////////////////////////////////////////////////////////////////////////
Author: JarBinks, Zachg99, Jeff47
Date: 03/22/2022
Changes:
    v2.6 (12/28/2026)
        Audio: find the original language, also for dual audio files where the dub is the default
        Audio: commentary, audio description and similar streams are never kept if there is anything else
        Audio: 5.1(side) and 5.0(side) sources are written with the normal AAC layout, players misread the old one
        Video: Target_Framerate is only a limit, set it to 60 to keep 30 and 60 fps
        Video: the bitrate follows the frame rate of the file
        Video: variable frame rate files are left alone
        Video: hevc near or below the target is always copied, even if the bit depth is different
        Video: 10 bit h264 stays 10 bit, it was reduced to 8 bit before the encode
        Video: added Keep_Dolby_Vision, off by default
        Video: fixed the scaling filter and the bitrate lookup for files without statistics
        Subtitles: streams that ffmpeg can not read are skipped, they made the whole transcode fail
    v2.5
        Audio: Target_Audio_Language can be a list, added Keep_Original_Audio, off by default
        Subtitles: handled one by one, a single bad one used to drop all of them
This is my attempt to create an all in one routine that will maintain my library in optimal format
!!!!FOR MY REQUIREMENTS!!!! Chances are very good you will need to make some changes to this routine
and it's partner in order to make it work for you.
Chances are also very good you will need to run linux commands and learn about ffmpeg, vaapi, Tdarr
and this script.
With that out of the way...Tdarr is awesome because it allowed me to create data driven code that
makes my library the best it could be. Thanks to everyone involved. Especially HaveAGitGat and Migz
whos existing code and assistance were invaluable
My belief is that given enough information about the video file an optimal configuration can be determined
specific to that file
This is based on what my goals are and uses external programs to gather as much useful information as possible
to make decisions.
There is a lot that goes into the gather and analysis part because:
It is the basis of the decisions and "garbage in, garbage out"
The video files are far from perfect when we get them and we need to make sure we learn as much as possible
The script adds metatags to the media files to control processing, or better yet not doing extra processing
on the same file.
This is especially useful when resetting Tdarr because each file gets touched again, so this expedites a full
library scan.
Tdarr does not seem to handle when a plugin code takes a while to run so all effort has been made minimize time
within the plugin code.
This is especially noticeable on a library reset and these scripts because of the extra time spent analyzing the
media files
Video:  (Only one video stream is used!!)
    The script computes a desired bitrate based on the following equation
    (videoHeight * videoWidth * videoFPS) * targetCodecCompression
    The first 3 give a raw number of bits that the stream requires, however with encoding there is a certain amount
    of acceptable loss, this is targetCodecCompression
    This number is pretty low for hevc. I have found 0.07 to be about the norm.
    This means that for hevc only 7% of the raw bitrate is necessary to produce some decent results and actually I
    have used, and seen, as low as 3.5%
    If the source video is less than this rate the script will either:
        Copy the existing stream, if the codec is hevc
        Transcode the stream to hevc using 80% of the original streams bitrate
          It could probably be less but if the source is of low bitrate we don�t want to compromise too much on
          the transcode
    If the source media bitrate is close to the target bitrate, see Min_Size_Difference_to_Transcode, and the codec
     is hevc, it will copy instead of transcode to preserve quality
    The script will do an on chip transcode, meaning the decode and encode is all done on chip, except for mpeg4
    and 10 bit h264 which must be decoded on the CPU
    The frame rate is kept, only videos above Target_Framerate are reduced to it. Frames above 30 fps only count
    for half in the bitrate since they are so similar to the ones around them, I.E. 60 fps gets 1.5x of 30 fps
    hevc that is already close to, or below, the target is always copied, encoding it again only loses quality
    The hardware encoder loses Dolby Vision. If Keep_Dolby_Vision is true hevc with Dolby Vision is copied whatever
    the size, if false it is encoded to HDR10. Profile 5 has no HDR10 to fall back to so it is always copied
Audio:  (Multiple audio streams can be kept)
     Target_Audio_Language accepts a comma separated list, I.E. "eng,spa" (2 or 3 letter codes).
     For each listed language the script keeps ONE stream, the one with:
        The highest channel count
        Then the highest bitrate
     If Keep_Original_Audio is true it also keeps the best stream in the original language of the file,
        see findOriginalLanguage. This keeps the original Spanish track on a movie like Pan's Labyrinth.
     Commentary, audio description and similar streams are ignored unless there is nothing else.
     The original stream (if kept) is output first and flagged default, then the listed languages
     in the order given.
     If no stream is marked with a listed language, the best stream without a language is used for it.
     If nothing matches at all, the best stream is used so a file never ends up silent.
     The audio bit rate is set to a threshold, currently 64K, * number channels in AAC.  This
     seems to give decent results
     If the source audio is less than this rate the script will either:
         Copy the existing stream, if the codec is aac
         Transcode the stream to aac using 100% of the original streams bitrate
             It could probably be less but if the source is of low bitrate but, we don�t want
             to compromise too much on the transcode
 Subtitles:
     All are copied, except for:
        mov_text and webvtt are converted to srt
        Streams that ffmpeg can not read are skipped
 Chapters:
     This routine copies the chapters as they are, the second routine decides what to do with them
 Metadata:
    Global metadata is cleared, I.E. title
    Stream specific metadata is copied
 Some requirements: (You should really really really really read this!!!)
! !!!! Docker on linux !!!!!
     Intel QSV compatible processor, I run it on an i5-9400 and I know earlier models have no
     HEVC capability or produce lessor results
 First off the Matching pair:
    Tdarr_Plugin_JB69_JBHEVCQSV_MinimalFile (JB - QSV(vaapi), H265, AAC, MKV, bitrate optimized)
    Tdarr_Plugin_JB69_JBHEVCQSZ_PostFix (JB - MKV Stats, Chapters, Audio Language)
 The order I run them in:
    Tdarr_Plugin_JB69_JBHEVCQSV_MinimalFile (JB - H265, AAC, MKV, bitrate optimized)
    Tdarr_Plugin_JB69_JBHEVCQSZ_PostFix (JB - MKV Stats, Chapters, Audio Language)
 I am running the docker image provided for Tdarr

/// ///////////////////////////////////////////////////////////////////////////////////////////////////
*/

const details = () => ({
  id: 'Tdarr_Plugin_JB69_JBHEVCQSV_MinimalFile',
  Stage: 'Pre-processing',
  Name: 'JB - QSV(vaapi), H265, AAC, MKV, Bitrate Optimized',
  Type: 'Video',
  Operation: 'Transcode',
  Description: `***You should not use this*** until you read the comments at the top of the code and understand
how it works **this does a lot** and is 1 of 2 routines you should to run **Part 1** \n`,
  Version: '2.6',
  Tags: 'pre-processing,ffmpeg,video,audio,qsv,h265,aac',
  Inputs: [{
    name: 'Stats_Days',
    type: 'number',
    defaultValue: 21,
    inputUI: {
      type: 'text',
    },
    tooltip: `If the stats date on the file are older than this it will first update them,\\n
                usually for mkv only.`,
  }, {
    name: 'Target_Video_Codec',
    type: 'string',
    defaultValue: 'hevc',
    inputUI: {
      type: 'text',
    },
    tooltip: `This is the basis of the routine, if you want to change,\\n 
              it you probably want to use a different script`,
  }, {
    name: 'Use_10bit_Video',
    type: 'boolean',
    defaultValue: true,
    inputUI: {
      type: 'dropdown',
      options: [
        'true',
        'false',
      ],
    },
    tooltip: 'This will encode in 10 bit? Some processors can not.',
  }, {
    name: 'Target_Framerate',
    type: 'number',
    defaultValue: 25,
    inputUI: {
      type: 'text',
    },
    tooltip: `Any frame rate greater than this will be reduced to it, everything else keeps its own frame rate.\\n
                With 25 any 30 or 60 fps video will stutter, set it to 60 to keep those smooth.\\n
                The files will be bigger.`,
  }, {
    name: 'Min_Size_Difference_to_Transcode',
    type: 'number',
    defaultValue: 1.2,
    inputUI: {
      type: 'text',
    },
    tooltip: `If the existing bitrate is this much more than the target bitrate\\n
                it is ok to transcode, otherwise there might not be enough extra\\n
                to get decent quality.`,
  }, {
    name: 'Target_Reduction_for_Code_Switch',
    type: 'number',
    defaultValue: 0.8,
    inputUI: {
      type: 'text',
    },
    tooltip: `When a video codec change happens and the source bitrate is lower\\n
                than optimal, we still lower the bitrate by this since hevc is ok\\n
                with a lower rate.`,
  }, {
    name: 'Max_Video_Height',
    type: 'number',
    defaultValue: 2160,
    inputUI: {
      type: 'dropdown',
      options: [
        720,
        1080,
        2160,
        4320,
      ],
    },
    tooltip: 'Any thing over this size, I.E. 8K, will be reduced to this.',
  }, {
    name: 'Target_Codec_Compression',
    type: 'number',
    defaultValue: 0.08,
    inputUI: {
      type: 'text',
    },
    tooltip: 'This effects the target bitrate by assuming a compression ratio.',
  }, {
    name: 'Keep_Dolby_Vision',
    type: 'boolean',
    defaultValue: false,
    inputUI: {
      type: 'dropdown',
      options: [
        'false',
        'true',
      ],
    },
    tooltip: `The hardware encoder loses Dolby Vision. true copies those videos as they are, whatever the size.\\n
                false encodes them to plain HDR10, except profile 5 which has no HDR10 to fall back to.`,
  }, {
    name: 'Target_Audio_Codec',
    type: 'string',
    defaultValue: 'aac',
    inputUI: {
      type: 'text',
    },
    tooltip: 'Desired Audio Codec, if you change this it might require code changes.',
  }, {
    name: 'Target_Audio_Language',
    type: 'string',
    defaultValue: 'eng',
    inputUI: {
      type: 'text',
    },
    tooltip: `Desired audio language(s), comma separated, I.E. eng or eng,spa,fre.\\n
              One stream is kept per language, in this order.`,
  }, {
    name: 'Keep_Original_Audio',
    type: 'boolean',
    defaultValue: false,
    inputUI: {
      type: 'dropdown',
      options: [
        'false',
        'true',
      ],
    },
    tooltip: `Also keep the best audio stream in the original language of the file, whatever that is.\\n
              It becomes the default track.`,
  }, {
    name: 'Target_Audio_Bitrate_Per_Channel',
    type: 'number',
    defaultValue: 64000,
    inputUI: {
      type: 'text',
    },
    tooltip: '64K per channel gives you the good lossy quality out of AAC.',
  }, {
    name: 'Target_Audio_Channels',
    type: 'number',
    defaultValue: 6,
    inputUI: {
      type: 'text',
    },
    tooltip: 'Any thing above this number of channels will be reduced to it.',
  }],
});

const findMediaInfoItem = (file, index) => {
  let currMIOrder = -1;
  const strStreamType = file.ffProbeData.streams[index].codec_type.toLowerCase();

  for (let i = 0; i < file.mediaInfo.track.length; i += 1) {
    if (file.mediaInfo.track[i].StreamOrder) {
      currMIOrder = file.mediaInfo.track[i].StreamOrder;
    } else if (strStreamType === 'text' || strStreamType === 'subtitle') {
      currMIOrder = file.mediaInfo.track[i].ID - 1;
    } else {
      currMIOrder = -1;
    }

    if (parseInt(currMIOrder, 10) === parseInt(index, 10) || currMIOrder === `0-${index}`) {
      return i;
    }
  }
  return -1;
};

// Bitrate from MediaInfo, falling back to the mkv statistics and then ffprobe. NaN if nobody knows
const getStreamBitrate = (file, index) => {
  const track = file.mediaInfo.track[findMediaInfoItem(file, index)] || {};
  const stream = file.ffProbeData.streams[index];
  const candidates = [track.BitRate, track.extra?.FromStats_BitRate, stream.bit_rate, stream.tags?.BPS];
  const found = candidates.find((rate) => parseInt(rate, 10) > 0);
  return found === undefined ? NaN : parseInt(found, 10);
};

// Same for the video, but estimate it from the whole file if needed. NaN if nobody knows
const getVideoBitrate = (file, index) => {
  const bitrate = getStreamBitrate(file, index);
  if (!isNaN(bitrate)) return bitrate;

  const others = file.ffProbeData.streams
    .map((stream, i) => (stream.codec_type === 'audio' ? getStreamBitrate(file, i) || 0 : 0))
    .reduce((sum, rate) => sum + rate, 0);
  const estimate = parseInt(file.ffProbeData.format?.bit_rate, 10) - others;
  return estimate > 0 ? estimate : NaN;
};

const getFrameRate = (file, index) => {
  const [num, den] = String(file.ffProbeData.streams[index].avg_frame_rate || '').split('/');
  const candidates = [file.mediaInfo.track[findMediaInfoItem(file, index)]?.FrameRate, num / (den || 1)];
  return candidates.map(Number).find((rate) => rate > 0 && rate < 1000) || 25;
};

const getDolbyVision = (file, index) => {
  const stream = file.ffProbeData.streams[index];
  const track = file.mediaInfo.track[findMediaInfoItem(file, index)] || {};
  const record = (stream.side_data_list || []).find((data) => data.dv_profile !== undefined);
  const present = record !== undefined
    || /dolby vision/i.test(track.HDR_Format || '')
    || /^dv(h1|he)$/.test(stream.codec_tag_string || '');
  const profile5 = record?.dv_profile === 5 || /dvh[e1]\.05/.test(track.HDR_Format_Profile || '');
  return { present, profile5 };
};

// Languages can be 2 letters, 3 letters (two flavors) or have a region, make them comparable
const languageAliases = {
  en: 'eng',
  es: 'spa',
  fr: 'fre',
  fra: 'fre',
  de: 'ger',
  deu: 'ger',
  it: 'ita',
  ja: 'jpn',
  ko: 'kor',
  zh: 'chi',
  zho: 'chi',
  pt: 'por',
  ru: 'rus',
  nl: 'dut',
  nld: 'dut',
  sv: 'swe',
  no: 'nor',
  nob: 'nor',
  da: 'dan',
  fi: 'fin',
  pl: 'pol',
  hi: 'hin',
  ar: 'ara',
  he: 'heb',
  tr: 'tur',
  el: 'gre',
  ell: 'gre',
  cs: 'cze',
  ces: 'cze',
  hu: 'hun',
  th: 'tha',
  vi: 'vie',
  id: 'ind',
  uk: 'ukr',
  ro: 'rum',
  ron: 'rum',
};

const normalizeLanguage = (language) => {
  const base = String(language || 'und').trim().toLowerCase().split(/[-_]/)[0] || 'und';
  return base === 'unk' ? 'und' : languageAliases[base] || base;
};

// Commentary, audio description, isolated scores... Not just "director", think "Director's Cut"
const secondaryTitle = new RegExp([
  'comment', 'kommentar', 'comentari', 'descriptive', 'described', 'audio ?description', 'audiodescri',
  'visually impaired', 'isolated', 'score only', 'music only', 'music (and|&) effects', '\\bdvs\\b',
].join('|'), 'i');

const isSecondaryAudio = (stream) => {
  const disposition = stream.disposition || {};
  return disposition.comment === 1
    || disposition.visual_impaired === 1
    || disposition.descriptions === 1
    || disposition.clean_effects === 1
    || secondaryTitle.test(stream.tags?.title || '');
};

// Most channels wins, then the highest bitrate, then the first one
const pickBestAudio = (tracks) => tracks.reduce((best, track) => {
  if (best === undefined || track.channels > best.channels) return track;
  if (track.channels === best.channels && (track.bitrate || 0) > (best.bitrate || 0)) return track;
  return best;
}, undefined);

// There is no certain way to know the original language from the file alone, in order of trust:
//   1. A track flagged as original
//   2. The default track, or else the first one
//   3. If that is a listed language but the file has exactly one other language, use the other one. Dual audio
//      files are nearly always original + dub, and the dub is often the default
const findOriginalLanguage = (tracks, targetLanguages) => {
  const original = tracks.find((track) => track.original);
  if (original) return { language: original.language, reason: 'flagged as original' };

  const first = tracks.find((track) => track.default) || tracks[0];
  if (!targetLanguages.includes(first.language)) {
    return { language: first.language, reason: 'default or first track' };
  }

  const languages = [...new Set(tracks.map((track) => track.language))].filter((language) => language !== 'und');
  const others = languages.filter((language) => !targetLanguages.includes(language));
  if (languages.length === 2 && others.length === 1) {
    return { language: others[0], reason: 'only other language in the file' };
  }

  return {
    language: first.language,
    reason: others.length > 0
      ? `default or first track, NOT keeping ${others.join(',')} unless listed in Target_Audio_Language`
      : 'default or first track',
  };
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const plugin = (file, librarySettings, inputs, otherArguments) => {
  // eslint-disable-next-line global-require
  const lib = require('../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  inputs = lib.loadDefaultValues(inputs, details);

  const response = {
    processFile: false,
    preset: '',
    container: '.mkv',
    handBrakeMode: false,
    FFmpegMode: true,
    reQueueAfter: true,
    infoLog: '',
  };

  // const currentFileName = file._id; // .replace(/'/g, "'\"'\"'");

  // Settings
  /// ///////////////////////////////////////////////////////////////////////////////////////////////////
  // Process Handling
  const intStatsDays = inputs.Stats_Days;

  // Video
  const targetVideoCodec = inputs.Target_Video_Codec;
  const bolUse10bit = inputs.Use_10bit_Video;
  const targetFrameRate = inputs.Target_Framerate;
  const bolKeepDolbyVision = inputs.Keep_Dolby_Vision;
  const minSizeDiffForTranscode = inputs.Min_Size_Difference_to_Transcode;
  const targetReductionForCodecSwitchOnly = inputs.Target_Reduction_for_Code_Switch;
  const maxVideoHeight = inputs.Max_Video_Height;
  const targetCodecCompression = inputs.Target_Codec_Compression;

  // Since videos can have many widths and heights we need to convert to pixels (WxH) to understand what we
  // are dealing with and set a minimal optimal bitrate to not go below
  const minVideoPixels4K = 6500000;
  const minVideoRate4K = 8500000;

  const minVideoPixels2K = 1500000;
  const minVideoRate2K = 2400000;

  const minVideoPixelsHD = 750000;
  const minVideoRateHD = 1100000;

  const minVideoRateSD = 450000;

  // Audio
  const targetAudioCodec = inputs.Target_Audio_Codec;
  const targetAudioLanguages = String(inputs.Target_Audio_Language || 'eng')
    .split(',')
    .filter((language) => language.trim() !== '')
    .map(normalizeLanguage);
  const bolKeepOriginalAudio = inputs.Keep_Original_Audio;
  const targetAudioBitratePerChannel = inputs.Target_Audio_Bitrate_Per_Channel;
  const targetAudioChannels = inputs.Target_Audio_Channels;

  /// ///////////////////////////////////////////////////////////////////////////////////////////////////

  // let bolStatsAreCurrent = false;

  if (file.fileMedium !== 'video') {
    response.processFile = false;
    response.infoLog += 'File is not a video. Exiting \n';
    return response;
  }

  if (file.container === 'mkv' && (
    file.mediaInfo.track[0].extra !== undefined
    && file.mediaInfo.track[0].extra.JBDONEVERSION !== undefined
    && file.mediaInfo.track[0].extra.JBDONEVERSION === '1')
  ) {
    response.processFile = false;
    response.infoLog += 'File already Processed! \n';
    return response;
  }

  // If the existing container is mkv there is a possibility the stats were not updated during any previous transcode,
  // lets make sure
  if (file.container === 'mkv') {
    let datStats = Date.parse(new Date(70, 1).toISOString());
    if (
      file.ffProbeData.streams[0].tags !== undefined
      && file.ffProbeData.streams[0].tags['_STATISTICS_WRITING_DATE_UTC-eng'] !== undefined
    ) {
      datStats = Date.parse(`${file.ffProbeData.streams[0].tags['_STATISTICS_WRITING_DATE_UTC-eng']} GMT`);
    }

    if (file.mediaInfo.track[0].extra !== undefined && file.mediaInfo.track[0].extra.JBDONEDATE !== undefined) {
      const JBDate = Date.parse(file.mediaInfo.track[0].extra.JBDONEDATE);

      response.infoLog += `JBDate: ${JBDate}, StatsDate: ${datStats}\n`;
      if (datStats >= JBDate) {
        // bolStatsAreCurrent = true;
      }
    } else {
      const statsThres = Date.parse(new Date(new Date().setDate(new Date().getDate() - intStatsDays)).toISOString());

      if (inputs.test === true) {
        response.infoLog += 'StatsThres: 1696281941214, StatsDate: 1528998569000\n';
      } else {
        response.infoLog += `StatsThres: ${statsThres}, StatsDate: ${datStats}\n`;
      }
      if (datStats >= statsThres) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        // bolStatsAreCurrent = true;
      }
    }
    // No longer needed if updating stats in Tdarr
    // if (!bolStatsAreCurrent) {
    //  response.infoLog += 'Stats need to be updated! \n';

    //  try {
    //    proc.execSync(`mkvpropedit --add-track-statistics-tags "${currentFileName}"`);
    //    return response;
    //  } catch (err) {
    //    response.infoLog += 'Error Updating Status Probably Bad file, A remux will probably fix, will continue\n';
    //  }
    // }
  }

  // Logic Controls
  let bolScaleVideo = false;
  let bolTranscodeVideo = false;
  let bolChangeFrameRateVideo = false;
  let optimalVideoBitrate = 0;
  let videoNewWidth = 0;
  let bolSource10bit = false;
  let bolTranscodeSoftwareDecode = false;

  const audioTracks = [];
  const subtitleTracks = [];

  const bolDoChapters = true;

  let videoIdx = -1;
  let videoIdxFirst = -1;

  let strStreamType = '';
  let MILoc = -1;

  for (let i = 0; i < file.ffProbeData.streams.length; i += 1) {
    strStreamType = file.ffProbeData.streams[i].codec_type.toLowerCase();

    // Looking For Video
    /// ///////////////////////////////////////////////////////////////////////////////////////////////////
    if (strStreamType === 'video') {
      MILoc = findMediaInfoItem(file, i);

      response.infoLog += `Index ${i} MediaInfo stream: ${MILoc} \n`;

      if (MILoc > -1) {
        const streamHeight = file.ffProbeData.streams[i].height * 1;
        const streamWidth = file.ffProbeData.streams[i].width * 1;
        const streamFPS = file.mediaInfo.track[MILoc].FrameRate * 1;
        const streamBR = getVideoBitrate(file, i);

        let duration = 0;
        if (parseFloat(file.ffProbeData?.format?.duration) > 0) {
          duration = parseFloat(file.ffProbeData?.format?.duration);
        } else {
          duration = file.meta.Duration;
        }

        response.infoLog
          += `Video stream ${i}:${Math.floor(duration / 60)}:`
          + `${file.ffProbeData.streams[i].codec_name}${(bolSource10bit) ? '(10)' : ''}`;
        response.infoLog += `:${streamWidth}x${streamHeight}x${streamFPS}:${streamBR}bps \n`;

        if (videoIdxFirst === -1) {
          videoIdxFirst = i;
        }

        if (videoIdx === -1) {
          videoIdx = i;
        } else {
          const curStreamWidth = file.ffProbeData.streams[videoIdx].width * 1;
          const curStreamBR = getVideoBitrate(file, videoIdx);

          // Only check here based on bitrate and video width
          if (streamBR > curStreamBR && streamWidth >= curStreamWidth) {
            videoIdx = i;
          }
        }
      }
    }
    /// ///////////////////////////////////////////////////////////////////////////////////////////////////

    // Looking For Audio
    /// ///////////////////////////////////////////////////////////////////////////////////////////////////
    if (strStreamType === 'audio') {
      const stream = file.ffProbeData.streams[i];
      const track = {
        index: i,
        language: normalizeLanguage(stream.tags?.language),
        codec: stream.codec_name,
        channels: stream.channels * 1,
        layout: stream.channel_layout || '',
        bitrate: getStreamBitrate(file, i),
        default: stream.disposition?.default === 1,
        original: stream.disposition?.original === 1,
        secondary: isSecondaryAudio(stream),
      };
      audioTracks.push(track);

      response.infoLog += `Audio stream ${i}:${track.language}:${track.codec}:${track.channels}:${track.bitrate}bps`
        + `${track.secondary ? ':Commentary or similar' : ''} \n`;
    }
    /// ///////////////////////////////////////////////////////////////////////////////////////////////////

    // Looking For Subtitles
    /// ///////////////////////////////////////////////////////////////////////////////////////////////////
    if (strStreamType === 'text' || strStreamType === 'subtitle') {
      const subCodec = file.ffProbeData.streams[i].codec_name;
      const subMI = file.mediaInfo.track[findMediaInfoItem(file, i)];

      if (subCodec === 'mov_text' || subCodec === 'webvtt') {
        subtitleTracks.push({ index: i, codec: 'srt' });
        response.infoLog += `SubTitles Found ${i} (${subCodec}), will convert \n`;
      } else if (subMI?.CodecID === 'S_TEXT/WEBVTT' || subCodec === undefined) {
        // ffmpeg can not read this one and will fail with it, only skip this stream and not all of them
        response.infoLog += `SubTitles Found ${i} (unreadable by ffmpeg), will not copy \n`;
      } else {
        subtitleTracks.push({ index: i, codec: 'copy' });
        response.infoLog += `SubTitles Found ${i}, will copy \n`;
      }
    }
    /// ///////////////////////////////////////////////////////////////////////////////////////////////////
  }

  // Video Decision section
  /// ///////////////////////////////////////////////////////////////////////////////////////////////////
  if (videoIdx === -1) {
    response.processFile = false;
    response.infoLog += 'No Video Track !! \n';
    return response;
  }

  bolTranscodeVideo = true; // We will assume we will be transcoding

  let videoHeight = file.ffProbeData.streams[videoIdx].height * 1;
  let videoWidth = file.ffProbeData.streams[videoIdx].width * 1;
  const videoFPS = getFrameRate(file, videoIdx);
  const videoBR = getVideoBitrate(file, videoIdx);

  // The profile is not enough, I.E. AV1 Main can be both
  if (
    String(file.ffProbeData.streams[videoIdx].profile || '').includes('10')
    || /(10(le|be)|p010)$/.test(file.ffProbeData.streams[videoIdx].pix_fmt || '')
  ) {
    bolSource10bit = true;
  }

  if (videoFPS > targetFrameRate && file.container !== 'ts') {
    bolChangeFrameRateVideo = true;
    response.infoLog += `Video Frame Rate, ${videoFPS}, is higher than ${targetFrameRate}, need to reduce \n`;
  }

  // Lets see if we need to scale down the video size
  if (videoHeight > maxVideoHeight) {
    bolScaleVideo = true;
    videoNewWidth = Math.floor((maxVideoHeight / videoHeight) * videoWidth);
    response.infoLog
      += `Video Resolution, ${videoWidth}x${videoHeight}, need to convert to ${videoNewWidth}x${maxVideoHeight} \n`;
    videoHeight = maxVideoHeight;
    videoWidth = videoNewWidth;
  }

  // Figure out the desired bitrate
  const outputFPS = bolChangeFrameRateVideo ? targetFrameRate : videoFPS;
  const bitrateFPS = Math.min(outputFPS, 30) + Math.max(outputFPS - 30, 0) / 2;
  optimalVideoBitrate = Math.floor((videoHeight * videoWidth * bitrateFPS) * targetCodecCompression);
  response.infoLog += `Pre Video Calc: ${videoHeight}, ${videoWidth}, ${videoFPS}, ${optimalVideoBitrate} \n`;

  // We need to check for a minimum bitrate
  if ((videoHeight * videoWidth) > minVideoPixels4K && optimalVideoBitrate < minVideoRate4K) {
    response.infoLog
      += `Video Bitrate calulcated for 4K, ${optimalVideoBitrate}, is below minimum, ${minVideoRate4K} \n`;
    optimalVideoBitrate = minVideoRate4K;
  } else if ((videoHeight * videoWidth) > minVideoPixels2K && optimalVideoBitrate < minVideoRate2K) {
    response.infoLog
      += `Video Bitrate calulcated for 2K, ${optimalVideoBitrate}, is below minimum, ${minVideoRate2K} \n`;
    optimalVideoBitrate = minVideoRate2K;
  } else if ((videoHeight * videoWidth) > minVideoPixelsHD && optimalVideoBitrate < minVideoRateHD) {
    response.infoLog
      += `Video Bitrate calulcated for HD, ${optimalVideoBitrate}, is below minimum, ${minVideoRateHD} \n`;
    optimalVideoBitrate = minVideoRateHD;
  } else if (optimalVideoBitrate < minVideoRateSD) {
    response.infoLog
      += `Video Bitrate calulcated for SD, ${optimalVideoBitrate}, is below minimum, ${minVideoRateSD} \n`;
    optimalVideoBitrate = minVideoRateSD;
  }

  // Check if it is already hvec, if not then we must transcode
  if (file.ffProbeData.streams[videoIdx].codec_name !== targetVideoCodec) {
    response.infoLog
      += `Video existing Codex is ${file.ffProbeData.streams[videoIdx].codec_name}${(bolSource10bit) ? '(10)' : ''}`;
    response.infoLog += `, need to convert to ${targetVideoCodec}${(bolUse10bit) ? '(10)' : ''} \n`;

    if (file.ffProbeData.streams[videoIdx].codec_name === 'mpeg4') {
      bolTranscodeSoftwareDecode = true;
      response.infoLog
        += `Video existing Codex is ${file.ffProbeData.streams[videoIdx].codec_name}, `
        + 'need to decode with software codec \n';
    } else if (
      file.ffProbeData.streams[videoIdx].codec_name === 'h264'
      && bolSource10bit
    ) {
      // If the source is 10 bit then we must software decode since qsv will not decode 264 10 bit??
      bolTranscodeSoftwareDecode = true;
      response.infoLog
      += `Video existing Codex is ${file.ffProbeData.streams[videoIdx].codec_name} 10 bit,`
      + ' need to decode with software codec \n';
    }
  }

  const bolIsTargetCodec = file.ffProbeData.streams[videoIdx].codec_name === targetVideoCodec;
  const dolbyVision = getDolbyVision(file, videoIdx);

  if (bolIsTargetCodec && !bolScaleVideo && dolbyVision.present && (bolKeepDolbyVision || dolbyVision.profile5)) {
    response.infoLog += 'Video has Dolby Vision that would be lost, using existing stream \n';
    bolTranscodeVideo = false;
  } else if (bolIsTargetCodec && !bolScaleVideo && isNaN(videoBR)) {
    response.infoLog += 'Video existing Bitrate is unknown, using existing stream \n';
    bolTranscodeVideo = false;
  } else if (videoBR < (optimalVideoBitrate * minSizeDiffForTranscode)) {
    // We need to be careful here are else we could produce a bad quality
    response.infoLog += 'Low source bitrate! \n';
    if (bolIsTargetCodec && !bolScaleVideo) {
      // Nothing to gain, not even for a different bit depth
      response.infoLog
        += `Video existing Bitrate, ${videoBR}, is close to, or lower than, target Bitrate, `
        + `${optimalVideoBitrate}, using existing stream \n`;
      bolTranscodeVideo = false;
    } else if (bolIsTargetCodec) {
      // Has to be scaled down, never go up in bitrate
      optimalVideoBitrate = Math.min(optimalVideoBitrate, videoBR);
    } else {
      // We have a codec change with not much meat so we need to adjust are target rate
      response.infoLog += `Video existing Bitrate, ${videoBR}, is close to, or lower than, target Bitrate, `;
      response.infoLog
      += `${optimalVideoBitrate}, with a codec change, using ${Math.floor(targetReductionForCodecSwitchOnly * 100)}`
      + '% of existing \n';
      optimalVideoBitrate = Math.floor(videoBR * targetReductionForCodecSwitchOnly);
      bolTranscodeVideo = true;
    }
  } else {
    // We already know the existing bitrate has enough meat for a decent transcode
    response.infoLog += `Video existing Bitrate, ${videoBR}, is higher than target,`
    + ` ${optimalVideoBitrate}, transcoding \n`;
  }
  response.infoLog += `Post Video Calc: ${videoHeight}, ${videoWidth}, ${videoFPS}, ${optimalVideoBitrate} \n`;
  /// ///////////////////////////////////////////////////////////////////////////////////////////////////

  // Audio Decision section
  /// ///////////////////////////////////////////////////////////////////////////////////////////////////
  if (audioTracks.length === 0) {
    response.processFile = false;
    response.infoLog += 'No Audio Track !! \n';
    return response;
  }

  // Only fall back to commentary and such if there is nothing else
  let audioCandidates = audioTracks.filter((track) => !track.secondary);
  if (audioCandidates.length === 0) {
    response.infoLog += 'Only commentary or similar Audio Tracks found, using those !! \n';
    audioCandidates = audioTracks;
  }

  const wantedTracks = [];
  const bestAudioFor = (language) => pickBestAudio(audioCandidates.filter((track) => track.language === language));
  if (bolKeepOriginalAudio) {
    const original = findOriginalLanguage(audioCandidates, targetAudioLanguages);
    response.infoLog += `Original Audio Language: ${original.language} (${original.reason}) \n`;
    wantedTracks.push(bestAudioFor(original.language));
  }

  const listedTracks = targetAudioLanguages.map(bestAudioFor).filter((track) => track !== undefined);
  // No stream is marked with a listed language, assume that one without a language is
  wantedTracks.push(...(listedTracks.length > 0 ? listedTracks : [bestAudioFor('und')]));

  let keptAudio = [...new Set(wantedTracks.filter((track) => track !== undefined))];
  if (keptAudio.length === 0) {
    response.infoLog += 'No Audio Track in a wanted language, using the best one !! \n';
    keptAudio = [pickBestAudio(audioCandidates)];
  }

  // Now what are we going todo with each audio track
  const audioOutputs = keptAudio.map((track) => {
    const strName = `Audio ${track.index}:${track.language}`;
    const output = {
      index: track.index,
      transcode: false,
      channels: Math.min(track.channels, targetAudioChannels),
      downMix: track.channels > targetAudioChannels,
      layout: '',
      bitrate: 0,
    };
    output.bitrate = output.channels * targetAudioBitratePerChannel;

    if (output.downMix) {
      output.transcode = true;
      response.infoLog += `${strName} existing Channels, ${track.channels}, `
        + `is higher than target, ${targetAudioChannels} \n`;
    }

    if (track.bitrate > (output.bitrate * 1.1)) {
      output.transcode = true;
      response.infoLog += `${strName} existing Bitrate, ${track.bitrate}, is higher than target, ${output.bitrate} \n`;
    }

    // If the audio codec is not what we want then we should transcode
    if (track.codec !== targetAudioCodec) {
      output.transcode = true;
      response.infoLog += `${strName} Codec, ${track.codec}, is different than target, `
        + `${targetAudioCodec}, Changing \n`;
    }

    // If the source bitrate is less than out target bitrate we should not ever go up
    if (track.bitrate < output.bitrate) {
      response.infoLog += `${strName} existing Bitrate, ${track.bitrate}, is lower than target, ${output.bitrate}, `
        + `using existing ${output.transcode ? 'rate' : 'stream'} \n`;
      output.bitrate = track.bitrate;
    }

    // AAC has no standard way to store the (side) layouts, ffmpeg writes a custom one that players and MediaInfo
    // misread, I.E. a missing LFE. The speakers are the same so use the normal layout
    if (output.transcode && !output.downMix && ['5.1(side)', '5.0(side)'].includes(track.layout)) {
      output.layout = track.layout.replace('(side)', '');
    }

    return output;
  });
  const keptNames = keptAudio.map((track) => `${track.index}:${track.language}`).join(', ');
  response.infoLog += `Keeping Audio streams: ${keptNames} \n`;
  /// ///////////////////////////////////////////////////////////////////////////////////////////////////

  // lets assemble our ffmpeg command
  /// ///////////////////////////////////////////////////////////////////////////////////////////////////

  const strTranscodeFileOptions = ' ';

  let strFFcmd = '';
  if (bolTranscodeVideo) {
    if (bolTranscodeSoftwareDecode) {
      strFFcmd += ' -vaapi_device /dev/dri/renderD128 ';
    } else {
      strFFcmd += ' -hwaccel vaapi -hwaccel_device /dev/dri/renderD128 -hwaccel_output_format vaapi ';
    }
  }

  strFFcmd += ` <io> -max_muxing_queue_size 8000 -map 0:${videoIdx} `;
  if (bolTranscodeVideo) {
    // Used to make the output 10bit, I think the quotes need to be this way for ffmpeg
    strFFcmd += ' -c:v:0 hevc_vaapi ';

    const filters = [];
    if (bolChangeFrameRateVideo) {
      filters.push(`fps=${targetFrameRate}`);
    }

    // p010 is 10 bit, nv12 is 8 bit
    const strFormat = bolUse10bit ? 'p010' : 'nv12';
    if (bolTranscodeSoftwareDecode) {
      // Frames are in normal memory, get them in the wanted size and bit depth and then send them to the GPU
      if (bolScaleVideo) {
        filters.push(`scale=w=-2:h=${maxVideoHeight}`);
      }
      filters.push(`format=${strFormat}`, 'hwupload');
    } else {
      // Frames are already on the GPU
      const scaleOptions = [];
      if (bolScaleVideo) {
        scaleOptions.push('w=-2', `h=${maxVideoHeight}`);
      }
      if (bolUse10bit !== bolSource10bit) {
        scaleOptions.push(`format=${strFormat}`);
      }
      if (scaleOptions.length > 0) {
        filters.push(`scale_vaapi=${scaleOptions.join(':')}`);
      }
    }

    if (filters.length > 0) {
      strFFcmd += ` -vf "${filters.join(',')}" `;
    }
    strFFcmd += ` -b:v ${optimalVideoBitrate} `;
  } else {
    strFFcmd += ' -c:v:0 copy ';
  }

  audioOutputs.forEach((output, i) => {
    strFFcmd += ` -map 0:${output.index} `;
    if (output.transcode) {
      strFFcmd += ` -c:a:${i} ${targetAudioCodec} -b:a:${i} ${output.bitrate} `;
      if (output.downMix) {
        strFFcmd += ` -ac:a:${i} ${output.channels} `;
      }
      if (output.layout !== '') {
        strFFcmd += ` -filter:a:${i} aformat=channel_layouts=${output.layout} `;
      }
    } else {
      strFFcmd += ` -c:a:${i} copy `;
    }
    strFFcmd += ` -disposition:a:${i} ${i === 0 ? 'default' : '0'} `;
  });

  subtitleTracks.forEach((track, i) => {
    strFFcmd += ` -map 0:${track.index} -c:s:${i} ${track.codec} `;
  });

  if (inputs.test === true) {
    strFFcmd += ' -map_metadata:g -1 -metadata JBDONEVERSION=1 -metadata JBDONEDATE=2023-10-12T00:00:49.483Z ';
  } else {
    strFFcmd += ` -map_metadata:g -1 -metadata JBDONEVERSION=1 -metadata JBDONEDATE=${new Date().toISOString()} `;
  }

  if (bolDoChapters) {
    strFFcmd += ' -map_chapters 0 ';
  } else {
    strFFcmd += ' -map_chapters -1 ';
  }

  strFFcmd += strTranscodeFileOptions;
  /// ///////////////////////////////////////////////////////////////////////////////////////////////////

  response.preset += strFFcmd;
  response.processFile = true;
  response.infoLog += 'File needs work. Transcoding. \n';
  return response;
};

module.exports.details = details;
module.exports.plugin = plugin;
