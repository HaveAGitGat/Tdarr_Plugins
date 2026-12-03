import fileMoveOrCopy from '../../../../FlowHelpers/1.0.0/fileMoveOrCopy';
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
      defaultValue: '${title} (${year}) [${version}] (${notes}) '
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
      defaultValue: 'eng,swe',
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
      defaultValue: 'true',
      inputUI: {
        type: 'switch',
      },
      tooltip: 'Tell Sonarr/Radarr to rescan the series or movie after renaming.',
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

const TECH_IN_PARENS = 'WEB|Bluray|Remux|HDTV|PDTV|DVD|SDTV|HEVC|H\\.264|H\\.265|x26[45]|AV1|HDR|DDP|AC3|DTS'
  + '|TrueHD|FLAC|Opus|\\d{3,4}p';

const TECH_TOKEN_RE = new RegExp('^(?:\\d{3,4}p|4k|8k|hevc|h\\.?26[45]|avc|x26[45]|av1|vp9|vp8|webdl|web-?dl|webrip'
  + '|web-?rip|web|bluray|blu-?ray|bdrip|bdremux|bd|remux|hdtv|pdtv|sdtv|dvd|hdcam|opus|flac'
  + '|dts(?:-?hd)?(?:-?ma|-?hra)?|dts:x|truehd|atmos|ac3|eac3|ddp\\d?(?:\\.\\d)?|dd\\+?|aac|mp3|pcm|alac'
  + '|hdr10\\+?|hdr|dv|hlg|multi-?audio|dual-?audio|multi|dual|uhd|hybrid|repack|proper|real|rerip)$', 'i');
const isTechToken = (str: string): boolean => TECH_TOKEN_RE.test((str || '').trim());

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

const stripTechTags = (s: string): string => s
  .replace(/\b(BDRip|BDRemux|BluRay|Blu-Ray|Bluray|WEB-DL|WEBDL|WEBRip|WEB-Rip|HDTV|PDTV|SDTV|HDCAM|DVD)\b/gi, '')
  .replace(/\b(AMZN|DSNP|NF|CR|UHD|Hybrid|REMUX)\b/gi, '')
  .replace(/\biT\b/g, '')
  .replace(/\bWEB[-]?\b/gi, '')
  .replace(/\b(H\.264|x264|AVC|H\.265|x265|HEVC|AV1)\b/gi, '')
  .replace(/\b(TrueHD|DTS-HD MA|DTS-HD HRA|DTS-HD|DTS:X|Atmos)\b/gi, '')
  .replace(/\b(EAC3|AC3|FLAC|AAC|MP3)\b/gi, '')
  .replace(/\bOpus(\s+\d[\d.]*ch)?\b/gi, '')
  .replace(/\bDDP(\s*\d[\d.]*)?/gi, '')
  .replace(/\bHDR10\+?\b/gi, '')
  .replace(/\bHDR\b/gi, '')
  .replace(/\bDolby\s*Vision\b/gi, '')
  .replace(/(?<![a-zA-Z])DV(?![a-zA-Z])/g, '')
  .replace(/\bHLG\b/gi, '')
  .replace(/\b\d{3,4}p\b/gi, '')
  .replace(/\b\d+[\s.]\d+\b/gi, '')
  .replace(/\b\d+ch\b/gi, '')
  .replace(/\d+x\d+/gi, '')
  .replace(/,?\s*Dual[-\s]*Audio\b/gi, '')
  .replace(/,?\s*Multi[-\s]*Audio\b/gi, '')
  .replace(/,?\s*(?:Multi-?Subs?|MSubs?)/gi, '')
  .replace(/,?\s*Multiple Subtitle/gi, '')
  .replace(/\s*\+\s*/g, ' ')
  .trim()
  .replace(/^[,\-\s]+|[,\-\s]+$/g, '')
  .trim();

const removeTokens = (input: string): string => {
  let name = input;
  const patterns: [RegExp, string][] = [
    [/\b(Rus|Eng|Ger|Fre|Spa|Ita|Por|Jpn|Chi|Kor|Ara|Pol|Dut|Swe|Nor|Dan|Fin|Tur|Heb|Hin|Vie|Tha)\b/g, ''],
    [/\b(TV-MA|TV-14|TV-PG|TV-G|TV-Y7|TV-Y|MA15\+|R18\+|M15\+|NC-17|PG-13|MA)\b/g, ''],
    [/\bH\.?264\b/gi, ''], [/\bH\s264\b/gi, ''], [/\bx264\b/gi, ''], [/\bAVC\b/gi, ''],
    [/\bH\.?265\b/gi, ''], [/\bH\s265\b/gi, ''], [/\bx265\b/gi, ''], [/\bHEVC\b/gi, ''], [/\bAV1\b/gi, ''],
    [/\bHi10P?\b/gi, ''], [/\b10bit\b/gi, ''], [/\b[248]K\b/gi, ''],
    [/\b(WEB-DL|WEBDL|WEBRip|WEB-Rip|WEB|BluRay|Blu-Ray|Bluray|BDRip|BDRemux|BD)[-\s]?(?=\d{3,4}p)/gi, ''],
    [new RegExp('\\b(AMZN|DSNP|NF|CR|WEB-DL|WEBDL|WEBRip|WEB-Rip|BluRay|Blu-Ray|Bluray|BDRemux|BD[-\\s]?Remux'
      + '|BluRay[-\\s]?Remux|REMUX|BDRip|BD|UHD|Hybrid|HDTV|PDTV|DVD|SDTV|HDCAM)\\b', 'gi'), ''],
    [/\biT\b/g, ''], [/(?<![a-zA-Z])WEB(?![-a-zA-Z])/g, ''], [/\b(?:REPACK|PROPER|RERIP)\d?\b/g, ''],
    [/\bREAL\b/g, ''], [/\bDDPA\b/gi, ''], [/(?<![a-zA-Z])MAX(?![a-zA-Z])/g, ''],
    [/(?<![SE]\d)\bv[2-9]\b(?!\d)/gi, ''], [/(S\d{2}E\d{2,4}(?:[-+]E\d{2,4})?)v\d+/gi, '$1'],
    [/\bVOSTFR\b/gi, ''], [/\bVOSTA\b/gi, ''], [/\bVOSTDE\b/gi, ''], [/\bVOSTES\b/gi, ''], [/\bVFF\b/g, ''],
    [/(?<![a-zA-Z])VF(?![a-zA-Z])/g, ''], [/\bMSubs?\b/gi, ''], [/\bMulti-?Subs?\b/gi, ''],
    [/\bDTS[-\s]?HD[-\s]?MA\b/gi, ''], [/\bDTS[-\s]?HD[-\s]?HRA\b/gi, ''], [/\bDTS[-\s]?HD\b/gi, ''],
    [/\bDTS:X\b/gi, ''], [/\bDTS\b/gi, ''], [/\bTrueHD\b/gi, ''], [/\bAtmos\b/gi, ''],
    [/\bDDP\s*5[\s.]?1\b/gi, ''], [/\bDDP\s*2[\s.]?0\b/gi, ''], [/\bDDP\b/gi, ''], [/\bDD\+\b/gi, ''],
    [/\bDD\s*5[\s.]?1\b/gi, ''], [/\bDD\s*7[\s.]?1\b/gi, ''], [/\bDD\s*2[\s.]?0\b/gi, ''], [/\bDD\b/gi, ''],
    [/\bEAC3\b/gi, ''], [/\bAC3\s*5[\s.]?1\b/gi, ''], [/\bAC3\s*2[\s.]?0\b/gi, ''], [/\bAC3\b/gi, ''],
    [/\bAAC\s*2[\s.]?0\b/gi, ''], [/\bAAC\b/gi, ''], [/\bFLAC\s*2[\s.]?0\b/gi, ''], [/\bFLAC\b/gi, ''],
    [/\bOpus\s*2[\s.]?0\b/gi, ''], [/\bOpus\b/gi, ''], [/\bMP3\b/gi, ''],
    [/\b5[\s.]1\b/gi, ''], [/\b7[\s.]1\b/gi, ''], [/\b2[\s.]0\b/gi, ''],
    [/\bDual-?Audio\b/gi, ''], [/\bDUAL(?!-Audio)\b/gi, ''], [/\bMulti-?Audio\b/gi, ''], [/\bMULTi\b/gi, ''],
    [/\bHDR10\+\b/gi, ''], [/\bHDR10\b/gi, ''], [/\bHDR\b/gi, ''], [/\bDolby\s*Vision\b/gi, ''],
    [/(?<![a-zA-Z])DV(?![a-zA-Z])/g, ''], [/\bHLG\b/gi, ''],
    [/\(\s*[-\s]*\)/g, ''],
  ];
  patterns.forEach(([re, replacement]) => {
    name = name.replace(re, replacement);
  });
  return name.trim();
};

const fillTemplate = (template: string, values: Record<string, string>): string => {
  let out = template.replace(/\$\{(\w+)\}/g, (match, key) => (key in values ? values[key] : match));
  let previous = '';
  while (previous !== out) {
    previous = out;
    out = out
      .replace(/\s+/g, ' ')
      .replace(/([([])\s+/g, '$1')
      .replace(/\s+([)\]])/g, '$1')
      .replace(/\s*-\s*([)\]])/g, '$1')
      .replace(/\(\s*\)|\[\s*\]/g, '');
  }
  return out.trim();
};

const buildCleanName = (fileObj: IfileInfo, opts: IcleanOptions): string => {
  const fileNameOld = fileObj._id;
  const base = fileNameOld.split('/').pop() || '';
  const ext = base.includes('.') ? base.slice(base.lastIndexOf('.')) : '';
  let name = base.slice(0, base.length - ext.length);

  // Scene-style names (Show.Name.S01E02.1080p.WEB-DL.DDP5.1.H.264-GROUP) use dots or underscores instead of spaces.
  // They are rewritten into the Sonarr/Radarr style the rest of the parser expects:
  // "Show Name S01E02 Episode Title (1080p WEB-DL DDP5.1 H.264 - GROUP)".
  if (!/\s/.test(name) && (name.match(/[._]/g) || []).length >= 3) {
    name = name
      .replace(/(?<![A-Za-z0-9])([HhXx])\.(26[45])(?![0-9])/g, '$1\u0001$2')
      .replace(/(\d)\.(\d)(?!\d)/g, '$1\u0001$2')
      .replace(/[._]/g, ' ')
      .split('\u0001')
      .join('.')
      .replace(/\s+/g, ' ')
      .trim();
    let sceneGroup = '';
    const sceneGroupMatch = name.match(/-([A-Za-z0-9]+)$/);
    if (sceneGroupMatch && !isTechToken(sceneGroupMatch[1])) {
      [, sceneGroup] = sceneGroupMatch;
      name = name.slice(0, name.length - sceneGroupMatch[0].length);
    }
    const techStart = name.search(new RegExp('\\s(?=(?:\\d{3,4}p|UHD|BluRay|Blu-Ray|BDRip|BRRip|REMUX|WEB-DL|WEBDL'
      + '|WEBRip|WEB|HDTV|DVDRip|x26[45]|H\\.26[45]|HEVC|AVC)(?![A-Za-z0-9]))', 'i'));
    if (techStart > 0) {
      const prefix = name.slice(0, techStart)
        .replace(/^(.+\S)\s((?:19|20)\d{2})(?=\s|$)(?!.*\s(?:19|20)\d{2}(?:\s|$))/, '$1 ($2)');
      const tech = name.slice(techStart).trim();
      name = `${prefix} (${tech}${sceneGroup ? ` - ${sceneGroup}` : ''})`;
    }
  }

  const revTechRe = new RegExp(`\\(([^()]*(?:${TECH_IN_PARENS})[^()]*)\\)\\s*$`, 'i');
  const revParen = (name.match(revTechRe) || [])[1] || '';
  const revOutside = revParen ? name.replace(revTechRe, '') : name;
  const repackMatch = revParen.match(/\b(?:REPACK|PROPER|RERIP)(\d)?\b/i)
    || revOutside.match(/\b(?:REPACK|PROPER|RERIP)(\d)?\b/);
  let repackNum = 0;
  if (repackMatch) {
    repackNum = repackMatch[1] ? parseInt(repackMatch[1], 10) : 1;
  }
  if (!repackNum && (/\bREAL\b/i.test(revParen) || /\bREAL\b/.test(revOutside))) repackNum = 1;
  const versionMatch = revParen.match(/\bv([2-9])\b/i)
    || revOutside.match(/(?:S\d{2}E\d{2,4}|\b\d{2,4})v([2-9])\b/i)
    || revOutside.match(/(?<![SE]\d)\bv([2-9])\b(?!\d)/);
  const versionNum = versionMatch ? parseInt(versionMatch[1], 10) : 0;
  const versionTag = versionNum ? `v${versionNum}` : '';
  let repackTag = '';
  if (repackNum > 1) repackTag = `REPACK${repackNum}`;
  else if (repackNum) repackTag = 'REPACK';

  const isBracketedMovieTitle = /^\[[^\]]+\](?!\s)/.test(name) && /\(\d{4}(?:-\d{4})?\)/.test(name);

  const rawStreams = (fileObj.ffProbeData && fileObj.ffProbeData.streams) || [];
  const streams: Stream[] = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
  const videoCodecs = ['hevc', 'h264', 'av1', 'vp9', 'vp8', 'mpeg2video', 'mpeg4'];
  const audioCodecs = ['eac3', 'ac3', 'aac', 'truehd', 'dts', 'flac', 'opus', 'mp3', 'alac', 'vorbis'];
  const codecOf = (s: Stream): string => String(s.codec_name || '').toLowerCase();

  const videoStream = streams.find((s) => s.codec_type === 'video'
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
    if (/\bHEVC\b|\b[xh]\.?265\b/i.test(name)) codecFamily = 'hevc';
    else if (/\bAV1\b/i.test(name)) codecFamily = 'av1';
    else if (/\b[xh]\.?264\b|\bAVC\b/i.test(name)) codecFamily = 'h264';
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

  const probeBlob = JSON.stringify(fileObj.ffProbeData || {}).toLowerCase();
  let hdrTag = '';
  if (videoStream) {
    const transfer = String(videoStream.color_transfer || '').toLowerCase();
    const primaries = String(videoStream.color_primaries || '').toLowerCase();
    const sideDataList: Stream[] = Array.isArray(videoStream.side_data_list) ? videoStream.side_data_list : [];
    const sideHas = (text: string): boolean => sideDataList
      .some((s) => String(s.side_data_type || '').toLowerCase().includes(text));

    const hasDV = sideHas('dovi') || sideHas('dolby') || /\bDV\b/.test(fileNameOld)
      || probeBlob.includes('dovi') || probeBlob.includes('dolby vision');
    const hasHDR10Plus = sideHas('hdr10+ dynamic metadata');
    const hasHDR10 = transfer === 'smpte2084' || primaries === 'bt2020'
      || (!!fileObj.mediaInfo && JSON.stringify(fileObj.mediaInfo).includes('HDR10'));
    const hasHLG = transfer === 'arib-std-b67';

    if (hasDV && hasHDR10Plus) hdrTag = 'HDR10+ DV';
    else if (hasDV && hasHDR10) hdrTag = 'HDR10 DV';
    else if (hasDV) hdrTag = 'DV';
    else if (hasHDR10Plus) hdrTag = 'HDR10+';
    else if (hasHDR10) hdrTag = 'HDR10';
    else if (hasHLG) hdrTag = 'HLG';
  }
  if (!hdrTag) {
    if (/\bHDR10\+\b/i.test(name)) hdrTag = 'HDR10+';
    else if (/\bHDR10\s+DV\b|\bDV\s+HDR10\b/i.test(name)) hdrTag = 'HDR10 DV';
    else if (/\bHDR10\+\s+DV\b|\bDV\s+HDR10\+\b/i.test(name)) hdrTag = 'HDR10+ DV';
    else if (/\bHDR10\b/i.test(name)) hdrTag = 'HDR10';
    else if (/\bDolby\s*Vision\b/i.test(name)) hdrTag = 'DV';
    else if (/(?<![a-zA-Z])DV(?![a-zA-Z])/.test(name)) hdrTag = 'DV';
    else if (/\bHLG\b/i.test(name)) hdrTag = 'HLG';
    else if (/\bHDR\b/i.test(name)) hdrTag = 'HDR';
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
        if (isDtsX) codecLabel = 'DTS:X';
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

      if (codecLabel === 'DTS:X') audioTag = channels >= 6 ? `DTS:X ${channelLabel}` : 'DTS:X';
      else if (isLossless) audioTag = channels >= 6 ? `${codecLabel} ${channelLabel}` : codecLabel;
      else audioTag = `${codecLabel} ${channelLabel}`;

      if (isAtmos && !/atmos/i.test(audioTag)) audioTag = `${audioTag} Atmos`;
    }
  }

  let releaseGroupTag = '';
  let sourceTag = '';
  if (/\b(BDRemux|BD[-\s]?Remux|BluRay[-\s]?Remux|Remux)\b/i.test(name)) sourceTag = 'Remux';
  else if (/\b(BDRip|BluRay|Blu-Ray|Bluray)\b|\bBD(?=[-\s]?\d{3,4}p)/i.test(name)) sourceTag = 'Bluray';
  else if (/\b(WEB-DL|WEBDL)\b/i.test(name)) sourceTag = 'WEBDL';
  else if (/\b(WEBRip|WEB-Rip)\b/i.test(name)) sourceTag = 'WEBRip';
  else if (/\bWEB\b/i.test(name)) sourceTag = 'WEB';
  else if (/\bHDTV\b/i.test(name)) sourceTag = 'HDTV';
  else if (/\bPDTV\b/i.test(name)) sourceTag = 'PDTV';
  else if (/\bDVD\b/i.test(name)) sourceTag = 'DVD';
  else if (/\bSDTV\b/i.test(name)) sourceTag = 'SDTV';
  else if (/\bHDCAM\b/i.test(name)) sourceTag = 'HDCAM';

  let year = '';
  const yearMatch = name.match(/\((\d{4}(?:-\d{4})?)\)/);
  if (yearMatch) {
    [, year] = yearMatch;
    name = name.replace(yearMatch[0], '').trim();
  }

  const editionPattern = new RegExp('\\b(Extended\\s+Cut|Director(?:\'?s)?\\s+Cut|Theatrical(?:\\s+Cut)?|Unrated'
    + '|Uncut|Special\\s+Edition|Ultimate\\s+Edition|Redux)\\b', 'gi');
  let editionTag = '';
  const editionMatch = name.match(editionPattern);
  if (editionMatch) {
    editionTag = editionMatch[0].replace(/\s+/g, ' ').trim();
    name = name.replace(editionPattern, '').trim();
  }

  const stuckGroupPattern = new RegExp(
    `\\s-([^\\s()][^()]*?)\\s*(?=\\([^()]*(?:${TECH_IN_PARENS})[^()]*\\)\\s*$)`,
    'i',
  );
  const stuckGroupMatch = name.match(stuckGroupPattern);
  if (stuckGroupMatch) {
    const candidate = stuckGroupMatch[1].trim();
    if (candidate.length >= 2 && !isTechToken(candidate) && !/\s{2,}/.test(candidate)) {
      releaseGroupTag = candidate;
      name = name.replace(stuckGroupPattern, '').trim();
    }
  }

  name = name.replace(new RegExp(`\\(([^()]*(?:${TECH_IN_PARENS})[^()]*)\\)`, 'gi'), (match, inner: string) => {
    const lastSepIdx = inner.lastIndexOf(' - ');
    if (lastSepIdx !== -1) {
      let candidate = inner.slice(lastSepIdx + 3).trim();
      const stuckPrefix = candidate.match(new RegExp('^(\\d{3,4}p|HEVC|H\\.264|H\\.265|x26[45]|AVC|AV1|WEBDL|WEBRip'
        + '|WEB|BluRay|Bluray|Remux|HDTV|Opus|FLAC|DTS|TrueHD|AC3|EAC3|DDP|AAC)-(.+)$', 'i'));
      if (stuckPrefix) [, , candidate] = stuckPrefix;
      if (candidate.length >= 2 && !isTechToken(candidate) && !/\s{2,}/.test(candidate) && !releaseGroupTag) {
        releaseGroupTag = candidate;
      }
    }
    return '';
  }).trim();

  name = name
    .replace(/[(]\s*(?:Multi[-\s]?Subs?|MSubs?|Multiple Subtitles?|Dual[-\s]?Audio|Multi[-\s]?Audio)\s*[)]/gi, '')
    .trim();
  let notes = '';
  const parenMatch = name.match(/\(([^()]+)\)\s*$/);
  if (parenMatch) {
    notes = stripTechTags(parenMatch[1]);
    name = name.replace(/\(([^()]+)\)\s*$/, '').trim();
  }

  if (!editionTag && videoStream) {
    const rawTitle = String((videoStream.tags && videoStream.tags.title) || '');
    const embeddedEdition = rawTitle.match(editionPattern);
    if (embeddedEdition) editionTag = embeddedEdition[0].replace(/\s+/g, ' ').trim();
  }

  name = name.replace(/(S\d{2}E\d{2,4}(?:[-+]E\d{2,4})?)[\s._-]*Episode[\s._]*\d{1,3}\b\.?/gi, '$1');

  const epTitleSep = '\x00EP_TITLE_SEP\x00';
  const epSepRegex = /(S\d{2}E\d{2,4}(?:[-+]E\d{2,4})?)[\s-]*(\S)/i;
  if (epSepRegex.test(name)) name = name.replace(epSepRegex, `$1${epTitleSep}$2`);

  const leadingBracketMatch = name.match(/^\[([^\]]+)\]\s*/);
  if (leadingBracketMatch && !isBracketedMovieTitle && !releaseGroupTag
    && !isTechToken(leadingBracketMatch[1].trim())) {
    releaseGroupTag = leadingBracketMatch[1].trim();
  }
  if (!isBracketedMovieTitle) name = name.replace(/^\[[^\]]+\]\s*/g, '');
  name = name.replace(/\[[A-F0-9]{6,8}\]/gi, '');

  const groupName = '[a-zA-Z0-9\\u0400-\\u04FF_.-]+(?: [a-zA-Z0-9\\u0400-\\u04FF_.-]+)*';
  const techPrefix = '(?:\\d{3,4}p|HEVC|H\\.264|H\\.265|x26[45]|AVC|AV1|WEBDL|WEBRip|WEB|BluRay|Bluray|Remux|HDTV'
    + '|Opus|FLAC|DTS|TrueHD|AC3|EAC3|DDP|AAC)';
  const groupChainRegex = new RegExp(`(?:${techPrefix}-)+(${groupName})$`, 'i');
  const releaseGroupMatch = name.match(groupChainRegex);
  if (releaseGroupMatch && releaseGroupMatch[1].trim().length >= 2 && !releaseGroupTag
    && !isTechToken(releaseGroupMatch[1])) {
    releaseGroupTag = releaseGroupMatch[1].trim();
    name = name.replace(groupChainRegex, '').trim();
  }

  name = removeTokens(name);

  const hasEpisodeTitle = name.includes(epTitleSep);
  const epCodeMatch = name.match(/S\d{2}[\s]?E\d{2,4}(?:[-+]E\d{2,4})?/i);
  if (epCodeMatch) {
    name = name.replace(epCodeMatch[0], epCodeMatch[0].replace(/S(\d{2})\s+E(\d{2,4})/, 'S$1E$2'));
    const epCodeIdx = name.indexOf(epCodeMatch[0].replace(/S(\d{2})\s+E(\d{2,4})/, 'S$1E$2'));
    const rawTitlePart = name.substring(0, epCodeIdx);
    const titlePart = rawTitlePart.replace(/\s*-\s*$/, '').trim();
    const titleHasHyphen = /\s-\s/.test(titlePart);
    const hasHyphenBeforeEp = /\s+-\s*$/.test(rawTitlePart);
    const needsHyphen = hasEpisodeTitle || titleHasHyphen;
    if (needsHyphen && !hasHyphenBeforeEp) name = name.replace(/\s+(?=S\d{2}E\d{2})/i, ' - ');
    else if (!needsHyphen && hasHyphenBeforeEp) name = name.replace(/\s+-\s+(?=S\d{2}E\d{2})/i, ' ');
  }
  name = name.split(epTitleSep).join(' - ');

  name = name.replace(/\b(Mr|Mrs|Ms|Dr|St|Jr|Sr|Prof|vs)\.(?=\s)/gi, '$1DOT');
  name = name.replace(/\.([a-z]{2,4})(?=\s|-|pt|$)/gi, 'DOT$1');
  name = name.replace(/[._]/g, ' ');
  name = name.replace(/DOT/g, '.');
  if (!isBracketedMovieTitle) name = name.replace(/\[[^\]]*\]/g, '');
  name = name.replace(/\s*\+\s*/g, ' ').trim();
  name = name.replace(/\s+/g, ' ').trim();
  name = name.replace(/[\s-]+$/, '').trim();
  name = name.replace(/\s+-+\s*$/, '').trim();
  name = name.replace(/(\s+-){2,}/g, ' -').trim();
  name = name.replace(/-{2,}/g, '-');
  name = name.replace(/\s-\s-\s/g, ' - ');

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
  const resMatch = name.match(/\b(480p|576p|720p|1080p|1440p|2160p)\b/i);
  const resolution = resMatch ? resMatch[0] : (resMap[fileObj.video_resolution || ''] || '');
  const sourceResolution = sourceTag && resolution ? `${sourceTag}-${resolution}` : sourceTag || resolution;

  if (!releaseGroupTag || /^(sonarr|radarr|lidarr|readarr)$/i.test(releaseGroupTag.trim())) {
    releaseGroupTag = opts.unknownGroup;
  }

  if (resMatch) name = name.replace(resMatch[0], '').replace(/\s+/g, ' ').trim();
  name = name.replace(/\s+-\s+$/, '').trim();

  let movieVersion = '';
  if (versionTag) {
    const epVer = /(S\d{2}E\d{2,4}(?:[-+]E\d{2,4})?)(?![v\d])/i;
    if (epVer.test(name)) name = name.replace(epVer, `$1${versionTag}`);
    else movieVersion = versionTag;
  }

  return fillTemplate(opts.template, {
    title: name,
    year,
    version: movieVersion,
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
    releaseGroup: releaseGroupTag,
  }) + ext;
};

const sniffEncoder = (filePath: string): string => {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const fs = require('fs');
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(32 * 1024 * 1024);
    const n = fs.readSync(fd, buf, 0, buf.length, 0);
    fs.closeSync(fd);
    const b = buf.subarray(0, n);
    if (b.includes('x265 (build')) return 'x265';
    if (b.includes('x264 - core')) return 'x264';
    return 'none';
  } catch (err) {
    return 'unreadable';
  }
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
