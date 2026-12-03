import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
/* eslint-disable no-template-curly-in-string */
const details = (): IpluginDetails => ({
  name: 'Set Video & Audio Track Titles',
  description: `
  Sets the video track title from the filename and the video bitrate, for example
  "S01E02 - Episode Title | GROUP - 5.5Mbps - WEB", and audio track titles to their bitrate, for example "448kbps".
  Can also fill in missing subtitle languages from the MediaInfo scan and measure the size of ASS subtitles.
  Only changes MKV files, in place with mkvpropedit, and only the titles that are not already correct.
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
      label: 'Video Title Template',
      name: 'videoTemplate',
      type: 'string',
      defaultValue: '${title} | ${releaseGroup} - ${bitrate} - ${source}',
      inputUI: {
        type: 'text',
      },
      tooltip: `Title for the video track. Empty tokens are removed together with the separator next to them.
      Leave empty to leave the video title alone.
      \\nTokens:\\n
      \${title} - "SxxExx - Episode Title" for episodes, the cleaned title for movies
      \${seriesTitle} \${episodeCode} \${episodeTitle} - the parts of \${title}
      \${releaseGroup} - release group from the filename
      \${bitrate} - video bitrate, e.g. 5.5Mbps or 640kbps
      \${source} - Bluray, WEB or HDTV`,
    },
    {
      label: 'Set Audio Titles',
      name: 'setAudioTitles',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Set each audio track title to its bitrate, rounded to 16 kbps, for example "448kbps".',
    },
    {
      label: 'Add Channel Layout For Atmos',
      name: 'atmosLayout',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
        displayConditions: {
          logic: 'AND',
          sets: [{ logic: 'AND', inputs: [{ name: 'setAudioTitles', value: 'true', condition: '===' }] }],
        },
      },
      tooltip: 'Add the channel layout to the title of Atmos tracks, for example "768kbps - 5.1".',
    },
    {
      label: 'Fill In Subtitle Languages',
      name: 'backfillSubtitleLanguages',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Set the language of subtitle tracks with no language (or und) from the MediaInfo scan, if it has one.',
    },
    {
      label: 'Measure ASS Subtitle Size',
      name: 'measureSubtitles',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: `Measure the dialogue font size of ASS/SSA subtitles as a share of the video height and store it in a
      TDARR_SUB_RATIO file tag. Tracks below the threshold are also listed in a TDARR_SUB_SMALL tag,
      so you can find files with hard to read subtitles. Only measures, the subtitles are not changed.`,
    },
    {
      label: 'Subtitle Languages To Measure',
      name: 'measureLanguages',
      type: 'string',
      defaultValue: 'eng,en,swe,sv',
      inputUI: {
        type: 'text',
        displayConditions: {
          logic: 'AND',
          sets: [{ logic: 'AND', inputs: [{ name: 'measureSubtitles', value: 'true', condition: '===' }] }],
        },
      },
      tooltip: 'Comma separated subtitle language codes to measure.',
    },
    {
      label: 'Small Subtitle Threshold',
      name: 'smallThreshold',
      type: 'number',
      defaultValue: '0.06',
      inputUI: {
        type: 'text',
        displayConditions: {
          logic: 'AND',
          sets: [{ logic: 'AND', inputs: [{ name: 'measureSubtitles', value: 'true', condition: '===' }] }],
        },
      },
      tooltip: 'Font size as a share of the subtitle canvas height below which a track counts as small, e.g. 0.06.',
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

const stripAllTokens = (input: string): string => {
  let s = input;
  const patterns: RegExp[] = [
    /\b(Rus|Eng|Ger|Fre|Spa|Ita|Por|Jpn|Chi|Kor|Ara|Pol|Dut|Swe|Nor|Dan|Fin|Tur|Heb|Hin|Vie|Tha)\b/g,
    /\b(TV-MA|TV-14|TV-PG|TV-G|TV-Y7|TV-Y|MA15\+|R18\+|M15\+|NC-17|PG-13|MA)\b/g,
    /\bH\.?264\b/gi, /\bH\s264\b/gi, /\bx264\b/gi, /\bAVC\b/gi, /\bH\.?265\b/gi, /\bH\s265\b/gi, /\bx265\b/gi,
    /\bHEVC\b/gi, /\bAV1\b/gi, /\bHi10P?\b/gi, /\b10bit\b/gi, /\b[248]K\b/gi,
    /\b(WEB-DL|WEBDL|WEBRip|WEB-Rip|WEB|BluRay|Blu-Ray|Bluray|BDRip|BDRemux|BD)[-\s]?(?=\d{3,4}p)/gi,
    new RegExp('\\b(AMZN|DSNP|NF|CR|WEB-DL|WEBDL|WEBRip|WEB-Rip|BluRay|Blu-Ray|Bluray|BDRemux|BD[-\\s]?Remux'
      + '|BluRay[-\\s]?Remux|REMUX|BDRip|BD|UHD|Hybrid|HDTV|PDTV|DVD|SDTV|HDCAM)\\b', 'gi'),
    /(?<![a-zA-Z])WEB(?![-a-zA-Z])/g, /\bREPACK\b/gi, /\bPROPER\b/gi, /\bREAL\b/gi, /\bRERIP\b/gi, /\bDDPA\b/gi,
    /(?<![a-zA-Z])MAX(?![a-zA-Z])/g, /(?<![SE]\d)\bv[23]\b(?!\d)/gi,
    /\bVOSTFR\b/gi, /\bVOSTA\b/gi, /\bVOSTDE\b/gi, /\bVOSTES\b/gi, /\bVFF\b/g, /(?<![a-zA-Z])VF(?![a-zA-Z])/g,
    /\bMSubs?\b/gi, /\bMulti-?Subs?\b/gi,
    /\bDTS[-\s]?HD[-\s]?MA\b/gi, /\bDTS[-\s]?HD[-\s]?HRA\b/gi, /\bDTS[-\s]?HD\b/gi, /\bDTS:X\b/gi, /\bDTS\b/gi,
    /\bTrueHD\b/gi, /\bAtmos\b/gi, /\bDDP\s*5[\s.]?1\b/gi, /\bDDP\s*2[\s.]?0\b/gi, /\bDDP\b/gi, /\bDD\+\b/gi,
    /\bDD\s*5[\s.]?1\b/gi, /\bDD\s*7[\s.]?1\b/gi, /\bDD\s*2[\s.]?0\b/gi, /\bDD\b/gi, /\bEAC3\b/gi,
    /\bAC3\s*5[\s.]?1\b/gi, /\bAC3\s*2[\s.]?0\b/gi, /\bAC3\b/gi, /\bAAC\s*2[\s.]?0\b/gi, /\bAAC\b/gi,
    /\bFLAC\s*2[\s.]?0\b/gi, /\bFLAC\b/gi, /\bOpus\s*2[\s.]?0\b/gi, /\bOpus\b/gi, /\bMP3\b/gi,
    /\b5[\s.]1\b/gi, /\b7[\s.]1\b/gi, /\b2[\s.]0\b/gi,
    /\bDual-?Audio\b/gi, /\bDUAL(?!-Audio)\b/gi, /\bMulti-?Audio\b/gi, /\bMULTi\b/gi,
    /\bHDR10\+\b/gi, /\bHDR10\b/gi, /\bHDR\b/gi, /\bDolby\s*Vision\b/gi, /(?<![a-zA-Z])DV(?![a-zA-Z])/g, /\bHLG\b/gi,
    /\biT\b/g,
  ];
  patterns.forEach((re) => {
    s = s.replace(re, '');
  });
  return s
    .replace(/\s*\+\s*/g, ' ')
    .replace(/\b\d{3,4}p\b/gi, '')
    .replace(/\(\s*[-\s]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/-[a-zA-Z0-9][a-zA-Z0-9_-]*$/, '')
    .replace(/^[,\-\s]+|[,\-\s]+$/g, '')
    .trim();
};

const fixDots = (s: string): string => s
  .replace(/\b(Mr|Mrs|Ms|Dr|St|Jr|Sr|Prof|vs)\.(?=\s)/gi, '$1DOT')
  .replace(/\.([a-z]{2,4})(?=\s|-|$)/gi, 'DOT$1')
  .replace(/[._]/g, ' ')
  .replace(/DOT/g, '.');

const TECH_TOKEN_RE = new RegExp('^(?:\\d{3,4}p|4k|8k|hevc|h\\.?26[45]|avc|x26[45]|av1|vp9|vp8|webdl|web-?dl|webrip'
  + '|web-?rip|web|bluray|blu-?ray|bdrip|bdremux|bd|remux|hdtv|pdtv|sdtv|dvd|hdcam|opus|flac'
  + '|dts(?:-?hd)?(?:-?ma|-?hra)?|dts:x|truehd|atmos|ac3|eac3|ddp\\d?(?:\\.\\d)?|dd\\+?|aac|mp3|pcm|alac'
  + '|hdr10\\+?|hdr|dv|hlg|multi-?audio|dual-?audio|multi|dual|uhd|hybrid|repack|proper|real|rerip)$', 'i');
const isTechToken = (str: string): boolean => TECH_TOKEN_RE.test((str || '').trim());

const roundTo16 = (bps: number): number => Math.round(bps / 1000 / 16) * 16;

const streamBitrate = (stream: Stream): number => {
  const tags = stream.tags || {};
  return parseInt(tags['BPS-eng'] || tags.BPS || 0, 10) || parseInt(stream.bit_rate || 0, 10) || 0;
};

const formatVideoBitrate = (bps: number): string => {
  const kbps = bps / 1000;
  if (kbps <= 0) return '';
  if (kbps < 700) return `${roundTo16(bps)}kbps`;
  return `${Math.round((kbps / 1000) * 2) / 2}Mbps`;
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

// Scene-style names (Show.Name.S01E02.1080p.WEB-DL.DDP5.1.H.264-GROUP) are rewritten into the Sonarr/Radarr
// style the parser expects: "Show Name S01E02 Episode Title (1080p WEB-DL DDP5.1 H.264 - GROUP)".
const sceneToSpaced = (input: string): string => {
  if (/\s/.test(input) || (input.match(/[._]/g) || []).length < 3) return input;
  let name = input
    .replace(/(?<![A-Za-z0-9])([HhXx])\.(26[45])(?![0-9])/g, '$1@@DOT@@$2')
    .replace(/(\d)\.(\d)(?!\d)/g, '$1@@DOT@@$2')
    .replace(/[._]/g, ' ')
    .split('@@DOT@@')
    .join('.')
    .replace(/\s+/g, ' ')
    .trim();
  let group = '';
  const groupMatch = name.match(/-([A-Za-z0-9]+)$/);
  if (groupMatch && !isTechToken(groupMatch[1])) {
    [, group] = groupMatch;
    name = name.slice(0, name.length - groupMatch[0].length);
  }
  const techStart = name.search(new RegExp('\\s(?=(?:\\d{3,4}p|UHD|BluRay|Blu-Ray|BDRip|BRRip|REMUX|WEB-DL|WEBDL'
    + '|WEBRip|WEB|HDTV|DVDRip|x26[45]|H\\.26[45]|HEVC|AVC)(?![A-Za-z0-9]))', 'i'));
  if (techStart <= 0) return name;
  const prefix = name.slice(0, techStart)
    .replace(/^(.+\S)\s((?:19|20)\d{2})(?=\s|$)(?!.*\s(?:19|20)\d{2}(?:\s|$))/, '$1 ($2)');
  return `${prefix} (${name.slice(techStart).trim()}${group ? ` - ${group}` : ''})`;
};

const buildVideoTitleValues = (fileName: string, videoBps: number): Record<string, string> => {
  const filename = sceneToSpaced((fileName.split('/').pop() || '').replace(/\.[^.]+$/, '')
    .replace(/-TdarrCacheFile-[a-zA-Z0-9_-]+/gi, ''));
  const isBracketedMovieTitle = /^\[[^\]]+\](?!\s)/.test(filename) && /\(\d{4}(?:-\d{4})?\)/.test(filename);

  const epCodeMatch = filename.match(/\b(S\d{2}[\s]?E\d{2,4}(?:[-+]E\d{2,4})?)\b/i);
  const episodeCode = epCodeMatch ? epCodeMatch[1].toUpperCase() : '';
  let seriesTitle = '';
  let episodeTitle = '';
  if (epCodeMatch) {
    seriesTitle = fixDots(filename.substring(0, filename.indexOf(epCodeMatch[1]))).replace(/[-\s]+$/, '').trim();
    const afterCode = filename.substring(filename.indexOf(epCodeMatch[1]) + epCodeMatch[1].length);
    episodeTitle = stripAllTokens(fixDots(afterCode.replace(/[[(].*$/, '').replace(/^\s*-\s*/, '')).trim());
  } else {
    seriesTitle = stripAllTokens(fixDots(filename
      .replace(new RegExp('\\([^)]*(?:WEB|Bluray|Remux|HDTV|HEVC|H\\.264|AV1|HDR|DDP|AC3|DTS|TrueHD|FLAC|Opus'
        + '|\\d{3,4}p)[^)]*\\)', 'gi'), '')
      .replace(/\(\d{4}(?:-\d{4})?\)/g, '')));
  }

  let source = '';
  if (/\b(BDRemux|BD[-\s]?Remux|BluRay[-\s]?Remux|Remux)\b/i.test(filename)) source = 'Bluray';
  else if (/\b(BDRip|BluRay|Blu-Ray|Bluray)\b|\bBD(?=[-\s]?\d{3,4}p)/i.test(filename)) source = 'Bluray';
  else if (/\b(WEB-DL|WEBDL|WEBRip|WEB-Rip|WEB)\b/i.test(filename)) source = 'WEB';
  else if (/\bHDTV\b/i.test(filename)) source = 'HDTV';

  let releaseGroup = '';
  const techInParens = 'WEB|Bluray|Remux|HDTV|PDTV|DVD|SDTV|HEVC|H\\.264|AV1|HDR|DDP|AC3|DTS|TrueHD|FLAC|Opus'
    + '|\\d{3,4}p';
  const parenGroupMatch = filename.match(new RegExp(`\\(([^()]*(?:${techInParens})[^()]*)\\)`, 'i'));
  if (parenGroupMatch) {
    const inner = parenGroupMatch[1];
    const lastSepIdx = inner.lastIndexOf(' - ');
    if (lastSepIdx !== -1) {
      let candidate = inner.slice(lastSepIdx + 3).trim();
      const stuckPrefix = candidate.match(new RegExp('^(\\d{3,4}p|HEVC|H\\.264|AVC|AV1|WEBDL|WEBRip|WEB|BluRay|Bluray'
        + '|Remux|HDTV|Opus|FLAC|DTS|TrueHD|AC3|EAC3|DDP|AAC)-(.+)$', 'i'));
      if (stuckPrefix) [, , candidate] = stuckPrefix;
      if (candidate.length >= 2 && !isTechToken(candidate) && !/\s{2,}/.test(candidate)) releaseGroup = candidate;
    }
  }
  if (!releaseGroup && !isBracketedMovieTitle) {
    const leadingBracketMatch = filename.match(/^\[([^\]]+)\]\s*/);
    if (leadingBracketMatch && !isTechToken(leadingBracketMatch[1].trim())) {
      releaseGroup = leadingBracketMatch[1].trim();
    }
  }
  if (!releaseGroup) {
    const groupName = '[a-zA-Z0-9\\u0400-\\u04FF_-]+(?: [a-zA-Z0-9\\u0400-\\u04FF_-]+)*';
    const techPrefix = '(?:\\d{3,4}p|HEVC|H\\.264|AVC|AV1|WEBDL|WEBRip|WEB|BluRay|Bluray|Remux|HDTV|Opus|FLAC|DTS'
      + '|TrueHD|AC3|EAC3|DDP|AAC)';
    const m = filename.match(new RegExp(`(?:${techPrefix}-)+(${groupName})$`, 'i'));
    if (m && m[1].trim().length >= 2 && !isTechToken(m[1])) releaseGroup = m[1].trim();
  }
  if (/^sonarr$/i.test(releaseGroup.trim())) releaseGroup = '';

  const titleParts = epCodeMatch ? [episodeCode, episodeTitle] : [seriesTitle];
  return {
    title: titleParts.filter(Boolean).join(' - '),
    seriesTitle,
    episodeCode,
    episodeTitle,
    releaseGroup,
    bitrate: formatVideoBitrate(videoBps),
    source,
  };
};

const buildAudioTitle = (stream: Stream, atmosLayout: boolean): string => {
  const br = streamBitrate(stream);
  const bitrateLabel = br > 0 ? `${roundTo16(br)}kbps` : '';
  const isAtmos = /atmos/i.test(`${stream.profile || ''} ${(stream.tags && stream.tags.title) || ''}`);
  if (!atmosLayout || !isAtmos) return bitrateLabel;
  const channels = parseInt(stream.channels || 2, 10);
  const layoutLabels: Record<number, string> = {
    8: '7.1', 6: '5.1', 2: '2.0', 1: '1.0',
  };
  return [bitrateLabel, layoutLabels[channels] || `${channels}ch`].filter(Boolean).join(' - ');
};

interface IsubSize {
  resY: number,
  mainStyle: string,
  fontSize: number,
}

const measureAss = (text: string): IsubSize | null => {
  const skipStyle = /sign|title|titre|kara|song|lyric|insert|\b(op|ed)\b|^(op|ed)[\s_\d-]/i;
  const skipText = /\\(pos|move|kf|ko|k|K|clip|iclip|org|p[1-9])/;
  let resX = 0;
  let resY = 0;
  let section = '';
  let styleFmt: string[] | null = null;
  let eventFmt: string[] | null = null;
  const sizes: Record<string, number> = {};
  const counts: Record<string, number> = {};
  text.split(/\r?\n/).forEach((raw) => {
    const l = raw.replace(/^\uFEFF/, '');
    if (/^\[.*\]$/.test(l.trim())) {
      section = l.trim().toLowerCase();
      return;
    }
    let m = l.match(/^PlayResX:\s*(\d+)/i);
    if (m) {
      resX = parseInt(m[1], 10);
      return;
    }
    m = l.match(/^PlayResY:\s*(\d+)/i);
    if (m) {
      resY = parseInt(m[1], 10);
      return;
    }
    if (/^Format:/i.test(l)) {
      const f = l.replace(/^Format:\s*/i, '').split(',').map((x) => x.trim().toLowerCase());
      if (section.includes('styles')) styleFmt = f;
      else if (section.includes('events')) eventFmt = f;
      return;
    }
    if (/^Style:/i.test(l)) {
      const parts = l.replace(/^Style:\s*/i, '').split(',');
      const ni = styleFmt && styleFmt.indexOf('name') >= 0 ? styleFmt.indexOf('name') : 0;
      const si = styleFmt && styleFmt.indexOf('fontsize') >= 0 ? styleFmt.indexOf('fontsize') : 2;
      sizes[(parts[ni] || '').trim()] = parseFloat(parts[si]);
      return;
    }
    if (/^Dialogue:/i.test(l)) {
      const parts = l.replace(/^Dialogue:\s*/i, '').split(',');
      const fmt = (eventFmt || []) as string[];
      const n = fmt.length || 10;
      const sti = fmt.indexOf('style') >= 0 ? fmt.indexOf('style') : 3;
      const dialogue = parts.slice(n - 1).join(',');
      const styleName = (parts[sti] || '').trim().replace(/^\*/, '');
      if (skipStyle.test(styleName) || skipText.test(dialogue)) return;
      counts[styleName] = (counts[styleName] || 0) + 1;
    }
  });
  if (!resY) {
    if (!resX) resY = 288;
    else resY = resX === 1280 ? 1024 : Math.round((resX * 3) / 4);
  }
  const mainStyle = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
  if (!mainStyle || !sizes[mainStyle]) return null;
  return { resY, mainStyle, fontSize: sizes[mainStyle] };
};

const xmlEsc = (v: string): string => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const plugin = (args: IpluginInputArgs): IpluginOutputArgs => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { spawnSync } = require('child_process');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const fs = require('fs');

  const done = { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
  const filePath = args.inputFileObj._id;
  if (!/\.mkv$/i.test(filePath)) {
    args.jobLog('Not an MKV file, skipping.\n');
    return done;
  }

  const rawStreams = (args.inputFileObj.ffProbeData && args.inputFileObj.ffProbeData.streams) || [];
  const streams: Stream[] = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
  const videoStream = streams.find((s) => s.codec_type === 'video'
    && !['mjpeg', 'png'].includes(String(s.codec_name || '').toLowerCase()));
  const audioStreams = streams.filter((s) => s.codec_type === 'audio');
  const subtitleStreams = streams.filter((s) => s.codec_type === 'subtitle');
  const mkvArgs: string[] = [filePath];

  const template = String(args.inputs.videoTemplate).trim();
  if (template && videoStream) {
    const nameSource = (args.originalLibraryFile && args.originalLibraryFile._id) || filePath;
    const fileBitRate = parseInt(String((args.inputFileObj as unknown as Stream).bit_rate || 0), 10);
    const videoBps = streamBitrate(videoStream) || fileBitRate;
    let newTitle = fillTemplate(template, buildVideoTitleValues(nameSource, videoBps));
    const currentTitle = String((videoStream.tags && videoStream.tags.title) || '');
    const cqpMatch = currentTitle.match(/- CQP \d+$/);
    if (cqpMatch && !newTitle.includes('CQP')) newTitle = `${newTitle} ${cqpMatch[0]}`;
    if (newTitle && newTitle !== currentTitle) {
      args.jobLog(`Setting video title: "${newTitle}"\n`);
      mkvArgs.push('--edit', 'track:v1', '--set', `name=${newTitle}`);
    }
  }

  if (args.inputs.setAudioTitles === true) {
    audioStreams.forEach((stream, i) => {
      const newTitle = buildAudioTitle(stream, args.inputs.atmosLayout === true);
      if (!newTitle || newTitle === String((stream.tags && stream.tags.title) || '')) return;
      args.jobLog(`Setting audio track ${i + 1} title: "${newTitle}"\n`);
      mkvArgs.push('--edit', `track:a${i + 1}`, '--set', `name=${newTitle}`);
    });
  }

  let backfilled = false;
  if (args.inputs.backfillSubtitleLanguages === true) {
    const fileObj = args.inputFileObj as unknown as Stream;
    const tracks: Stream[] = (fileObj.mediaInfo && fileObj.mediaInfo.track)
      || (fileObj.meta && fileObj.meta.mediaInfo && fileObj.meta.mediaInfo.track) || [];
    subtitleStreams.forEach((s, i) => {
      const currentLang = String((s.tags && s.tags.language) || '').toLowerCase();
      if (currentLang && currentLang !== 'und') return;
      const mi = tracks.find((t) => String(t.StreamOrder) === String(s.index));
      if (!mi || !mi.Language) return;
      args.jobLog(`Setting language of subtitle track ${i + 1} to ${mi.Language}\n`);
      mkvArgs.push('--edit', `track:s${i + 1}`, '--set', `language-ietf=${mi.Language}`);
      backfilled = true;
    });
  }

  if (mkvArgs.length > 1) {
    const res = spawnSync(args.mkvpropeditPath, mkvArgs, { encoding: 'utf8', timeout: 60000 });
    if (res.status !== 0 && res.status !== 1) {
      args.jobLog(`mkvpropedit failed: ${res.stderr || res.stdout || res.error}\n`);
      throw new Error('mkvpropedit failed');
    }
  } else {
    args.jobLog('Track titles already correct.\n');
  }

  if (args.inputs.measureSubtitles === true && !backfilled) {
    const languages = String(args.inputs.measureLanguages).split(',').map((l) => l.trim().toLowerCase())
      .filter((l) => l.length > 0);
    const formatTags = ((args.inputFileObj.ffProbeData && args.inputFileObj.ffProbeData.format
      && args.inputFileObj.ffProbeData.format.tags) || {}) as Stream;
    const targets = subtitleStreams
      .map((s, i) => ({ s, trackNum: i + 1, lang: String((s.tags && s.tags.language) || '').toLowerCase() }))
      .filter((t) => ['ass', 'ssa'].includes(String(t.s.codec_name || '').toLowerCase()) && languages.includes(t.lang));
    if (Object.keys(formatTags).some((k) => k.toUpperCase() === 'TDARR_SUB_RATIO')) {
      args.jobLog('Subtitle size already measured.\n');
    } else if (targets.length === 0) {
      args.jobLog('No ASS/SSA subtitles to measure.\n');
    } else {
      const results: string[] = [];
      const small: string[] = [];
      targets.forEach((t) => {
        const extract = spawnSync(args.ffmpegPath, ['-nostdin', '-v', 'error', '-i', filePath, '-map', `0:${t.s.index}`,
          '-t', '600', '-c', 'copy', '-f', 'ass', '-'],
        { encoding: 'utf8', timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
        const size = extract.status === 0 ? measureAss(extract.stdout) : null;
        if (!size) {
          args.jobLog(`Could not measure subtitle track ${t.trackNum}\n`);
          return;
        }
        const ratio = size.fontSize / size.resY;
        const entry = `s${t.trackNum} ${t.lang} ${ratio.toFixed(3)} ${size.mainStyle}`;
        results.push(entry);
        if (ratio < Number(args.inputs.smallThreshold)) small.push(entry);
      });
      if (results.length > 0) {
        const merged: Record<string, string> = {};
        Object.keys(formatTags).forEach((k) => {
          if (!/^TDARR_SUB_(RATIO|SMALL)$/i.test(k)) merged[k] = String(formatTags[k]);
        });
        merged.TDARR_SUB_RATIO = results.join('; ');
        if (small.length) merged.TDARR_SUB_SMALL = small.join('; ');
        const simples = Object.keys(merged).map((k) => `    <Simple>\n      <Name>${xmlEsc(k)}</Name>\n`
          + `      <String>${xmlEsc(merged[k])}</String>\n    </Simple>\n`).join('');
        const tagFile = `${filePath}.tdarr_subtags.xml`;
        fs.writeFileSync(tagFile, '<?xml version="1.0" encoding="UTF-8"?>\n'
          + `<!DOCTYPE Tags SYSTEM "matroskatags.dtd">\n<Tags>\n  <Tag>\n${simples}  </Tag>\n</Tags>\n`);
        const res = spawnSync(args.mkvpropeditPath, [filePath, '--tags', `global:${tagFile}`], { encoding: 'utf8' });
        fs.unlinkSync(tagFile);
        const smallText = small.length ? ` | TDARR_SUB_SMALL=${merged.TDARR_SUB_SMALL}` : '';
        args.jobLog(res.status === 0 || res.status === 1
          ? `TDARR_SUB_RATIO=${merged.TDARR_SUB_RATIO}${smallText}\n`
          : `Writing subtitle size tags failed: ${res.stderr}\n`);
      }
    }
  }

  return done;
};

export {
  buildAudioTitle,
  buildVideoTitleValues,
  details,
  fillTemplate,
  measureAss,
  plugin,
};
