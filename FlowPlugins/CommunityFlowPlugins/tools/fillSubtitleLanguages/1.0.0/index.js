"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.details = void 0;
var cliUtils_1 = require("../../../../FlowHelpers/1.0.0/cliUtils");
var details = function () { return ({
    name: 'Fill Subtitle Languages From MediaInfo',
    description: "\n  Fills in missing (or \"und\") subtitle track language tags in MKV files from Tdarr's MediaInfo scan,\n  in place with mkvpropedit. Sets the MKV language element so both ffprobe and IETF-aware players read it,\n  and rescans the file (or updates stream tags in memory) so later plugins in the same flow see the new languages.\n  Only changes MKV files; non-MKV files are skipped.\n  ",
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
}); };
exports.details = details;
var PLACEHOLDER_LANGS = new Set(['', 'und', 'zxx', 'mis', 'mul']);
// ISO 639-1 to ISO 639-2/B for updating in-memory ffprobe tags when scanIndividualFile is unavailable.
var iso6391To2B = Object.fromEntries(('aa:aar,ab:abk,ae:ave,af:afr,ak:aka,am:amh,an:arg,ar:ara,as:asm,av:ava,ay:aym,az:aze,ba:bak,be:bel,'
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
    + 'zh:chi,zu:zul').split(',').map(function (pair) { return pair.split(':'); }));
var toIso6392 = function (lang) {
    var base = lang.toLowerCase().split(/[-_]/)[0];
    return iso6391To2B[base] || base;
};
var plugin = function (args) { return __awaiter(void 0, void 0, void 0, function () {
    var lib, filePath, fileObj, rawStreams, streams, subtitleStreams, tracks, langArgs, updates, cli, res, outputFileObj;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                lib = require('../../../../../methods/lib')();
                // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
                args.inputs = lib.loadDefaultValues(args.inputs, details);
                filePath = args.inputFileObj._id;
                if (!/\.mkv$/i.test(filePath)) {
                    args.jobLog('Not an MKV file, skipping.\n');
                    return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables }];
                }
                fileObj = args.inputFileObj;
                rawStreams = (fileObj.ffProbeData && fileObj.ffProbeData.streams) || [];
                streams = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
                subtitleStreams = streams.filter(function (s) { return s.codec_type === 'subtitle'; });
                tracks = (fileObj.mediaInfo && fileObj.mediaInfo.track)
                    || (fileObj.meta && fileObj.meta.mediaInfo && fileObj.meta.mediaInfo.track) || [];
                langArgs = [filePath];
                updates = [];
                subtitleStreams.forEach(function (s, i) {
                    var currentLang = String((s.tags && s.tags.language) || '').trim().toLowerCase();
                    if (currentLang && !PLACEHOLDER_LANGS.has(currentLang))
                        return;
                    var mi = tracks.find(function (t) { return String(t.StreamOrder) === String(s.index); });
                    var miLang = String((mi && mi.Language) || '').trim();
                    var miBase = miLang.toLowerCase().split(/[-_]/)[0];
                    if (!miLang || PLACEHOLDER_LANGS.has(miBase))
                        return;
                    args.jobLog("Setting language of subtitle track ".concat(i + 1, " to ").concat(miLang, "\n"));
                    // "language" sets both the ISO 639-2 element that ffprobe reads and the IETF language element.
                    langArgs.push('--edit', "track:s".concat(i + 1), '--set', "language=".concat(miLang));
                    updates.push({ stream: s, lang: toIso6392(miLang) });
                });
                if (updates.length === 0) {
                    args.jobLog('No subtitle languages to fill in.\n');
                    return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables }];
                }
                cli = new cliUtils_1.CLI({
                    cli: args.mkvpropeditPath,
                    spawnArgs: langArgs,
                    spawnOpts: {},
                    jobLog: args.jobLog,
                    outputFilePath: '',
                    inputFileObj: args.inputFileObj,
                    logFullCliOutput: args.logFullCliOutput,
                    updateWorker: args.updateWorker,
                    args: args,
                });
                return [4 /*yield*/, cli.runCli()];
            case 1:
                res = _a.sent();
                if (res.cliExitCode === 1 && !cli.cancelled) {
                    args.jobLog('MKVPropEdit completed with warnings\n');
                }
                else if (res.cliExitCode !== 0) {
                    args.jobLog('mkvpropedit failed\n');
                    throw new Error('mkvpropedit failed');
                }
                outputFileObj = args.inputFileObj;
                if (!(typeof args.scanIndividualFile === 'function')) return [3 /*break*/, 3];
                return [4 /*yield*/, args.scanIndividualFile({
                        _id: filePath,
                        file: args.inputFileObj.file,
                        DB: args.inputFileObj.DB,
                        footprintId: args.inputFileObj.footprintId,
                    }, { exifToolScan: false, mediaInfoScan: false, closedCaptionScan: false })];
            case 2:
                outputFileObj = _a.sent();
                return [3 /*break*/, 4];
            case 3:
                updates.forEach(function (_a) {
                    var stream = _a.stream, lang = _a.lang;
                    // eslint-disable-next-line no-param-reassign
                    stream.tags = stream.tags || {};
                    // eslint-disable-next-line no-param-reassign
                    stream.tags.language = lang;
                });
                _a.label = 4;
            case 4: return [2 /*return*/, {
                    outputFileObj: outputFileObj,
                    outputNumber: 1,
                    variables: args.variables,
                }];
        }
    });
}); };
exports.plugin = plugin;
