import { CLI } from '../../../../FlowHelpers/1.0.0/cliUtils';
import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';
import { IFileObject } from '../../../../FlowHelpers/1.0.0/interfaces/synced/IFileObject';

/* eslint-disable no-template-curly-in-string */
const details = (): IpluginDetails => ({
  name: 'Set Video & Audio Track Titles',
  description: `
  Sets MKV video and audio track titles from templates using stream metadata and the filename, for example
  "S01E02 - Episode Title | GROUP - 5.5Mbps - WEB" for video and "English 448kbps - 5.1" for audio.
  Only changes MKV files, in place with mkvpropedit, and only updates titles that differ.
  Optionally refreshes MKV track statistics tags first so bitrates are accurate right after a transcode.
  Use it at the end of a flow, after the file has its final streams and name.
  `,
  style: {
    borderColor: 'orange',
  },
  tags: 'video',
  isStartPlugin: false,
  pType: '',
  requiresVersion: '2.11.01',
  sidebarPosition: -1,
  icon: '',
  inputs: [
    {
      label: 'Refresh Track Statistics First',
      name: 'refreshTrackStats',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: `Run mkvpropedit --add-track-statistics-tags and rescan the file before building titles,
      so bitrates reflect the current streams after an FFmpeg transcode. Turn off if Run MKVPropEdit already ran.`,
    },
    {
      label: 'Set Video Title',
      name: 'setVideoTitle',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Set the video track title from the Video Title Template.',
    },
    {
      label: 'Video Title Template',
      name: 'videoTemplate',
      type: 'string',
      defaultValue: '${title} | ${releaseGroup} - ${bitrate} - ${source}',
      inputUI: {
        type: 'text',
        displayConditions: {
          logic: 'AND',
          sets: [{ logic: 'AND', inputs: [{ name: 'setVideoTitle', value: 'true', condition: '===' }] }],
        },
      },
      tooltip: `Title for the video track. Empty tokens are removed together with the separator next to them.
      \\nTokens:\\n
      \${title} - "SxxExx - Episode Title" for episodes, the title without the year for movies
      \${seriesTitle} \${episodeCode} \${episodeTitle} - the parts of \${title}
      \${releaseGroup} - release group from the filename
      \${bitrate} - video bitrate, e.g. 5.5Mbps or 640kbps
      \${resolution} - video resolution from stream metadata, e.g. 2160p, 1080p, 720p
      \${codec} - video codec from stream metadata, e.g. HEVC, H.264, AV1
      \${source} - source from the filename, see Source Names`,
    },
    {
      label: 'Source Names',
      name: 'sourceNames',
      type: 'string',
      defaultValue: 'short',
      inputUI: {
        type: 'dropdown',
        options: [
          'short',
          'specific',
        ],
      },
      tooltip: `How \${source} is written.
      \\nshort - WEB-DL and WEBRip become WEB, Remux becomes Bluray. Other sources as in specific.
      \\nspecific - each source by its own name, the same names Radarr uses: WEBDL, WEBRip, Bluray, Remux,
      BR-DISK, HDTV, Raw-HD, SDTV, DVD, DVDSCR, TELECINE, TELESYNC, CAM, WORKPRINT.`,
    },
    {
      label: 'Capital K In Kbps',
      name: 'capitalKbps',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Write bitrates below 1 Mbps as "640Kbps" instead of "640kbps", in video and audio titles.',
    },
    {
      label: 'Set Audio Titles',
      name: 'setAudioTitles',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Set each audio track title from the Audio Title Template.',
    },
    {
      label: 'Audio Title Template',
      name: 'audioTemplate',
      type: 'string',
      defaultValue: '${language} ${bitrate} - ${layout}',
      inputUI: {
        type: 'text',
        displayConditions: {
          logic: 'AND',
          sets: [{ logic: 'AND', inputs: [{ name: 'setAudioTitles', value: 'true', condition: '===' }] }],
        },
      },
      tooltip: `Title for each audio track. Empty tokens are removed together with the separator next to them.
      \\nTokens:\\n
      \${language} - language name, e.g. English
      \${languageCode} - language code from the file, e.g. eng
      \${bitrate} - bitrate rounded to 16 kbps, e.g. 448kbps
      \${codec} - e.g. Opus, AAC, E-AC3, TrueHD, DTS-HD MA
      \${channels} - channel layout, e.g. 2.0, 5.1, 5.1.2
      \${layout} - the channel layout, only on the tracks chosen in Add Channel Layout
      \${atmos} - Atmos on Atmos tracks`,
    },
    {
      label: 'Add Channel Layout',
      name: 'channelLayout',
      type: 'string',
      defaultValue: 'all',
      inputUI: {
        type: 'dropdown',
        options: [
          'all',
          'atmos',
          'off',
        ],
        displayConditions: {
          logic: 'AND',
          sets: [{ logic: 'AND', inputs: [{ name: 'setAudioTitles', value: 'true', condition: '===' }] }],
        },
      },
      tooltip: `Which audio tracks the \${layout} token is filled in for, for example "768kbps - 5.1". The layout comes
      from ffprobe's channel_layout, so height channels are kept (5.1.2), and from the channel count when that is
      missing. \${channels} is always filled in.
      \\nall - every audio track
      \\natmos - only Atmos tracks
      \\noff - never`,
    },
  ],
  outputs: [
    {
      number: 1,
      tooltip: 'Continue to next plugin',
    },
  ],
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Stream = Record<string, any>;

const roundTo16 = (bps: number): number => Math.round(bps / 1000 / 16) * 16;

const streamBitrate = (stream: Stream): number => {
  const tags = (stream.tags || {}) as Record<string, unknown>;
  const bpsTags = Object.keys(tags)
    .filter((key) => /^bps(-|$)/i.test(key))
    .map((key) => tags[key]);
  const candidates = [tags.BPS, tags['BPS-eng'], ...bpsTags, stream.bit_rate];
  const found = candidates
    .map((v) => parseInt(String(v || 0), 10))
    .find((v) => Number.isFinite(v) && v > 0);
  return found || 0;
};

const formatVideoBitrate = (bps: number, capitalKbps: boolean): string => {
  const kbps = bps / 1000;
  if (kbps <= 0) return '';
  if (kbps < 1000) return `${roundTo16(bps)}${capitalKbps ? 'Kbps' : 'kbps'}`;
  return `${Math.round((kbps / 1000) * 2) / 2}Mbps`;
};

const VIDEO_CODEC_NAMES: Record<string, string> = {
  hevc: 'HEVC',
  h264: 'H.264',
  av1: 'AV1',
  vp9: 'VP9',
  mpeg2video: 'MPEG-2',
  vc1: 'VC-1',
};

const videoCodecLabel = (stream?: Stream): string => {
  const codec = String((stream && stream.codec_name) || '').toLowerCase();
  if (!codec) return '';
  return VIDEO_CODEC_NAMES[codec] || codec.toUpperCase();
};

const videoResolutionLabel = (stream?: Stream, fileRes?: string): string => {
  const resMap: Record<string, string> = {
    '4KUHD': '2160p', DCI4K: '2160p', '8KUHD': '4320p',
  };
  if (fileRes) {
    if (resMap[fileRes]) return resMap[fileRes];
    if (/^\d{3,4}p$/i.test(fileRes)) return fileRes.toLowerCase();
  }
  const height = Number((stream && stream.height) || 0);
  if (height >= 4320) return '4320p';
  if (height >= 2160) return '2160p';
  if (height >= 1440) return '1440p';
  if (height >= 1080) return '1080p';
  if (height >= 720) return '720p';
  if (height >= 576) return '576p';
  if (height > 0) return '480p';
  return '';
};

const EMPTY = '@@EMPTY@@';

const fillTemplate = (template: string, values: Record<string, string>): string => {
  const marked = template.replace(/\$\{(\w+)\}/g, (match, key) => {
    if (!(key in values)) return match;
    return values[key] ? values[key] : EMPTY;
  });
  return marked
    .replace(new RegExp(`(\\s*[-|]\\s*)?${EMPTY}(\\s*[-|]\\s*)?`, 'g'), (m, before?: string, after?: string) => {
      if (before && after) return before.includes('|') || after.includes('|') ? ' | ' : ' - ';
      return '';
    })
    .replace(/\s+/g, ' ')
    .replace(/^(\s*[-|]\s)+|(\s[-|]\s*)+$/g, '')
    .trim();
};

// Words that only appear in the technical part of a release name: resolution, source and video codec.
const TECH_WORDS = '\\d{3,4}p|UHD|Blu-?Ray|BDRip|BRRip|BD|Remux|WEB-?DL|WEB-?Rip|WEB|HDTV|PDTV|SDTV|DVD\\w*'
  + '|x26[45]|H\\.?26[45]|HEVC|AVC|AV1';
const isTechWord = (word: string): boolean => new RegExp(`^(?:${TECH_WORDS})$`, 'i').test(word);

// Each source: how to find it in the technical part, its Radarr name and its short name.
const SOURCES: [RegExp, string, string][] = [
  [/remux/i, 'Remux', 'Bluray'],
  [/br-?disk/i, 'BR-DISK', 'Bluray'],
  [/blu-?ray|bdrip|brrip|\bbd\b/i, 'Bluray', 'Bluray'],
  [/web-?rip/i, 'WEBRip', 'WEB'],
  [/web/i, 'WEBDL', 'WEB'],
  [/raw-?hd/i, 'Raw-HD', 'Raw-HD'],
  [/hdtv/i, 'HDTV', 'HDTV'],
  [/sdtv|pdtv/i, 'SDTV', 'SDTV'],
  [/dvd-?scr|\bscr\b/i, 'DVDSCR', 'DVDSCR'],
  [/dvd/i, 'DVD', 'DVD'],
  [/telecine|\btc\b/i, 'TELECINE', 'TELECINE'],
  [/telesync|\bhd-?ts\b|\bts\b/i, 'TELESYNC', 'TELESYNC'],
  [/\b(?:hd-?)?cam(?:rip)?\b/i, 'CAM', 'CAM'],
  [/workprint/i, 'WORKPRINT', 'WORKPRINT'],
];

const findSource = (tech: string, names: string): string => {
  const found = SOURCES.find(([re]) => re.test(tech));
  if (!found) return '';
  return names === 'specific' ? found[1] : found[2];
};

// Scene names use dots or underscores instead of spaces. Dots in "H.264" and "5.1" are kept.
const undot = (name: string): string => name
  .replace(/([HhXx])\.(26[45])/g, '$1@@$2')
  .replace(/(?<!\d)(\d)\.(\d)(?!\d)/g, '$1@@$2')
  .replace(/[._]/g, ' ')
  .replace(/@@/g, '.')
  .replace(/\s+/g, ' ')
  .trim();

const hasTechWord = (text: string): boolean => new RegExp(`(?:^|[^A-Za-z0-9])(?:${TECH_WORDS})(?![A-Za-z0-9])`, 'i')
  .test(text);

// "Show.Name.S01E02" and "Alien.1979.1080p" have few dots, but an episode code or a tech word gives them away
const isDotted = (name: string): boolean => !/\s/.test(name) && /[._]/.test(name) && (
  (name.match(/[._]/g) || []).length >= 3 || /S\d{2}E\d{2}/i.test(name) || hasTechWord(name)
);

// "{imdb-tt1234567}" or "[tmdbid-123]" in names made for media servers
const MEDIA_ID = /\s*(?:\{(?:imdb|tmdb|tvdb)(?:id)?-\w+\}|\[(?:imdb|tmdb|tvdb)(?:id)?-\w+\])/gi;

const isGroup = (group: string): boolean => group.length >= 2 && !isTechWord(group) && !/^sonarr$/i.test(group);

const buildVideoTitleValues = (fileName: string, videoBps: number, options: Record<string, unknown> = {})
  : Record<string, string> => {
  let name = (fileName.split('/').pop() || '').replace(/\.[^.]+$/, '').replace(/-TdarrCacheFile-[\w-]+/gi, '')
    .replace(MEDIA_ID, '');
  let releaseGroup = '';

  // "[Group] Show - 01 (1080p)", but not "[Title] (2020)" or "[Title] 2 (2020)"
  const leading = name.match(new RegExp('^\\[([^\\]]+)\\]([\\s._]*)(?=[^(\\[]*\\p{L})', 'u'));
  if (leading) {
    if (isGroup(leading[1].trim())) releaseGroup = leading[1].trim();
    name = name.slice(leading[0].length);
  }
  if (isDotted(name)) name = undot(name);

  // Split the name into the title and the technical part. The technical part starts at the first bracket with a tech
  // word in it, "(WEBDL-1080p H.264 - GROUP)", or else everything from the first tech word, "1080p WEB-DL x264-GROUP".
  let techStart = -1;
  const bracketRe = /[([][^()[\]]*[)\]]/g;
  let bracket = bracketRe.exec(name);
  while (bracket) {
    if (techStart === -1 && hasTechWord(bracket[0])) techStart = bracket.index;
    bracket = bracketRe.exec(name);
  }
  if (techStart === -1) {
    // "Web" is a title word ("Charlotte's Web"), releases write the source as "WEB" or "web"
    const techRe = new RegExp(`\\s(?:${TECH_WORDS})(?![A-Za-z0-9])`, 'gi');
    let firstTech = techRe.exec(name);
    while (firstTech && firstTech[0].trim() === 'Web') firstTech = techRe.exec(name);
    if (firstTech) techStart = firstTech.index;
  }
  let titlePart = (techStart > 0 ? name.slice(0, techStart) : name).replace(/[\s-]+$/, '').trim();
  let tech = techStart > 0 ? name.slice(techStart) : '';

  // Release group: after the last " - " inside the bracket, or "-GROUP" right after it or after the last tech word.
  let hasOtherGroup = false;
  const inBracket = tech.match(/ - ([^()[\]]+)[)\]]/);
  const trailing = tech.match(/-([A-Za-z0-9][\w.]*)$/);
  if (inBracket && isGroup(inBracket[1].trim())) {
    releaseGroup = inBracket[1].trim();
    hasOtherGroup = true;
    tech = tech.replace(inBracket[0], ')');
  } else if (trailing && isGroup(trailing[1])) {
    [, releaseGroup] = trailing;
    hasOtherGroup = true;
    tech = tech.slice(0, trailing.index);
  }
  // With a group at the end too, the first bracket is part of the title: "[Title] 3 Subtitle (2020) (1080p - GROUP)"
  if (leading && hasOtherGroup) titlePart = `[${leading[1]}]${leading[2] ? ' ' : ''}${titlePart}`;

  // the year at the end, or right before a last bracket: "Movie (2020) {Extended Cut}"
  const year = /\s*\(?\b(?:19|20)\d{2}(?:-\d{4})?\b\)?(?=$|\s*[([{](?!\d{4})[^()[\]{}]*[)\]}]$)/;
  const episode = titlePart.match(/\bS\d{2}\s?E\d{2,4}(?:[-+]?E\d{2,4})?\b/i);
  // "1917" is the whole title, not a year to remove
  let seriesTitle = titlePart.replace(year, '').trim() || titlePart;
  let episodeCode = '';
  let episodeTitle = '';
  if (episode) {
    episodeCode = episode[0].toUpperCase().replace(/\s/g, '');
    seriesTitle = titlePart.slice(0, episode.index).replace(/[\s-]+$/, '').trim();
    episodeTitle = titlePart.slice((episode.index as number) + episode[0].length)
      .replace(/^[\s-]+/, '')
      .replace(/\s+(?:REPACK\d?|PROPER|iNTERNAL)$/i, '')
      .trim();
  }

  return {
    title: episode ? [episodeCode, episodeTitle].filter(Boolean).join(' - ') : seriesTitle,
    seriesTitle,
    episodeCode,
    episodeTitle,
    releaseGroup,
    bitrate: formatVideoBitrate(videoBps, options.capitalKbps === true),
    resolution: String(options.resolution || ''),
    codec: String(options.codec || ''),
    source: findSource(tech, String(options.sourceNames || 'short')),
  };
};

const LAYOUT_NAMES: Record<string, string> = {
  mono: '1.0', stereo: '2.0', quad: '4.0', downmix: '2.0',
};
const CHANNEL_COUNTS: Record<number, string> = {
  1: '1.0', 2: '2.0', 3: '2.1', 4: '4.0', 5: '5.0', 6: '5.1', 7: '6.1', 8: '7.1',
};

// "5.1(side)" becomes "5.1", "5.1.2" stays "5.1.2"
const layoutLabel = (stream: Stream): string => {
  const layout = String(stream.channel_layout || '').toLowerCase().replace(/\(.*\)$/, '');
  if (LAYOUT_NAMES[layout]) return LAYOUT_NAMES[layout];
  if (/^\d\.\d(\.\d)?$/.test(layout)) return layout;
  const channels = parseInt(stream.channels || 0, 10);
  return CHANNEL_COUNTS[channels] || (channels > 0 ? `${channels}ch` : '');
};

const CODEC_NAMES: Record<string, string> = {
  opus: 'Opus',
  aac: 'AAC',
  ac3: 'AC3',
  eac3: 'E-AC3',
  truehd: 'TrueHD',
  flac: 'FLAC',
  alac: 'ALAC',
  mp3: 'MP3',
  vorbis: 'Vorbis',
};

const codecLabel = (stream: Stream): string => {
  const codec = String(stream.codec_name || '').toLowerCase();
  const profile = String(stream.profile || '');
  if (codec === 'dts') {
    if (/dts:?x/i.test(profile)) return 'DTS:X';
    if (/dts-hd ma/i.test(profile)) return 'DTS-HD MA';
    return 'DTS';
  }
  if (codec.startsWith('pcm')) return 'PCM';
  return CODEC_NAMES[codec] || codec.toUpperCase();
};

// "eng" and "en" become "English". Missing, "und" and unknown codes give no name.
const languageName = (code: string): string => {
  if (!code || /^(und|mis|mul|zxx)$/i.test(code)) return '';
  try {
    const name = new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || '';
    return name.toLowerCase() === code.toLowerCase() ? '' : name;
  } catch (err) {
    return '';
  }
};

const audioTitleValues = (stream: Stream, layoutMode = 'all', capitalKbps = false): Record<string, string> => {
  const br = streamBitrate(stream);
  const isAtmos = /atmos/i.test(`${stream.profile || ''} ${(stream.tags && stream.tags.title) || ''}`);
  const addLayout = layoutMode === 'all' || (layoutMode === 'atmos' && isAtmos);
  const languageCode = String((stream.tags && stream.tags.language) || '');
  return {
    language: languageName(languageCode),
    languageCode: /^und$/i.test(languageCode) ? '' : languageCode,
    bitrate: br > 0 ? `${roundTo16(br)}${capitalKbps ? 'Kbps' : 'kbps'}` : '',
    codec: codecLabel(stream),
    channels: layoutLabel(stream),
    layout: addLayout ? layoutLabel(stream) : '',
    atmos: isAtmos ? 'Atmos' : '',
  };
};

const buildAudioTitle = (
  stream: Stream,
  template = '${language} ${bitrate} - ${layout}',
  layoutMode = 'all',
  capitalKbps = false,
): string => fillTemplate(template, audioTitleValues(stream, layoutMode, capitalKbps));

const runMkvPropEdit = async (args: IpluginInputArgs, spawnArgs: string[]): Promise<void> => {
  const cli = new CLI({
    cli: args.mkvpropeditPath,
    spawnArgs,
    spawnOpts: {},
    jobLog: args.jobLog,
    outputFilePath: '',
    inputFileObj: args.inputFileObj,
    logFullCliOutput: args.logFullCliOutput,
    updateWorker: args.updateWorker,
    args,
  });
  const res = await cli.runCli();
  if (res.cliExitCode === 1 && !cli.cancelled) {
    args.jobLog('MKVPropEdit completed with warnings\n');
  } else if (res.cliExitCode !== 0) {
    args.jobLog('mkvpropedit failed\n');
    throw new Error('mkvpropedit failed');
  }
};

const rescanFile = (args: IpluginInputArgs): Promise<IFileObject> => {
  const {
    _id, file, DB, footprintId, hasClosedCaptions,
  } = args.inputFileObj;
  const fileToScan = {
    _id, file, DB, footprintId,
  };
  // The result replaces the file object, so keep the data later plugins may need
  const scanTypes = {
    exifToolScan: true,
    mediaInfoScan: true,
    closedCaptionScan: hasClosedCaptions === true,
  };

  // added in 2.19.01
  if (typeof args.scanIndividualFile !== 'undefined') {
    return args.scanIndividualFile(fileToScan, scanTypes);
  }

  return args.deps.axiosMiddleware('api/v2/scan-individual-file', {
    file: fileToScan,
    scanTypes,
  });
};

const plugin = async (args: IpluginInputArgs): Promise<IpluginOutputArgs> => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  const filePath = args.inputFileObj._id;
  if (!/\.mkv$/i.test(filePath)) {
    args.jobLog('Not an MKV file, skipping.\n');
    return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
  }

  let fileObj = args.inputFileObj;
  if (args.inputs.refreshTrackStats === true) {
    args.jobLog('Refreshing MKV track statistics tags before building titles.\n');
    await runMkvPropEdit(args, ['--add-track-statistics-tags', filePath]);
    fileObj = await rescanFile(args);
  }

  const rawStreams = (fileObj.ffProbeData && fileObj.ffProbeData.streams) || [];
  const streams: Stream[] = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
  const videoStreams = streams.filter((s) => s.codec_type === 'video');
  const videoIndex = videoStreams.findIndex(
    (s) => !['mjpeg', 'png'].includes(String(s.codec_name || '').toLowerCase()),
  );
  const videoStream = videoIndex >= 0 ? videoStreams[videoIndex] : undefined;
  const audioStreams = streams.filter((s) => s.codec_type === 'audio');
  const mkvArgs: string[] = [filePath];
  const capitalKbps = args.inputs.capitalKbps === true;

  const template = String(args.inputs.videoTemplate).trim();
  if (args.inputs.setVideoTitle === true && template && videoStream) {
    const fileBitRate = parseInt(String((fileObj as unknown as Stream).bit_rate || 0), 10);
    const videoBps = streamBitrate(videoStream) || fileBitRate;
    const values = buildVideoTitleValues(filePath, videoBps, {
      capitalKbps,
      sourceNames: args.inputs.sourceNames,
      resolution: videoResolutionLabel(videoStream, fileObj.video_resolution),
      codec: videoCodecLabel(videoStream),
    });
    const newTitle = fillTemplate(template, values);
    const currentTitle = String((videoStream.tags && videoStream.tags.title) || '');
    if (newTitle && newTitle !== currentTitle) {
      const trackNum = videoIndex + 1;
      args.jobLog(`Setting video track ${trackNum} title: "${newTitle}"\n`);
      mkvArgs.push('--edit', `track:v${trackNum}`, '--set', `name=${newTitle}`);
    }
  }

  const audioTemplate = String(args.inputs.audioTemplate).trim();
  if (args.inputs.setAudioTitles === true && audioTemplate) {
    audioStreams.forEach((stream, i) => {
      const newTitle = buildAudioTitle(stream, audioTemplate, String(args.inputs.channelLayout), capitalKbps);
      if (!newTitle || newTitle === String((stream.tags && stream.tags.title) || '')) return;
      args.jobLog(`Setting audio track ${i + 1} title: "${newTitle}"\n`);
      mkvArgs.push('--edit', `track:a${i + 1}`, '--set', `name=${newTitle}`);
    });
  }

  if (mkvArgs.length === 1) {
    args.jobLog('Track titles already correct.\n');
    return { outputFileObj: fileObj, outputNumber: 1, variables: args.variables };
  }
  await runMkvPropEdit(args, mkvArgs);
  return { outputFileObj: fileObj, outputNumber: 1, variables: args.variables };
};

export {
  buildAudioTitle,
  buildVideoTitleValues,
  details,
  fillTemplate,
  layoutLabel,
  plugin,
};
