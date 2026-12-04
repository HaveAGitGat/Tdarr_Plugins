import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

const details = (): IpluginDetails => ({
  name: 'Fill Subtitle Languages & Measure ASS Size',
  description: `
  Fills in the language of subtitle tracks that have none (or "und") from Tdarr's MediaInfo scan, and measures the
  dialogue font size of ASS/SSA subtitles so files with hard to read subtitles can be found.
  The size is stored in TDARR_SUB_RATIO and TDARR_SUB_SMALL file tags. The subtitles themselves are not changed.
  Only changes MKV files, in place with mkvpropedit.
  `,
  style: {
    borderColor: 'orange',
  },
  tags: 'subtitle',
  isStartPlugin: false,
  pType: '',
  requiresVersion: '2.11.01',
  sidebarPosition: -1,
  icon: '',
  inputs: [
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
      TDARR_SUB_RATIO file tag. Tracks below the threshold are also listed in a TDARR_SUB_SMALL tag.`,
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

interface IsubSize {
  resY: number,
  mainStyle: string,
  fontSize: number,
}

// Styles and lines that aren't dialogue: signs, titles, karaoke, songs, and anything positioned or drawn by hand.
const SKIP_STYLE = /sign|title|titre|kara|song|lyric|insert|\b(op|ed)\b|^(op|ed)[\s_\d-]/i;
const SKIP_TEXT = /\\(pos|move|kf|ko|k|K|clip|iclip|org|p[1-9])/;

// Finds the style used by most dialogue lines and returns its font size and the script's canvas height.
const measureAss = (text: string): IsubSize | null => {
  let resX = 0;
  let resY = 0;
  let section = '';
  let styleFmt: string[] = [];
  let eventFmt: string[] = [];
  const sizes: Record<string, number> = {};
  const counts: Record<string, number> = {};
  text.split(/\r?\n/).forEach((raw) => {
    const line = raw.replace(/^\uFEFF/, '');
    const [key, ...rest] = line.split(':');
    const value = rest.join(':').trim();
    if (/^\[.*\]$/.test(line.trim())) {
      section = line.trim().toLowerCase();
    } else if (/^PlayResX$/i.test(key)) {
      resX = parseInt(value, 10);
    } else if (/^PlayResY$/i.test(key)) {
      resY = parseInt(value, 10);
    } else if (/^Format$/i.test(key)) {
      const fields = value.split(',').map((x) => x.trim().toLowerCase());
      if (section.includes('styles')) styleFmt = fields;
      else if (section.includes('events')) eventFmt = fields;
    } else if (/^Style$/i.test(key)) {
      const parts = value.split(',');
      const nameIdx = styleFmt.includes('name') ? styleFmt.indexOf('name') : 0;
      const sizeIdx = styleFmt.includes('fontsize') ? styleFmt.indexOf('fontsize') : 2;
      sizes[(parts[nameIdx] || '').trim()] = parseFloat(parts[sizeIdx]);
    } else if (/^Dialogue$/i.test(key)) {
      const parts = value.split(',');
      const fieldCount = eventFmt.length || 10;
      const styleIdx = eventFmt.includes('style') ? eventFmt.indexOf('style') : 3;
      const dialogue = parts.slice(fieldCount - 1).join(',');
      const styleName = (parts[styleIdx] || '').trim().replace(/^\*/, '');
      if (SKIP_STYLE.test(styleName) || SKIP_TEXT.test(dialogue)) return;
      counts[styleName] = (counts[styleName] || 0) + 1;
    }
  });
  // ASS defaults when PlayResY is missing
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
  const fileObj = args.inputFileObj as unknown as Stream;
  const rawStreams = (fileObj.ffProbeData && fileObj.ffProbeData.streams) || [];
  const streams: Stream[] = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
  const subtitleStreams = streams.filter((s) => s.codec_type === 'subtitle');
  const runMkvpropedit = (mkvArgs: string[]): boolean => {
    const res = spawnSync(args.mkvpropeditPath, [filePath, ...mkvArgs], { encoding: 'utf8', timeout: 60000 });
    if (res.status === 0 || res.status === 1) return true;
    args.jobLog(`mkvpropedit failed: ${res.stderr || res.stdout || res.error}\n`);
    return false;
  };

  if (args.inputs.backfillSubtitleLanguages === true) {
    const tracks: Stream[] = (fileObj.mediaInfo && fileObj.mediaInfo.track)
      || (fileObj.meta && fileObj.meta.mediaInfo && fileObj.meta.mediaInfo.track) || [];
    const langArgs: string[] = [];
    subtitleStreams.forEach((s, i) => {
      const currentLang = String((s.tags && s.tags.language) || '').toLowerCase();
      if (currentLang && currentLang !== 'und') return;
      const mi = tracks.find((t) => String(t.StreamOrder) === String(s.index));
      if (!mi || !mi.Language) return;
      args.jobLog(`Setting language of subtitle track ${i + 1} to ${mi.Language}\n`);
      // "language" sets both the old ISO 639-2 element that ffprobe reads and the IETF one.
      langArgs.push('--edit', `track:s${i + 1}`, '--set', `language=${mi.Language}`);
    });
    if (langArgs.length > 0) {
      if (!runMkvpropedit(langArgs)) throw new Error('mkvpropedit failed');
      // The scan is out of date now, so measuring waits for the next run.
      return done;
    }
  }

  if (args.inputs.measureSubtitles !== true) return done;
  const languages = String(args.inputs.measureLanguages).split(',').map((l) => l.trim().toLowerCase())
    .filter((l) => l.length > 0);
  const formatTags = ((fileObj.ffProbeData && fileObj.ffProbeData.format && fileObj.ffProbeData.format.tags)
    || {}) as Stream;
  const targets = subtitleStreams
    .map((s, i) => ({ s, trackNum: i + 1, lang: String((s.tags && s.tags.language) || '').toLowerCase() }))
    .filter((t) => ['ass', 'ssa'].includes(String(t.s.codec_name || '').toLowerCase()) && languages.includes(t.lang));
  if (Object.keys(formatTags).some((k) => k.toUpperCase() === 'TDARR_SUB_RATIO')) {
    args.jobLog('Subtitle size already measured.\n');
    return done;
  }
  if (targets.length === 0) {
    args.jobLog('No ASS/SSA subtitles to measure.\n');
    return done;
  }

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
  if (results.length === 0) return done;

  // mkvpropedit replaces all global tags, so the existing ones are written back too.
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
  const written = runMkvpropedit(['--tags', `global:${tagFile}`]);
  fs.unlinkSync(tagFile);
  const smallText = small.length ? ` | TDARR_SUB_SMALL=${merged.TDARR_SUB_SMALL}` : '';
  if (written) args.jobLog(`TDARR_SUB_RATIO=${merged.TDARR_SUB_RATIO}${smallText}\n`);
  return done;
};

export {
  details,
  measureAss,
  plugin,
};
