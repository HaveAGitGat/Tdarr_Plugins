import { checkFfmpegCommandInit } from '../../../../FlowHelpers/1.0.0/interfaces/flowUtils';
import {
  IffmpegCommandStream,
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

const details = (): IpluginDetails => ({
  name: 'Keep Best Audio Stream Per Language',
  description: `
  Keeps one audio stream per language and removes the rest.
  Within each language, streams are ranked by the chosen preference (lossless first, most channels, or highest bitrate),
  reading bitrate from stream.bit_rate with fallback to Matroska BPS / BPS-eng statistics tags.
  Commentary and descriptive tracks (disposition comment, visual_impaired, hearing_impaired) are ranked below main
  tracks. ISO 639-1 2-letter and ISO 639-2 B/T 3-letter language codes are normalised (e.g. en/eng, de/ger/deu,
  sk/slo/slk). With "Keep Untagged Audio" off, untagged tracks are removed whenever at least one tagged track is kept.
  If no audio stream matches, all audio is kept so the file is never left silent.
  Video and subtitle streams are not changed.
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
      label: 'Prefer',
      name: 'prefer',
      type: 'string',
      defaultValue: 'lossless',
      inputUI: {
        type: 'dropdown',
        options: [
          'lossless',
          'channels',
          'bitrate',
        ],
      },
      tooltip: `How to pick the best stream per language (main tracks always beat commentary/descriptive tracks):
      \\nlossless - lossless codecs (FLAC, ALAC, TrueHD, MLP, PCM, DTS-HD MA), then channels, then bitrate
      \\nchannels - most channels, then lossless, then highest bitrate
      \\nbitrate - highest bitrate, then most channels, then lossless`,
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

// ISO 639-1 (2-letter) and ISO 639-2/T (3-letter) aliases mapped to canonical ISO 639-2/B codes.
const languageAliases: Record<string, string> = Object.fromEntries((
  'aa:aar,ab:abk,ae:ave,af:afr,ak:aka,am:amh,an:arg,ar:ara,as:asm,av:ava,ay:aym,az:aze,ba:bak,be:bel,'
  + 'bg:bul,bi:bis,bm:bam,bn:ben,bo:tib,bod:tib,br:bre,bs:bos,ca:cat,ce:che,ch:cha,co:cos,cr:cre,cs:cze,'
  + 'ces:cze,cu:chu,cv:chv,cy:wel,cym:wel,da:dan,de:ger,deu:ger,dv:div,dz:dzo,ee:ewe,el:gre,ell:gre,en:eng,'
  + 'eo:epo,es:spa,et:est,eu:baq,eus:baq,fa:per,fas:per,ff:ful,fi:fin,fj:fij,fo:fao,fr:fre,fra:fre,fy:fry,'
  + 'ga:gle,gd:gla,gl:glg,gn:grn,gu:guj,gv:glv,ha:hau,he:heb,hi:hin,ho:hmo,hr:hrv,ht:hat,hu:hun,hy:arm,'
  + 'hye:arm,hz:her,ia:ina,id:ind,ie:ile,ig:ibo,ii:iii,ik:ipk,io:ido,is:ice,isl:ice,it:ita,iu:iku,ja:jpn,'
  + 'jp:jpn,jv:jav,ka:geo,kat:geo,kg:kon,ki:kik,kj:kua,kk:kaz,kl:kal,km:khm,kn:kan,ko:kor,kr:kau,ks:kas,'
  + 'ku:kur,kv:kom,kw:cor,ky:kir,la:lat,lb:ltz,lg:lug,li:lim,ln:lin,lo:lao,lt:lit,lu:lub,lv:lav,mg:mlg,'
  + 'mh:mah,mi:mao,mri:mao,mk:mac,mkd:mac,ml:mal,mn:mon,mr:mar,ms:may,msa:may,mt:mlt,my:bur,mya:bur,na:nau,'
  + 'nb:nor,nob:nor,nd:nde,ne:nep,ng:ndo,nl:dut,nld:dut,nn:nor,nno:nor,no:nor,nr:nbl,nv:nav,ny:nya,oc:oci,'
  + 'oj:oji,om:orm,or:ori,os:oss,pa:pan,pi:pli,pl:pol,ps:pus,pt:por,qu:que,rm:roh,rn:run,ro:rum,ron:rum,'
  + 'ru:rus,rw:kin,sa:san,sc:srd,sd:snd,se:sme,sg:sag,sh:hbs,si:sin,sk:slo,slk:slo,sl:slv,sm:smo,sn:sna,'
  + 'so:som,sq:alb,sqi:alb,sr:srp,ss:ssw,st:sot,su:sun,sv:swe,sw:swa,ta:tam,te:tel,tg:tgk,th:tha,ti:tir,'
  + 'tk:tuk,tl:tgl,tn:tsn,to:ton,tr:tur,ts:tso,tt:tat,tw:twi,ty:tah,ug:uig,uk:ukr,ur:urd,uz:uzb,ve:ven,'
  + 'vi:vie,vo:vol,wa:wln,wo:wol,xh:xho,yi:yid,yo:yor,za:zha,zh:chi,zho:chi,cmn:chi,zu:zul'
).split(',').map((pair) => pair.split(':')));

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

const isSecondaryTrack = (stream: IffmpegCommandStream): boolean => {
  const disp = (stream.disposition || {}) as Record<string, unknown>;
  return disp.comment === 1 || disp.visual_impaired === 1 || disp.hearing_impaired === 1;
};

const getChannels = (stream: IffmpegCommandStream): number => parseInt(String(stream.channels || 0), 10) || 0;

const getBitrate = (stream: IffmpegCommandStream): number => {
  const tags = (stream.tags || {}) as Record<string, unknown>;
  const bpsTags = Object.keys(tags)
    .filter((key) => /^bps(-|$)/i.test(key))
    .map((key) => tags[key]);
  const candidates = [stream.bit_rate, tags.BPS, tags['BPS-eng'], ...bpsTags];
  const found = candidates
    .map((v) => parseInt(String(v || 0), 10))
    .find((v) => Number.isFinite(v) && v > 0);
  return found || 0;
};

const rankTuple = (stream: IffmpegCommandStream, prefer: string): number[] => {
  const main = isSecondaryTrack(stream) ? 0 : 1;
  const lossless = isLossless(stream) ? 1 : 0;
  const channels = getChannels(stream);
  const bitrate = getBitrate(stream);
  if (prefer === 'channels') {
    return [main, channels, lossless, bitrate];
  }
  if (prefer === 'bitrate') {
    return [main, bitrate, channels, lossless];
  }
  return [main, lossless, channels, bitrate];
};

const isBetter = (a: IffmpegCommandStream, b: IffmpegCommandStream, prefer: string): boolean => {
  const ra = rankTuple(a, prefer);
  const rb = rankTuple(b, prefer);
  for (let i = 0; i < ra.length; i += 1) {
    if (ra[i] !== rb[i]) {
      return ra[i] > rb[i];
    }
  }
  return false;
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
  const prefer = String(args.inputs.prefer || 'lossless');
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
    if (!best[lang] || isBetter(stream, best[lang], prefer)) {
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
