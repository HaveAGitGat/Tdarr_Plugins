import {
  closeSync, openSync, promises as fsp, readSync,
} from 'fs';
import fileMoveOrCopy from '../../../../FlowHelpers/1.0.0/fileMoveOrCopy';
import { fileExists } from '../../../../FlowHelpers/1.0.0/fileUtils';
import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
/* eslint-disable no-template-curly-in-string */
const details = (): IpluginDetails => ({
  name: 'Clean Media Renames',
  description: `
  Rebuilds a messy release filename into a clean one, for example
  "Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv" becomes
  "Show Name - S01E02 - Episode Title (WEBDL-1080p H.264 DDP 5.1 - GROUP).mkv".
  Source, resolution, HDR, video codec, audio, repack, version, edition and release group are read from the
  filename and the file itself, and put back in the order set by the template.
  Use it after Replace Original File, so the original file is renamed.
  Sonarr/Radarr are optional: they are used to find the original release name and to rescan after renaming.
  `,
  style: {
    borderColor: 'green',
  },
  tags: 'video',
  isStartPlugin: false,
  pType: '',
  requiresVersion: '2.11.01',
  sidebarPosition: -1,
  icon: '',
  inputs: [
    {
      label: 'Filename Template',
      name: 'template',
      type: 'string',
      defaultValue: '${title} (${year}) {${edition}} [${version}] (${notes}) '
        + '(${audioLanguages} ${sourceResolution} ${repack} ${hdr} ${videoCodec} ${audioCodec} - ${releaseGroup})',
      inputUI: {
        type: 'text',
      },
      tooltip: `The new filename without extension. Empty tokens are removed together with any brackets
      or parentheses left empty around them.
      \\nTokens:\\n
      \${title} - title, with " - SxxExx - Episode Title" for episodes
      \${year} - year or year range
      \${version} - v2, v3... for movies (for episodes it is added to the episode code)
      \${notes} - leftover text from the last parentheses, like an edition note
      \${audioLanguages} - Dual-Audio or Multi-Audio
      \${source} \${resolution} \${sourceResolution} - e.g. WEBDL, 1080p, WEBDL-1080p
      \${repack} \${hdr} \${videoCodec} \${audioCodec} \${releaseGroup} \${edition}`,
    },
    {
      label: 'Primary Languages',
      name: 'primaryLanguages',
      type: 'string',
      defaultValue: 'eng',
      inputUI: {
        type: 'text',
      },
      tooltip: `Comma separated audio language codes. Dual-Audio/Multi-Audio is only added when
      one of these languages is present, plus one other language (Dual) or two or more (Multi).`,
    },
    {
      label: 'Unknown Release Group',
      name: 'unknownGroup',
      type: 'string',
      defaultValue: 'UnknownGroup',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Used when no release group is found. Leave empty to leave the group out.',
    },
    {
      label: 'Detect Encoder From File',
      name: 'detectEncoder',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: `Read the first 32 MB of the file to check if it was encoded with x264 or x265.
      If not, the generic codec name (H.264, HEVC) is used, so re-encoded files are not labelled x265.`,
    },
    {
      label: 'Sonarr URL',
      name: 'sonarrUrl',
      type: 'string',
      defaultValue: '',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Optional, e.g. http://192.168.1.10:8989. Leave empty to skip Sonarr.',
    },
    {
      label: 'Sonarr API Key',
      name: 'sonarrApiKey',
      type: 'string',
      defaultValue: '',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Sonarr > Settings > General > Security.',
    },
    {
      label: 'Radarr URL',
      name: 'radarrUrl',
      type: 'string',
      defaultValue: '',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Optional, e.g. http://192.168.1.10:7878. Leave empty to skip Radarr.',
    },
    {
      label: 'Radarr API Key',
      name: 'radarrApiKey',
      type: 'string',
      defaultValue: '',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Radarr > Settings > General > Security.',
    },
    {
      label: 'Look Up Release Name',
      name: 'lookUpRelease',
      type: 'boolean',
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: `Ask Sonarr/Radarr for the original release name from their import history,
      to find the original video codec (x264, x265...) when the filename has none.`,
    },
    {
      label: 'Rescan After Rename',
      name: 'rescan',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Tell Sonarr/Radarr to rescan the series or movie after renaming.'
        + ' Off by default; you can also use Notify Radarr or Sonarr after this plugin.',
    },
    {
      label: 'Dry Run',
      name: 'dryRun',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Only write the new filename to the job log, without renaming.',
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

interface IcleanOptions {
  template: string,
  primaryLanguages: string[],
  unknownGroup: string,
  sourceTitle: string | null,
  sniffEncoder: () => string,
}

interface IfileInfo {
  _id: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ffProbeData: any,
  video_resolution?: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mediaInfo?: any,
}

// Words that only appear in the technical part of a release name: resolution, source and video codec.
const TECH_WORDS = '\\d{3,4}p|UHD|Blu-?Ray|BDRip|BRRip|BD|Remux|WEB-?DL|WEB-?Rip|WEB|HDTV|PDTV|SDTV|DVD\\w*|HDCAM'
  + '|x26[45]|H\\.?26[45]|HEVC|AVC|AV1';
const isTechWord = (word: string): boolean => new RegExp(`^(?:${TECH_WORDS})$`, 'i').test(word.trim());
const hasTechWord = (text: string): boolean => new RegExp(`(?:^|[^A-Za-z0-9])(?:${TECH_WORDS})(?![A-Za-z0-9])`, 'i')
  .test(text);

// Tags scene names put between the title and the technical part, for example "Title.2020.REPACK.MULTi.1080p".
const CLEAR_TAGS = 'REPACK\\d?|RERIP|v[2-9]|Dual-?Audio|Multi-?Audio|MSubs?|Multi-?Subs?|HDR10\\+?|HDR|HLG|10bit|Hi10P?'
  + '|AMZN|DSNP|ATVP';
const LANGUAGE_TAGS = 'Rus|Eng|Ger|Fre|Spa|Ita|Por|Jpn|Chi|Kor|Ara|Pol|Dut|Swe|Nor|Dan|Fin|Tur|Heb|Hin|Vie|Tha';
const CLEAR_TAG = new RegExp(`\\s+(?:${CLEAR_TAGS})$`, 'i');
// These are also ordinary words ("Deal With It", "Mad Max"), so only the exact scene spelling counts, and a language
// only next to another one.
const EXACT_TAG = new RegExp('\\s+(?:PROPER|REAL|iNTERNAL|INTERNAL|MULTi|MULTI|DUAL|DL|DV|NF|CR|MAX|HULU|iT'
  + `|(?:${LANGUAGE_TAGS})(?:\\s+(?:${LANGUAGE_TAGS}))+)$`);
// After the year no title words follow, so there any spelling counts.
const TAGS_AFTER_YEAR = new RegExp('(?<=\\S\\s+\\(?(?:19|20)\\d{2}\\)?)'
  + `(?:\\s+(?:${CLEAR_TAGS}|PROPER|REAL|INTERNAL|MULTI|DUAL|DL|DV|NF|CR|MAX|HULU|iT|${LANGUAGE_TAGS}))+$`, 'i');
const findTag = (title: string): RegExpMatchArray | null => title.match(TAGS_AFTER_YEAR) || title.match(CLEAR_TAG)
  || title.match(EXACT_TAG);

// Each source: how to find it in the technical part and the name to use.
const SOURCES: [RegExp, string][] = [
  [/remux/i, 'Remux'],
  [/blu-?ray|bdrip|brrip|\bbd\b/i, 'Bluray'],
  [/web-?dl/i, 'WEBDL'],
  [/web-?rip/i, 'WEBRip'],
  [/\bweb\b/i, 'WEB'],
  [/hdtv/i, 'HDTV'],
  [/pdtv/i, 'PDTV'],
  [/dvd/i, 'DVD'],
  [/sdtv/i, 'SDTV'],
  [/hdcam/i, 'HDCAM'],
];

const EDITION = new RegExp('\\b(Extended\\s+(?:Cut|Edition)|Director(?:\'?s)?\\s+Cut|Theatrical(?:\\s+Cut)?|Unrated'
  + '|Uncut|Special\\s+Edition|Ultimate\\s+Edition|Redux)\\b', 'i');

// Between the title and the year only an edition in brackets counts, "Movie (Extended) (2020)". Without brackets it
// can be part of the title.
const BRACKETED_EDITION = new RegExp(`\\s*[([{]\\s*(${EDITION.source}|Extended)\\s*[)\\]}]\\s*$`, 'i');

const CODEC_GENERIC: Record<string, string> = { hevc: 'HEVC', h264: 'H.264', av1: 'AV1' };
const CODEC_FAMILY: Record<string, string> = {
  x265: 'hevc', 'H.265': 'hevc', HEVC: 'hevc', x264: 'h264', 'H.264': 'h264', AV1: 'av1',
};
const CODEC_NORM: Record<string, string> = {
  x265: 'x265', x264: 'x264', h265: 'H.265', h264: 'H.264', avc: 'H.264', hevc: 'HEVC', av1: 'AV1',
};
const findCodecToken = (s: string | null): string | null => {
  const m = String(s || '').match(/(?<![A-Za-z0-9])(x26[45]|h[ ._]?26[45]|hevc|avc|av1)(?![A-Za-z0-9])/i);
  return m ? (CODEC_NORM[m[1].toLowerCase().replace(/[ ._]/g, '')] || null) : null;
};

const losslessCodecs = ['flac', 'alac', 'truehd', 'mlp', 'pcm_s16le', 'pcm_s24le', 'pcm_s32le', 'pcm_bluray'];

// Scene names use dots or underscores instead of spaces. Dots in "H.264" and "5.1" are kept.
const undot = (name: string): string => name
  .replace(/([HhXx])\.(26[45])/g, '$1@@$2')
  .replace(/(?<!\d)(\d)\.(\d)(?!\d)/g, '$1@@$2')
  .replace(/[._]/g, ' ')
  .replace(/@@/g, '.')
  .replace(/\s+/g, ' ')
  .trim();

// "Show.Name.S01E02" and "Alien.1979.1080p" have few dots, but an episode code or a tech word gives them away
const isDotted = (name: string): boolean => !/\s/.test(name) && /[._]/.test(name) && (
  (name.match(/[._]/g) || []).length >= 3 || /S\d{2}E\d{2}/i.test(name) || hasTechWord(name)
);

const isGroup = (group: string): boolean => group.length >= 2 && !isTechWord(group)
  && !/^(sonarr|radarr|lidarr|readarr)$/i.test(group);

interface InameParts {
  title: string,
  tech: string,
  group: string,
}

// Splits a filename (without extension) into the title, the technical part and the release group.
// "Show - S01E02 - Title (WEBDL-1080p H.264 - GROUP)", "Show - S01E02 - Title [WEBDL-1080p][x264]-GROUP" and
// "Show.S01E02.Title.1080p.WEB-DL.x264-GROUP" all give the title "Show - S01E02 - Title" or "Show S01E02 Title".
const splitName = (fileName: string): InameParts => {
  let name = fileName;
  let group = '';

  // "[Group] Show - 01 (1080p) [ABCD1234]", but not "[Title] (2020)" or "[Title] 2 (2020)"
  const leading = name.match(new RegExp('^\\[([^\\]]+)\\]([\\s._]*)(?=[^(\\[]*\\p{L})', 'u'));
  const leadingIsTech = !!leading && hasTechWord(leading[1]);
  if (leading) {
    if (isGroup(leading[1].trim()) && !leadingIsTech) group = leading[1].trim();
    name = name.slice(leading[0].length);
  }
  name = name.replace(/\s*\[[A-F0-9]{8}\]\s*$/i, '');
  if (isDotted(name)) name = undot(name);

  // The technical part starts at the first bracket with a tech word in it, or else at the first tech word.
  let techStart = -1;
  const bracketRe = /[([][^()[\]]*[)\]]/g;
  let bracket = bracketRe.exec(name);
  while (bracket && techStart === -1) {
    if (hasTechWord(bracket[0])) techStart = bracket.index;
    bracket = bracketRe.exec(name);
  }
  if (techStart === -1) {
    // "Web" is a title word ("Charlotte's Web"), releases write the source as "WEB" or "web"
    const techRe = new RegExp(`\\s(?:${TECH_WORDS})(?![A-Za-z0-9])`, 'gi');
    let firstTech = techRe.exec(name);
    while (firstTech && firstTech[0].trim() === 'Web') firstTech = techRe.exec(name);
    if (firstTech) techStart = firstTech.index;
  }
  let title = (techStart > 0 ? name.slice(0, techStart) : name).trim();
  let tech = techStart > 0 ? name.slice(techStart).trim() : '';

  // Scene tags right before the technical part belong to it.
  let tag = findTag(title);
  while (tag && techStart > 0) {
    tech = `${tag[0].trim()} ${tech}`;
    title = title.slice(0, tag.index).trim();
    tag = findTag(title);
  }

  // Release group: after the last " - " inside the bracket, as "-GROUP" at the very end, or as " -GROUP" stuck to
  // the end of the title. Avoid splitting hyphenated audio tags like "DTS-X-GRP" into group "X-GRP".
  const techForGroup = tech.replace(/\bDTS-(?:X|HD(?:-(?:MA|HRA))?)\b/gi, (m) => m.replace(/-/g, ' '));
  let hasOtherGroup = false;
  const inBracket = tech.match(/ - ([^()[\]]+)[)\]]/);
  const trailing = techForGroup.match(/-([A-Za-z0-9][\w.-]*)$/);
  const stuck = title.match(/\s-([^\s()-][^()]*)$/);
  if (inBracket) {
    const candidate = inBracket[1].trim().replace(new RegExp(`^(?:(?:${TECH_WORDS})-)+`, 'i'), '');
    if (isGroup(candidate)) {
      group = candidate;
      hasOtherGroup = true;
    }
    tech = tech.replace(inBracket[0], ')');
  } else if (trailing && isGroup(trailing[1])) {
    [, group] = trailing;
    hasOtherGroup = true;
    tech = tech.slice(0, trailing.index);
  } else if (stuck && isGroup(stuck[1].trim()) && techStart > 0) {
    group = stuck[1].trim();
    hasOtherGroup = true;
    title = title.slice(0, stuck.index).trim();
  }
  // With a group at the end too, the first bracket is part of the title: "[Title] 3 Subtitle (2020) (1080p - GROUP)"
  if (leading && hasOtherGroup && !leadingIsTech) title = `[${leading[1]}]${leading[2] ? ' ' : ''}${title}`;
  return { title, tech, group };
};

const MEDIA_ID = /\s*(?:\{(?:imdb|tmdb|tvdb)(?:id)?-\w+\}|\[(?:imdb|tmdb|tvdb)(?:id)?-\w+\])/gi;

// Characters some filesystems don't allow are left out, unless the current name already has them, "Title:sub"
const fillTemplate = (template: string, values: Record<string, string>, currentName: string): string => {
  let out = template.replace(/\$\{(\w+)\}/g, (match, key) => (key in values ? values[key] : match));
  let previous = '';
  while (previous !== out) {
    previous = out;
    out = out
      .replace(/\s+/g, ' ')
      .replace(/([([{])\s+/g, '$1')
      .replace(/\s+([)\]}])/g, '$1')
      .replace(/\s*-\s*([)\]}])/g, '$1')
      .replace(/\(\s*\)|\[\s*\]|\{\s*\}/g, '');
  }
  return out.replace(/[<>:"/\\|?*]/g, (char) => (currentName.includes(char) ? char : '')).replace(/\s+/g, ' ').trim();
};

const buildCleanName = (fileObj: IfileInfo, opts: IcleanOptions): string => {
  const fileNameOld = fileObj._id;
  const base = fileNameOld.split('/').pop() || '';
  const ext = base.includes('.') ? base.slice(base.lastIndexOf('.')) : '';
  const stem = base.slice(0, base.length - ext.length);
  const parts = splitName(stem);
  const { tech } = parts;
  let name = parts.title;

  const repackMatch = tech.match(/\b(?:REPACK|PROPER|RERIP)(\d)?\b/i);
  let repackNum = 0;
  if (repackMatch) repackNum = repackMatch[1] ? parseInt(repackMatch[1], 10) : 1;
  else if (/\bREAL\b/.test(tech)) repackNum = 1;
  let repackTag = '';
  if (repackNum > 1) repackTag = `REPACK${repackNum}`;
  else if (repackNum) repackTag = 'REPACK';

  // "v2" in the technical part, or stuck to the episode number: "S01E02v2", "- 05v2"
  const versionMatch = tech.match(/\bv([2-9])\b/i) || name.match(/(?:S\d{2}E\d{2,4}|\b\d{2,4})v([2-9])\b/i);
  const versionTag = versionMatch ? `v${versionMatch[1]}` : '';
  name = name.replace(/(S\d{2}E\d{2,4}(?:[-+]?E\d{2,4})*|\b\d{2,4})v[2-9]\b/gi, '$1');

  const rawStreams = (fileObj.ffProbeData && fileObj.ffProbeData.streams) || [];
  const streams: Stream[] = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
  const videoCodecs = ['hevc', 'h264', 'av1', 'vp9', 'vp8', 'mpeg2video', 'mpeg4'];
  const audioCodecs = ['eac3', 'ac3', 'aac', 'truehd', 'dts', 'flac', 'opus', 'mp3', 'alac', 'vorbis'];
  const codecOf = (s: Stream): string => String(s.codec_name || '').toLowerCase();

  const videoStream = streams.find((s) => (s.codec_type === 'video' && Number(s.disposition?.attached_pic) !== 1)
    || (videoCodecs.includes(codecOf(s)) && codecOf(s) !== 'mjpeg'));
  const allAudioStreams = streams.filter((s) => s.codec_type === 'audio' || audioCodecs.includes(codecOf(s)));

  let audioStream: Stream | null = null;
  if (allAudioStreams.length > 0) {
    audioStream = allAudioStreams.reduce((best, s) => (
      parseInt(s.channels || 0, 10) > parseInt(best.channels || 0, 10) ? s : best));
  }

  const audioLanguages = allAudioStreams.map((s) => String((s.tags && s.tags.language) || '').toLowerCase());
  const hasPrimaryLanguage = audioLanguages.some((l) => opts.primaryLanguages.includes(l));
  const distinctAudioLanguages: string[] = [];
  audioLanguages.forEach((l) => {
    if (l !== '' && !distinctAudioLanguages.includes(l)) distinctAudioLanguages.push(l);
  });
  let audioLanguagesTag = '';
  if (hasPrimaryLanguage && distinctAudioLanguages.length >= 3) audioLanguagesTag = 'Multi-Audio';
  else if (hasPrimaryLanguage && distinctAudioLanguages.length === 2) audioLanguagesTag = 'Dual-Audio';

  let codecFamily = '';
  if (videoStream) {
    const c = codecOf(videoStream);
    if (c.includes('hevc') || c.includes('265')) codecFamily = 'hevc';
    else if (c.includes('av1')) codecFamily = 'av1';
    else if (c.includes('h264') || c.includes('264') || c.includes('avc')) codecFamily = 'h264';
  }
  if (!codecFamily) {
    if (/\bHEVC\b|\b[xh]\.?265\b/i.test(stem)) codecFamily = 'hevc';
    else if (/\bAV1\b/i.test(stem)) codecFamily = 'av1';
    else if (/\b[xh]\.?264\b|\bAVC\b/i.test(stem)) codecFamily = 'h264';
  }

  let videoCodecTag = '';
  if (codecFamily) {
    const generic = CODEC_GENERIC[codecFamily];
    const orig = findCodecToken(base) || findCodecToken(opts.sourceTitle);
    const sniffed = (!orig || orig === 'x264' || orig === 'x265') ? opts.sniffEncoder() : 'skip';
    const encoderInStream = sniffed === 'x264' || sniffed === 'x265';
    if (orig) {
      if (CODEC_FAMILY[orig] !== codecFamily) videoCodecTag = generic;
      else if ((orig === 'x264' || orig === 'x265') && sniffed === 'none') videoCodecTag = generic;
      else videoCodecTag = orig;
    } else if (encoderInStream && CODEC_FAMILY[sniffed] === codecFamily) videoCodecTag = sniffed;
    else videoCodecTag = generic;
  }

  // An SDR file can still have HDR in its name or leftover Dolby Vision data from before a transcode. bt2020-10 is not
  // counted as SDR because some Dolby Vision 8.4 files use it.
  const transfer = String(videoStream?.color_transfer || '').toLowerCase().replace('unknown', '');
  const isSdr = !!transfer && !['smpte2084', 'arib-std-b67', 'bt2020-10'].includes(transfer);
  const nameHasHdr10Plus = /\bHDR10\+(?!\w)/i.test(stem);
  const mediaInfoText = JSON.stringify(fileObj.mediaInfo || {});
  let hdrTag = '';
  if (videoStream) {
    const sideDataList: Stream[] = Array.isArray(videoStream.side_data_list) ? videoStream.side_data_list : [];
    const sideHas = (text: string): boolean => sideDataList
      .some((s) => String(s.side_data_type || '').toLowerCase().includes(text));

    const hasHDR10 = !isSdr && (transfer === 'smpte2084'
      || mediaInfoText.includes('HDR10') || mediaInfoText.includes('SMPTE ST 2094 App 4'));
    // Compatibility id 2 is Dolby Vision with an SDR base layer (profile 8.2)
    const hasDV = isSdr ? sideDataList.some((s) => s.dv_bl_signal_compatibility_id === 2)
      : sideHas('dovi') || sideHas('dolby') || /dovi|dolby vision/i.test(JSON.stringify(videoStream))
        || ((!!transfer || hasHDR10) && /\bDV\b/.test(stem));
    // ffprobe only shows HDR10+ on frames, not on the stream. MediaInfo does show it, so the filename only counts when
    // MediaInfo has no HDR details.
    const hasHDR10Plus = !isSdr && (/HDR10\+|SMPTE ST 2094 App 4/.test(mediaInfoText)
      || sideHas('hdr10+ dynamic metadata')
      || (hasHDR10 && nameHasHdr10Plus && !mediaInfoText.includes('HDR_Format')));
    const hasHLG = transfer === 'arib-std-b67';

    if (hasDV && hasHDR10Plus) hdrTag = 'HDR10+ DV';
    else if (hasDV && hasHDR10) hdrTag = 'HDR10 DV';
    else if (hasDV) hdrTag = 'DV';
    else if (hasHDR10Plus) hdrTag = 'HDR10+';
    else if (hasHDR10) hdrTag = 'HDR10';
    else if (hasHLG) hdrTag = 'HLG';
  }
  if (!hdrTag && !isSdr) {
    if (/\bHDR10\+\s+DV\b|\bDV\s+HDR10\+(?!\w)/i.test(stem)) hdrTag = 'HDR10+ DV';
    else if (nameHasHdr10Plus) hdrTag = 'HDR10+';
    else if (/\bHDR10\s+DV\b|\bDV\s+HDR10\b/i.test(stem)) hdrTag = 'HDR10 DV';
    else if (/\bHDR10\b/i.test(stem)) hdrTag = 'HDR10';
    else if (/\bDolby\s*Vision\b/i.test(stem)) hdrTag = 'DV';
    else if (/(?<![a-zA-Z])DV(?![a-zA-Z])/.test(stem)) hdrTag = 'DV';
    else if (/\bHLG\b/i.test(stem)) hdrTag = 'HLG';
    else if (/\bHDR\b/i.test(stem)) hdrTag = 'HDR';
  }

  let audioTag = '';
  if (audioStream) {
    const codec = codecOf(audioStream);
    const channels = parseInt(audioStream.channels || 2, 10);
    const isLossless = losslessCodecs.includes(codec);
    if (isLossless || channels > 2) {
      const profile = String(audioStream.profile || '').toLowerCase();
      // only the track itself counts: the filename and other tracks can mention Atmos/DTS:X after a transcode
      const trackText = `${profile} ${String((audioStream.tags && audioStream.tags.title) || '').toLowerCase()}`;
      const isAtmos = /atmos/.test(trackText);
      const isDtsX = /dts:?x/.test(trackText);

      let codecLabel = codec.toUpperCase();
      if (codec === 'eac3') codecLabel = 'DDP';
      else if (codec === 'ac3') codecLabel = 'AC3';
      else if (codec === 'truehd') codecLabel = 'TrueHD';
      else if (codec === 'dts') {
        if (isDtsX) codecLabel = 'DTS-X';
        else if (profile.includes('dts-hd ma')) codecLabel = 'DTS-HD MA';
        else if (profile.includes('dts-hd hra')) codecLabel = 'DTS-HD HRA';
        else codecLabel = 'DTS';
      } else if (codec === 'flac') codecLabel = 'FLAC';
      else if (codec === 'alac') codecLabel = 'ALAC';
      else if (codec.startsWith('pcm')) codecLabel = 'PCM';
      else if (codec === 'opus') codecLabel = 'Opus';

      let channelLabel = `${channels}ch`;
      if (channels === 8) channelLabel = '7.1';
      else if (channels === 6) channelLabel = '5.1';
      else if (channels === 2) channelLabel = '2.0';

      if (codecLabel === 'DTS-X') audioTag = channels >= 6 ? `DTS-X ${channelLabel}` : 'DTS-X';
      else if (isLossless) audioTag = channels >= 6 ? `${codecLabel} ${channelLabel}` : codecLabel;
      else audioTag = `${codecLabel} ${channelLabel}`;

      if (isAtmos && !/atmos/i.test(audioTag)) audioTag = `${audioTag} Atmos`;
    }
  }

  const found = SOURCES.find(([re]) => re.test(tech));
  const sourceTag = found ? found[1] : '';

  // Split year first so edition words inside the main title (e.g. "Uncut Gems") are never stripped.
  let year = '';
  let afterYear = '';
  const parenYear = name.match(/\((\d{4}(?:-\d{4})?)\)/);
  // Without parentheses only at the end or before an edition, so "Desert Run 2099 - S01E03 - Title" keeps its number
  const bareYearRe = new RegExp(`\\s((?:19|20)\\d{2})(?=$|\\s+(?:${EDITION.source}|Extended$))`, 'gi');
  let bareYear: RegExpExecArray | null = null;
  let nextYear = bareYearRe.exec(name);
  while (nextYear) {
    bareYear = nextYear;
    nextYear = bareYearRe.exec(name);
  }
  const yearMatch = parenYear || bareYear;
  if (yearMatch && yearMatch.index !== undefined) {
    [, year] = yearMatch;
    let beforeYear = name.slice(0, yearMatch.index).trim();
    afterYear = name.slice(yearMatch.index + yearMatch[0].length).trim();
    // Move an edition from before the year to after it, where the other names have it
    const preYearEdition = beforeYear.match(BRACKETED_EDITION);
    if (preYearEdition && preYearEdition.index) {
      beforeYear = beforeYear.slice(0, preYearEdition.index);
      afterYear = `(${preYearEdition[1]}) ${afterYear}`.trim();
    }
    name = beforeYear;
  }

  // Media server IDs like "{imdb-tt1234567}" and "[tmdbid-123]" stay right after the year
  let idTag = '';
  if (year && opts.template.includes('(${year})')) {
    const ids = afterYear.match(MEDIA_ID) || [];
    idTag = ids.map((id) => id.trim()).join(' ');
    afterYear = afterYear.replace(MEDIA_ID, ' ').trim();
  }

  const templateUsesEdition = opts.template.includes('${edition}');
  let editionTag = '';
  // "{edition-Final Cut}" is how Plex and Radarr write any edition, "{Final Cut}" is how the default template does
  const bracedEdition = afterYear.match(/\{(?:edition-)?([^{}]+)\}/i);
  const postYearEdition = afterYear.match(EDITION) || afterYear.match(/(?<=^|[([{]\s*)Extended(?=$|\s*[)\]}])/i);
  if (bracedEdition) {
    editionTag = bracedEdition[1].trim();
    afterYear = afterYear.replace(bracedEdition[0], templateUsesEdition ? ' ' : ` ${editionTag} `)
      .replace(/\s+/g, ' ').trim();
  } else if (postYearEdition) {
    editionTag = postYearEdition[0].replace(/\s+/g, ' ').trim();
    if (templateUsesEdition) {
      const escEdition = postYearEdition[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      afterYear = afterYear.replace(new RegExp(`[({\\[]?\\s*${escEdition}\\s*[)}\\]]?`, 'i'), '').trim();
    } else if (!opts.template.includes('${notes}')) {
      // no token to put it in, so keep it as a plain part of the title
      afterYear = afterYear.replace(/[([{]\s*([^()[\]{}]+?)\s*[)\]}]/, '$1');
    }
  } else {
    const techEdition = tech.match(EDITION);
    if (techEdition) editionTag = techEdition[0].replace(/\s+/g, ' ').trim();
  }
  if (!editionTag && videoStream) {
    const embeddedEdition = String((videoStream.tags && videoStream.tags.title) || '').match(EDITION);
    // the track title can hold the movie title, so "Uncut" is not an edition in "Uncut Gems"
    const isInTitle = !!embeddedEdition && parts.title.toLowerCase().includes(embeddedEdition[0].toLowerCase());
    if (embeddedEdition && !isInTitle) editionTag = embeddedEdition[0].replace(/\s+/g, ' ').trim();
  }
  if (afterYear) name = `${name} ${afterYear}`.trim();

  // Whatever is left in the last parentheses of the title, like "(Part 2)", goes to ${notes}.
  const audioOrSubsNote = /\(\s*(?:Multi[-\s]?Subs?|MSubs?|Multiple Subtitles?|(?:Dual|Multi)[-\s]?Audio)\s*\)/gi;
  name = name.replace(audioOrSubsNote, '').trim();
  let notes = '';
  const parenMatch = name.match(/\(([^()]+)\)\s*$/);
  if (parenMatch) {
    notes = parenMatch[1].trim();
    name = name.slice(0, parenMatch.index).trim();
  }

  // Episodes: "Show S01E02 Title" becomes "Show - S01E02 - Title", "Episode 2" after the code is dropped.
  name = name.replace(/(S\d{2}E\d{2,4}(?:[-+]?E\d{2,4})*)[\s-]*Episode\s*\d{1,3}\b\.?/gi, '$1');
  const episode = name.match(/S(\d{2})\s?E(\d{2,4}(?:[-+]?E\d{2,4})*)/i);
  if (episode) {
    const code = `S${episode[1]}E${episode[2]}`.toUpperCase();
    const series = name.slice(0, episode.index).replace(/[\s-]+$/, '').trim();
    const episodeTitle = name.slice((episode.index as number) + episode[0].length).replace(/^[\s-]+/, '').trim();
    const needsHyphen = episodeTitle !== '' || /\s-\s/.test(series);
    const seriesSep = needsHyphen ? ' - ' : ' ';
    name = [series, code].filter(Boolean).join(seriesSep) + (episodeTitle ? ` - ${episodeTitle}` : '');
    if (versionTag) name = name.replace(code, `${code}${versionTag}`);
  }
  name = name.replace(/\s+/g, ' ').replace(/[\s-]+$/, '').trim();

  const resMap: Record<string, string> = {
    '480p': '480p',
    '576p': '576p',
    '720p': '720p',
    '1080p': '1080p',
    '1440p': '1440p',
    '4KUHD': '2160p',
    DCI4K: '2160p',
    '8KUHD': '8K',
  };
  const resMatch = tech.match(/\b(480p|576p|720p|1080p|1440p|2160p)\b/i);
  const resolution = resMatch ? resMatch[1] : (resMap[fileObj.video_resolution || ''] || '');
  const sourceResolution = sourceTag && resolution ? `${sourceTag}-${resolution}` : sourceTag || resolution;

  const template = idTag ? opts.template.replace('(${year})', '(${year}) ${idTag}') : opts.template;
  return fillTemplate(template, {
    title: name,
    idTag,
    year,
    version: episode ? '' : versionTag,
    notes,
    edition: editionTag,
    audioLanguages: audioLanguagesTag,
    source: sourceTag,
    resolution,
    sourceResolution,
    repack: repackTag,
    hdr: hdrTag,
    videoCodec: videoCodecTag,
    audioCodec: audioTag,
    releaseGroup: parts.group || opts.unknownGroup,
  }, base) + ext;
};

const sniffEncoder = (filePath: string): string => {
  let fd = -1;
  try {
    fd = openSync(filePath, 'r');
    const buf = Buffer.alloc(32 * 1024 * 1024);
    const n = readSync(fd, buf, 0, buf.length, 0);
    const b = buf.subarray(0, n);
    if (b.includes('x265 (build')) return 'x265';
    if (b.includes('x264 - core')) return 'x264';
    return 'none';
  } catch (err) {
    return 'unreadable';
  } finally {
    if (fd !== -1) closeSync(fd);
  }
};

// A name that only differs in case is the same file on a case-insensitive filesystem
const isSameFile = async (a: string, b: string): Promise<boolean> => {
  if (a.toLowerCase() !== b.toLowerCase()) return false;
  const [statA, statB] = await Promise.all([fsp.stat(a), fsp.stat(b)]);
  return statA.ino === statB.ino && statA.dev === statB.dev;
};

interface Iarr {
  url: string,
  key: string,
}

const arrBase = (url: unknown): string => {
  const u = String(url || '').trim();
  return u ? `${u.replace(/\/+$/, '').replace(/\/api\/v3$/, '')}/api/v3` : '';
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const arrGet = async (args: IpluginInputArgs, arr: Iarr, query: string): Promise<any> => {
  if (!arr.url || !arr.key) return null;
  try {
    const res = await args.deps.axios({
      method: 'get', url: `${arr.url}${query}`, headers: { 'X-Api-Key': arr.key }, timeout: 10000,
    });
    return res.data;
  } catch (err) {
    args.jobLog(`Sonarr/Radarr request failed: ${(err as Error).message}\n`);
    return null;
  }
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const latestImport = (history: any, filter: (record: any) => boolean): string | null => {
  const records = history && Array.isArray(history.records) ? history.records : history;
  if (!Array.isArray(records)) return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let best: any = null;
  records.forEach((r) => {
    if (r.eventType !== 'downloadFolderImported' || !filter(r)) return;
    if (!best || String(r.date) > String(best.date)) best = r;
  });
  return best ? best.sourceTitle : null;
};

const lookUpSourceTitle = async (
  args: IpluginInputArgs,
  sonarr: Iarr,
  radarr: Iarr,
  filePath: string,
): Promise<string | null> => {
  const base = filePath.split('/').pop() || '';
  if (/S\d{2,4}E\d{2,4}/i.test(base)) {
    const parsed = await arrGet(args, sonarr, `/parse?path=${encodeURIComponent(filePath)}`);
    if (parsed && parsed.series && Array.isArray(parsed.episodes) && parsed.episodes.length) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ids = parsed.episodes.map((e: any) => e.id);
      const history = await arrGet(args, sonarr, `/history/series?seriesId=${parsed.series.id}`);
      return latestImport(history, (r) => ids.includes(r.episodeId));
    }
    return null;
  }
  const parsed = await arrGet(args, radarr, `/parse?title=${encodeURIComponent(base.replace(/\.[^.]+$/, ''))}`);
  if (parsed && parsed.movie && parsed.movie.id) {
    const history = await arrGet(args, radarr, `/history/movie?movieId=${parsed.movie.id}`);
    return latestImport(history, () => true);
  }
  return null;
};

const rescan = async (args: IpluginInputArgs, sonarr: Iarr, radarr: Iarr, filePath: string): Promise<void> => {
  const targets = [
    {
      arr: sonarr, list: 'series', cmd: 'RescanSeries', idKey: 'seriesId',
    },
    {
      arr: radarr, list: 'movie', cmd: 'RescanMovie', idKey: 'movieId',
    },
  ].filter((t) => t.arr.url && t.arr.key);
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    // eslint-disable-next-line no-await-in-loop
    const items = await arrGet(args, t.arr, `/${t.list}`);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const hit = Array.isArray(items) ? items.find((item: any) => item.path && filePath.startsWith(`${item.path}/`))
      : null;
    if (hit) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await args.deps.axios({
          method: 'post',
          url: `${t.arr.url}/command`,
          headers: { 'X-Api-Key': t.arr.key, 'Content-Type': 'application/json' },
          data: { name: t.cmd, [t.idKey]: hit.id },
          timeout: 10000,
        });
        args.jobLog(`Sent ${t.cmd} for ${hit.title}\n`);
      } catch (err) {
        args.jobLog(`${t.cmd} failed: ${(err as Error).message}\n`);
      }
      return;
    }
  }
  if (targets.length > 0) {
    args.jobLog(`No matching series or movie found in Sonarr/Radarr for ${filePath} (check path mappings).\n`);
  }
};

const plugin = async (args: IpluginInputArgs): Promise<IpluginOutputArgs> => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  const filePath = args.inputFileObj._id;
  const sonarr = { url: arrBase(args.inputs.sonarrUrl), key: String(args.inputs.sonarrApiKey).trim() };
  const radarr = { url: arrBase(args.inputs.radarrUrl), key: String(args.inputs.radarrApiKey).trim() };

  const sourceTitle = args.inputs.lookUpRelease === true
    ? await lookUpSourceTitle(args, sonarr, radarr, filePath)
    : null;
  if (sourceTitle) args.jobLog(`Original release: ${sourceTitle}\n`);

  const newBase = buildCleanName(args.inputFileObj as unknown as IfileInfo, {
    template: String(args.inputs.template),
    primaryLanguages: String(args.inputs.primaryLanguages).split(',')
      .map((l) => l.trim().toLowerCase()).filter((l) => l.length > 0),
    unknownGroup: String(args.inputs.unknownGroup).trim(),
    sourceTitle,
    sniffEncoder: () => (args.inputs.detectEncoder === true ? sniffEncoder(filePath) : 'skip'),
  });
  const newPath = `${filePath.slice(0, filePath.lastIndexOf('/') + 1)}${newBase}`;

  if (newPath === filePath) {
    args.jobLog('Filename already clean, no rename needed.\n');
    return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
  }

  if (args.inputs.dryRun === true) {
    args.jobLog(`Dry run, would rename to: ${newBase}\n`);
    return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
  }

  if (await fileExists(newPath) && !await isSameFile(filePath, newPath)) {
    args.jobLog(`Target file already exists, skipping rename to avoid overwriting: ${newPath}\n`);
    return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
  }

  await fileMoveOrCopy({
    operation: 'move',
    sourcePath: filePath,
    destinationPath: newPath,
    args,
    requireSourceDeletion: true,
  });
  args.jobLog(`Renamed to: ${newBase}\n`);

  if (args.inputs.rescan === true) {
    await rescan(args, sonarr, radarr, newPath);
  }

  return {
    outputFileObj: { ...args.inputFileObj, _id: newPath },
    outputNumber: 1,
    variables: args.variables,
  };
};

export {
  buildCleanName,
  details,
  plugin,
};
