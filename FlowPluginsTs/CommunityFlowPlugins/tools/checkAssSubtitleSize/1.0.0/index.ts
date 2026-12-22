import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { CLI } from '../../../../FlowHelpers/1.0.0/cliUtils';
import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

const details = (): IpluginDetails => ({
  name: 'Check ASS Subtitle Size',
  description: `
  Measures the dialogue font size of ASS/SSA subtitle tracks as a share of the script canvas height.
  Output 1: at least one measured track is below the small threshold.
  Output 2: all measured tracks are at or above the threshold, or there was no ASS/SSA track that could be measured.
  Stores the results in flow variables (assSubtitleRatio and assSubtitleSmall) so downstream plugins can use them.
  Optionally writes TDARR_SUB_RATIO and TDARR_SUB_SMALL tags to MKV files, in place, while preserving existing tags.
  The subtitles themselves are not modified.
  `,
  style: {
    borderColor: 'orange',
  },
  tags: 'subtitle',
  isStartPlugin: false,
  pType: '',
  requiresVersion: '2.11.01',
  sidebarPosition: -1,
  icon: 'faQuestion',
  inputs: [
    {
      label: 'Subtitle Languages To Measure',
      name: 'measureLanguages',
      type: 'string',
      defaultValue: '',
      inputUI: {
        type: 'text',
      },
      tooltip: `Comma separated subtitle language codes to measure (2 or 3 letter codes, e.g. eng,jpn).
      Leave empty to measure all ASS/SSA subtitle tracks. Inline \\fs overrides on dialogue lines are not evaluated;
      measurement uses the most common dialogue style's font size.`,
    },
    {
      label: 'Small Subtitle Threshold',
      name: 'smallThreshold',
      type: 'number',
      defaultValue: '0.06',
      inputUI: {
        type: 'text',
      },
      tooltip: 'Font size as a share of the subtitle canvas height below which a track counts as small, e.g. 0.06.',
    },
    {
      label: 'Write MKV Tags',
      name: 'writeTags',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
      },
      tooltip: `Also store TDARR_SUB_RATIO and TDARR_SUB_SMALL in the global tags of the current file,
      in place (MKV only).
      Reads existing XML tags with mkvextract first so existing target levels and tags are preserved;
      skips writing if mkvextract is unavailable.`,
    },
  ],
  outputs: [
    {
      number: 1,
      tooltip: 'Small ASS/SSA subtitle found',
    },
    {
      number: 2,
      tooltip: 'Subtitles OK or no matching ASS/SSA tracks',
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

const langAliases: Record<string, string> = Object.fromEntries((
  'en:eng,ja:jpn,jp:jpn,sv:swe,de:ger,deu:ger,fr:fre,fra:fre,es:spa,it:ita,pt:por,nl:dut,nld:dut,'
  + 'da:dan,no:nor,nb:nor,nob:nor,nn:nor,nno:nor,fi:fin,pl:pol,ru:rus,uk:ukr,cs:cze,ces:cze,el:gre,'
  + 'ell:gre,tr:tur,ar:ara,he:heb,hi:hin,zh:chi,zho:chi,ko:kor,th:tha,vi:vie,id:ind,hu:hun,ro:rum,'
  + 'ron:rum,sk:slo,slk:slo,is:ice,isl:ice,fa:per,fas:per,ms:may,msa:may,hy:arm,hye:arm,sq:alb,sqi:alb'
).split(',').map((pair) => pair.split(':')));

const normaliseLang = (value: unknown): string => {
  const code = String(value || '').trim().toLowerCase().split(/[-_]/)[0];
  return langAliases[code] || code;
};

// Styles and lines that aren't dialogue: signs, titles, karaoke, songs, and positioned/drawn lines.
// Non-letter boundaries prevent matching dialogue styles like "Subtitle", "Subtitles" or "Design".
const SKIP_STYLE = /(?:^|[^a-zA-Z])(?:signs?|titles?|titres?|kara(?:oke)?|songs?|lyrics?|insert|op|ed)(?![a-zA-Z])/i;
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

const xmlEsc = (v: string): string => String(v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const mergeTagXml = (existingXml: string, ratioVal: string, smallVal: string): string => {
  const newSimples = [
    `    <Simple>\n      <Name>TDARR_SUB_RATIO</Name>\n      <String>${xmlEsc(ratioVal)}</String>\n    </Simple>`,
    ...(smallVal
      ? [`    <Simple>\n      <Name>TDARR_SUB_SMALL</Name>\n      <String>${xmlEsc(smallVal)}</String>\n    </Simple>`]
      : []),
  ].join('\n');
  const newTag = `  <Tag>\n${newSimples}\n  </Tag>\n`;

  if (!existingXml || !/<Tags[\s>]/i.test(existingXml)) {
    return '<?xml version="1.0" encoding="UTF-8"?>\n'
      + `<!DOCTYPE Tags SYSTEM "matroskatags.dtd">\n<Tags>\n${newTag}</Tags>\n`;
  }

  // Drop the tags of single tracks: "--tags global:" leaves those in the file alone, and mkvpropedit doesn't write the
  // global tags correctly when they are in the XML. Then strip previous TDARR_SUB_RATIO / TDARR_SUB_SMALL entries and
  // any Tag block left with no Simples.
  const cleaned = existingXml
    .replace(/<Tag>[\s\S]*?<\/Tag>\s*/gi, (tag) => (/<Track(?:UID|Number)>/i.test(tag) ? '' : tag))
    .replace(/<Simple>\s*<Name>TDARR_SUB_(?:RATIO|SMALL)<\/Name>[\s\S]*?<\/Simple>\s*/gi, '')
    .replace(/<Tag>\s*(?:<Targets\s*\/>\s*|<Targets>[\s\S]*?<\/Targets>\s*)?<\/Tag>\s*/gi, '');
  return cleaned.replace(/<\/Tags>/i, `${newTag}</Tags>`);
};

const execFileAsync = (
  bin: string,
  cliArgs: string[],
  timeout = 30000,
): Promise<{ stdout: string, error?: NodeJS.ErrnoException }> => new Promise((resolve) => {
  execFile(bin, cliArgs, { encoding: 'utf8', timeout, maxBuffer: 16 * 1024 * 1024 }, (err, stdout) => {
    if (err) {
      resolve({ stdout: '', error: err as NodeJS.ErrnoException });
    } else {
      resolve({ stdout: String(stdout || '') });
    }
  });
});

const extractExistingTags = async (args: IpluginInputArgs, filePath: string): Promise<string | null> => {
  const derived = (args.mkvpropeditPath || 'mkvpropedit').replace(/mkvpropedit(\.exe)?$/i, 'mkvextract$1');
  const candidates = derived !== 'mkvextract' ? [derived, 'mkvextract'] : ['mkvextract'];
  // eslint-disable-next-line no-restricted-syntax
  for (const bin of candidates) {
    // eslint-disable-next-line no-await-in-loop
    const res = await execFileAsync(bin, ['tags', filePath]);
    if (!res.error) return res.stdout;
    if (res.error.code !== 'ENOENT') {
      args.jobLog(`mkvextract (${bin}) failed: ${res.error.message}\n`);
      return null;
    }
  }
  args.jobLog('mkvextract not found; skipping MKV tag write to avoid overwriting existing global tags.\n');
  return null;
};

const runCli = async (args: IpluginInputArgs, cliPath: string, spawnArgs: string[]): Promise<number> => {
  const cli = new CLI({
    cli: cliPath,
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
  return cli.cancelled ? -1 : res.cliExitCode;
};

const safeUnlink = (filePath: string): void => {
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (err) {
    // ignore temp cleanup failure
  }
};

const plugin = async (args: IpluginInputArgs): Promise<IpluginOutputArgs> => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  // eslint-disable-next-line no-param-reassign
  args.variables.user = {
    ...args.variables.user,
    // cleared first so a flow loop never sees the values of an earlier pass
    assSubtitleRatio: '',
    assSubtitleSmall: '',
  };

  const filePath = args.inputFileObj._id;
  const fileObj = args.inputFileObj as unknown as Stream;
  const rawStreams = (fileObj.ffProbeData && fileObj.ffProbeData.streams) || [];
  const streams: Stream[] = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
  const subtitleStreams = streams.filter((s) => s.codec_type === 'subtitle');

  const languages = String(args.inputs.measureLanguages || '')
    .split(',')
    .map(normaliseLang)
    .filter((l) => l.length > 0);
  const threshold = Number(args.inputs.smallThreshold);
  const workDir = args.workDir || os.tmpdir();

  const targets = subtitleStreams
    .map((s, i) => ({
      s,
      trackNum: i + 1,
      lang: String((s.tags && s.tags.language) || '').toLowerCase() || 'und',
    }))
    .filter((t) => {
      const codec = String(t.s.codec_name || '').toLowerCase();
      if (!['ass', 'ssa'].includes(codec)) return false;
      if (languages.length === 0) return true;
      return languages.includes(normaliseLang(t.lang));
    });

  if (targets.length === 0) {
    args.jobLog('No matching ASS/SSA subtitles to measure.\n');
    return { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables };
  }

  const results: string[] = [];
  const small: string[] = [];
  const stamp = `${process.pid}_${Date.now()}`;

  // eslint-disable-next-line no-restricted-syntax
  for (const t of targets) {
    const tmpAss = path.join(workDir, `tdarr_sub_${stamp}_s${t.trackNum}.ass`);
    try {
      // eslint-disable-next-line no-await-in-loop
      const code = await runCli(args, args.ffmpegPath, [
        '-nostdin', '-v', 'error', '-y', '-i', filePath,
        '-map', `0:${t.s.index}`, '-t', '600', '-c', 'copy', '-f', 'ass', tmpAss,
      ]);
      const text = code === 0 && fs.existsSync(tmpAss) ? fs.readFileSync(tmpAss, 'utf8') : '';
      const size = text ? measureAss(text) : null;
      if (!size) {
        args.jobLog(`Could not measure subtitle track ${t.trackNum}\n`);
      } else {
        const ratio = size.fontSize / size.resY;
        const entry = `s${t.trackNum} ${t.lang} ${ratio.toFixed(3)} ${size.mainStyle}`;
        results.push(entry);
        if (ratio < threshold) small.push(entry);
      }
    } finally {
      safeUnlink(tmpAss);
    }
  }

  if (results.length === 0) {
    return { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables };
  }

  const ratioStr = results.join('; ');
  const smallStr = small.join('; ');
  // eslint-disable-next-line no-param-reassign
  args.variables.user.assSubtitleRatio = ratioStr;
  // eslint-disable-next-line no-param-reassign
  args.variables.user.assSubtitleSmall = smallStr;
  args.jobLog(`ASS subtitle ratio: ${ratioStr}${smallStr ? ` | small: ${smallStr}` : ''}\n`);

  if (args.inputs.writeTags === true) {
    if (!/\.mkv$/i.test(filePath)) {
      args.jobLog('Write MKV Tags enabled, but file is not MKV; skipping tag write.\n');
    } else {
      const existingXml = await extractExistingTags(args, filePath);
      if (existingXml !== null) {
        const tagFile = path.join(workDir, `tdarr_subtags_${stamp}.xml`);
        try {
          fs.writeFileSync(tagFile, mergeTagXml(existingXml, ratioStr, smallStr));
          const code = await runCli(args, args.mkvpropeditPath, [filePath, '--tags', `global:${tagFile}`]);
          if (code !== 0 && code !== 1) {
            args.jobLog('mkvpropedit failed while writing subtitle tags.\n');
          }
        } finally {
          safeUnlink(tagFile);
        }
      }
    }
  }

  return {
    outputFileObj: args.inputFileObj,
    outputNumber: small.length > 0 ? 1 : 2,
    variables: args.variables,
  };
};

export {
  details,
  measureAss,
  mergeTagXml,
  plugin,
};
