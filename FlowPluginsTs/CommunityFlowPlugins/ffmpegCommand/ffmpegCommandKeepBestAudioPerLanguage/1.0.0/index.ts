import { checkFfmpegCommandInit } from '../../../../FlowHelpers/1.0.0/interfaces/flowUtils';
import {
  IffmpegCommandStream,
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
const details = (): IpluginDetails => ({
  name: 'Keep Best Audio Per Language',
  description: `
  Keeps one audio stream per language and removes the rest.
  The best stream is the first lossless one (FLAC, ALAC, TrueHD, MLP, PCM, DTS-HD MA),
  otherwise the one with the highest bitrate (the first one wins a tie).
  Language tags are normalised, so en, eng, de, ger and deu are matched correctly.
  If no audio stream matches the languages you want to keep, all audio is kept so the file is never left silent.
  Subtitle and video streams are not changed.
  `,
  style: {
    borderColor: '#6efefc',
  },
  tags: 'audio',
  isStartPlugin: false,
  pType: '',
  requiresVersion: '2.11.01',
  sidebarPosition: -1,
  icon: '',
  inputs: [
    {
      label: 'Languages To Keep',
      name: 'languages',
      type: 'string',
      defaultValue: '',
      inputUI: {
        type: 'text',
      },
      tooltip: `Comma separated language codes to keep. Leave empty to keep the best stream of every language.
      \\nExample:\\n
      eng,jpn`,
    },
    {
      label: 'Keep Untagged Audio',
      name: 'keepUntagged',
      type: 'boolean',
      defaultValue: 'false',
      inputUI: {
        type: 'switch',
      },
      tooltip: `Keep the best audio stream with no language tag (or tagged und).
      If this is off, untagged audio is removed when at least one tagged stream is kept.`,
    },
  ],
  outputs: [
    {
      number: 1,
      tooltip: 'Continue to next plugin',
    },
  ],
});

const languageAliases: Record<string, string> = {
  en: 'eng',
  ja: 'jpn',
  jp: 'jpn',
  sv: 'swe',
  de: 'ger',
  deu: 'ger',
  fr: 'fre',
  fra: 'fre',
  es: 'spa',
  it: 'ita',
  pt: 'por',
  nl: 'dut',
  nld: 'dut',
  da: 'dan',
  no: 'nor',
  nb: 'nor',
  nob: 'nor',
  nn: 'nor',
  nno: 'nor',
  fi: 'fin',
  pl: 'pol',
  ru: 'rus',
  uk: 'ukr',
  cs: 'cze',
  ces: 'cze',
  el: 'gre',
  ell: 'gre',
  tr: 'tur',
  ar: 'ara',
  he: 'heb',
  hi: 'hin',
  zh: 'chi',
  zho: 'chi',
  cmn: 'chi',
  ko: 'kor',
  th: 'tha',
  vi: 'vie',
  id: 'ind',
  hu: 'hun',
  ro: 'rum',
  ron: 'rum',
};

const normaliseLanguage = (value: unknown): string => {
  const lang = String(value || '').trim().toLowerCase().split(/[-_]/)[0];
  if (lang === '' || lang === 'und') {
    return '';
  }
  return languageAliases[lang] || lang;
};

const losslessCodecs = ['flac', 'alac', 'truehd', 'mlp'];

const isLossless = (stream: IffmpegCommandStream): boolean => {
  const codec = String(stream.codec_name || '').toLowerCase();
  const profile = String(stream.profile || '').toLowerCase();
  return losslessCodecs.includes(codec)
    || codec.startsWith('pcm_')
    || (codec === 'dts' && profile.includes('dts-hd ma'));
};

const getBitrate = (stream: IffmpegCommandStream): number => parseInt(String(stream.bit_rate || 0), 10) || 0;

const isBetter = (a: IffmpegCommandStream, b: IffmpegCommandStream): boolean => {
  if (isLossless(b)) {
    return false;
  }
  if (isLossless(a)) {
    return true;
  }
  return getBitrate(a) > getBitrate(b);
};

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const plugin = (args: IpluginInputArgs): IpluginOutputArgs => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);

  checkFfmpegCommandInit(args);

  const wanted = String(args.inputs.languages)
    .split(',')
    .map(normaliseLanguage)
    .filter((lang) => lang.length > 0);
  const keepUntagged = args.inputs.keepUntagged === true;

  const audioStreams = args.variables.ffmpegCommand.streams
    .filter((stream) => stream.codec_type === 'audio' && !stream.removed);

  const best: Record<string, IffmpegCommandStream> = {};
  audioStreams.forEach((stream) => {
    const lang = normaliseLanguage(stream.tags?.language);
    const isWanted = lang === '' ? keepUntagged : (wanted.length === 0 || wanted.includes(lang));
    if (!isWanted) {
      return;
    }
    if (!best[lang] || isBetter(stream, best[lang])) {
      best[lang] = stream;
    }
  });

  if (Object.keys(best).length === 0) {
    args.jobLog('No audio stream matches the languages to keep, keeping all audio\n');
  } else {
    const keep = Object.values(best);
    audioStreams.forEach((stream) => {
      const lang = normaliseLanguage(stream.tags?.language) || 'untagged';
      if (keep.includes(stream)) {
        args.jobLog(`Keeping audio stream ${stream.index} (${lang}, ${stream.codec_name})\n`);
      } else {
        args.jobLog(`Removing audio stream ${stream.index} (${lang}, ${stream.codec_name})\n`);
        // eslint-disable-next-line no-param-reassign
        stream.removed = true;
      }
    });
  }

  return {
    outputFileObj: args.inputFileObj,
    outputNumber: 1,
    variables: args.variables,
  };
};
export {
  details,
  plugin,
};
