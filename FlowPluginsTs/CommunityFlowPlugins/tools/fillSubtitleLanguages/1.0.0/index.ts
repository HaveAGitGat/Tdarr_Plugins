import { CLI } from '../../../../FlowHelpers/1.0.0/cliUtils';
import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

const details = (): IpluginDetails => ({
  name: 'Fill Subtitle Languages From MediaInfo',
  description: `
  Fills in missing (or "und") subtitle track language tags in MKV files from Tdarr's MediaInfo scan,
  in place with mkvpropedit. Sets the MKV language element so both ffprobe and IETF-aware players read it,
  and rescans the file (or updates stream tags in memory) so later plugins in the same flow see the new languages.
  Only changes MKV files; non-MKV files are skipped.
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
  inputs: [],
  outputs: [
    {
      number: 1,
      tooltip: 'Continue to next plugin',
    },
  ],
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Stream = Record<string, any>;

const PLACEHOLDER_LANGS = new Set(['', 'und', 'zxx', 'mis', 'mul']);

// ISO 639-1 to ISO 639-2/B for updating in-memory ffprobe tags when scanIndividualFile is unavailable.
const iso6391To2B: Record<string, string> = Object.fromEntries((
  'aa:aar,ab:abk,ae:ave,af:afr,ak:aka,am:amh,an:arg,ar:ara,as:asm,av:ava,ay:aym,az:aze,ba:bak,be:bel,'
  + 'bg:bul,bi:bis,bm:bam,bn:ben,bo:tib,br:bre,bs:bos,ca:cat,ce:che,ch:cha,co:cos,cr:cre,cs:cze,cu:chu,'
  + 'cv:chv,cy:wel,da:dan,de:ger,dv:div,dz:dzo,ee:ewe,el:gre,en:eng,eo:epo,es:spa,et:est,eu:baq,fa:per,'
  + 'ff:ful,fi:fin,fj:fij,fo:fao,fr:fre,fy:fry,ga:gle,gd:gla,gl:glg,gn:grn,gu:guj,gv:glv,ha:hau,he:heb,'
  + 'hi:hin,ho:hmo,hr:hrv,ht:hat,hu:hun,hy:arm,hz:her,ia:ina,id:ind,ie:ile,ig:ibo,ii:iii,ik:ipk,io:ido,'
  + 'is:ice,it:ita,iu:iku,ja:jpn,jv:jav,ka:geo,kg:kon,ki:kik,kj:kua,kk:kaz,kl:kal,km:khm,kn:kan,ko:kor,'
  + 'kr:kau,ks:kas,ku:kur,kv:kom,kw:cor,ky:kir,la:lat,lb:ltz,lg:lug,li:lim,ln:lin,lo:lao,lt:lit,lu:lub,'
  + 'lv:lav,mg:mlg,mh:mah,mi:mao,mk:mac,ml:mal,mn:mon,mr:mar,ms:may,mt:mlt,my:bur,na:nau,nb:nob,nd:nde,'
  + 'ne:nep,ng:ndo,nl:dut,nn:nno,no:nor,nr:nbl,nv:nav,ny:nya,oc:oci,oj:oji,om:orm,or:ori,os:oss,pa:pan,'
  + 'pi:pli,pl:pol,ps:pus,pt:por,qu:que,rm:roh,rn:run,ro:rum,ru:rus,rw:kin,sa:san,sc:srd,sd:snd,se:sme,'
  + 'sg:sag,sh:hbs,si:sin,sk:slo,sl:slv,sm:smo,sn:sna,so:som,sq:alb,sr:srp,ss:ssw,st:sot,su:sun,sv:swe,'
  + 'sw:swa,ta:tam,te:tel,tg:tgk,th:tha,ti:tir,tk:tuk,tl:tgl,tn:tsn,to:ton,tr:tur,ts:tso,tt:tat,tw:twi,'
  + 'ty:tah,ug:uig,uk:ukr,ur:urd,uz:uzb,ve:ven,vi:vie,vo:vol,wa:wln,wo:wol,xh:xho,yi:yid,yo:yor,za:zha,'
  + 'zh:chi,zu:zul'
).split(',').map((pair) => pair.split(':')));

const toIso6392 = (lang: string): string => {
  const base = lang.toLowerCase().split(/[-_]/)[0];
  return iso6391To2B[base] || base;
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

  const fileObj = args.inputFileObj as unknown as Stream;
  const rawStreams = (fileObj.ffProbeData && fileObj.ffProbeData.streams) || [];
  const streams: Stream[] = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
  const subtitleStreams = streams.filter((s) => s.codec_type === 'subtitle');
  const tracks: Stream[] = (fileObj.mediaInfo && fileObj.mediaInfo.track)
    || (fileObj.meta && fileObj.meta.mediaInfo && fileObj.meta.mediaInfo.track) || [];

  const langArgs: string[] = [filePath];
  const updates: { stream: Stream, lang: string }[] = [];

  subtitleStreams.forEach((s, i) => {
    const currentLang = String((s.tags && s.tags.language) || '').trim().toLowerCase();
    if (currentLang && !PLACEHOLDER_LANGS.has(currentLang)) return;
    const mi = tracks.find((t) => String(t.StreamOrder) === String(s.index));
    const miLang = String((mi && mi.Language) || '').trim();
    const miBase = miLang.toLowerCase().split(/[-_]/)[0];
    if (!miLang || PLACEHOLDER_LANGS.has(miBase)) return;

    args.jobLog(`Setting language of subtitle track ${i + 1} to ${miLang}\n`);
    // "language" sets both the ISO 639-2 element that ffprobe reads and the IETF language element.
    langArgs.push('--edit', `track:s${i + 1}`, '--set', `language=${miLang}`);
    updates.push({ stream: s, lang: toIso6392(miLang) });
  });

  if (updates.length === 0) {
    args.jobLog('No subtitle languages to fill in.\n');
    return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
  }

  const cli = new CLI({
    cli: args.mkvpropeditPath,
    spawnArgs: langArgs,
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

  let outputFileObj = args.inputFileObj;
  if (typeof args.scanIndividualFile === 'function') {
    outputFileObj = await args.scanIndividualFile(
      {
        _id: filePath,
        file: args.inputFileObj.file,
        DB: args.inputFileObj.DB,
        footprintId: args.inputFileObj.footprintId,
      },
      { exifToolScan: false, mediaInfoScan: false, closedCaptionScan: false },
    );
  } else {
    updates.forEach(({ stream, lang }) => {
      // eslint-disable-next-line no-param-reassign
      stream.tags = stream.tags || {};
      // eslint-disable-next-line no-param-reassign
      stream.tags.language = lang;
    });
  }

  return {
    outputFileObj,
    outputNumber: 1,
    variables: args.variables,
  };
};

export {
  details,
  plugin,
};
