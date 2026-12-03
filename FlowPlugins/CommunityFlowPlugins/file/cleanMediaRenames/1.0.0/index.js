"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.details = exports.buildCleanName = void 0;
var fileMoveOrCopy_1 = __importDefault(require("../../../../FlowHelpers/1.0.0/fileMoveOrCopy"));
/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
/* eslint-disable no-template-curly-in-string */
var details = function () { return ({
    name: 'Clean Media Renames',
    description: "\n  Rebuilds a messy release filename into a clean one, for example\n  \"Show.Name.S01E02.Episode.Title.1080p.WEB-DL.DDP5.1.H.264-GROUP.mkv\" becomes\n  \"Show Name - S01E02 - Episode Title (WEBDL-1080p H.264 DDP 5.1 - GROUP).mkv\".\n  Source, resolution, HDR, video codec, audio, repack, version, edition and release group are read from the\n  filename and the file itself, and put back in the order set by the template.\n  Use it after Replace Original File, so the original file is renamed.\n  Sonarr/Radarr are optional: they are used to find the original release name and to rescan after renaming.\n  ",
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
            tooltip: "The new filename without extension. Empty tokens are removed together with any brackets\n      or parentheses left empty around them.\n      \\nTokens:\\n\n      ${title} - title, with \" - SxxExx - Episode Title\" for episodes\n      ${year} - year or year range\n      ${version} - v2, v3... for movies (for episodes it is added to the episode code)\n      ${notes} - leftover text from the last parentheses, like an edition note\n      ${audioLanguages} - Dual-Audio or Multi-Audio\n      ${source} ${resolution} ${sourceResolution} - e.g. WEBDL, 1080p, WEBDL-1080p\n      ${repack} ${hdr} ${videoCodec} ${audioCodec} ${releaseGroup} ${edition}",
        },
        {
            label: 'Primary Languages',
            name: 'primaryLanguages',
            type: 'string',
            defaultValue: 'eng,swe',
            inputUI: {
                type: 'text',
            },
            tooltip: "Comma separated audio language codes. Dual-Audio/Multi-Audio is only added when\n      one of these languages is present, plus one other language (Dual) or two or more (Multi).",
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
            tooltip: "Read the first 32 MB of the file to check if it was encoded with x264 or x265.\n      If not, the generic codec name (H.264, HEVC) is used, so re-encoded files are not labelled x265.",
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
            tooltip: "Ask Sonarr/Radarr for the original release name from their import history,\n      to find the original video codec (x264, x265...) when the filename has none.",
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
}); };
exports.details = details;
var TECH_IN_PARENS = 'WEB|Bluray|Remux|HDTV|PDTV|DVD|SDTV|HEVC|H\\.264|H\\.265|x26[45]|AV1|HDR|DDP|AC3|DTS'
    + '|TrueHD|FLAC|Opus|\\d{3,4}p';
var TECH_TOKEN_RE = new RegExp('^(?:\\d{3,4}p|4k|8k|hevc|h\\.?26[45]|avc|x26[45]|av1|vp9|vp8|webdl|web-?dl|webrip'
    + '|web-?rip|web|bluray|blu-?ray|bdrip|bdremux|bd|remux|hdtv|pdtv|sdtv|dvd|hdcam|opus|flac'
    + '|dts(?:-?hd)?(?:-?ma|-?hra)?|dts:x|truehd|atmos|ac3|eac3|ddp\\d?(?:\\.\\d)?|dd\\+?|aac|mp3|pcm|alac'
    + '|hdr10\\+?|hdr|dv|hlg|multi-?audio|dual-?audio|multi|dual|uhd|hybrid|repack|proper|real|rerip)$', 'i');
var isTechToken = function (str) { return TECH_TOKEN_RE.test((str || '').trim()); };
var CODEC_GENERIC = { hevc: 'HEVC', h264: 'H.264', av1: 'AV1' };
var CODEC_FAMILY = {
    x265: 'hevc', 'H.265': 'hevc', HEVC: 'hevc', x264: 'h264', 'H.264': 'h264', AV1: 'av1',
};
var CODEC_NORM = {
    x265: 'x265', x264: 'x264', h265: 'H.265', h264: 'H.264', avc: 'H.264', hevc: 'HEVC', av1: 'AV1',
};
var findCodecToken = function (s) {
    var m = String(s || '').match(/(?<![A-Za-z0-9])(x26[45]|h[ ._]?26[45]|hevc|avc|av1)(?![A-Za-z0-9])/i);
    return m ? (CODEC_NORM[m[1].toLowerCase().replace(/[ ._]/g, '')] || null) : null;
};
var losslessCodecs = ['flac', 'alac', 'truehd', 'mlp', 'pcm_s16le', 'pcm_s24le', 'pcm_s32le', 'pcm_bluray'];
var stripTechTags = function (s) { return s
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
    .trim(); };
var removeTokens = function (input) {
    var name = input;
    var patterns = [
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
    patterns.forEach(function (_a) {
        var re = _a[0], replacement = _a[1];
        name = name.replace(re, replacement);
    });
    return name.trim();
};
var fillTemplate = function (template, values) {
    var out = template.replace(/\$\{(\w+)\}/g, function (match, key) { return (key in values ? values[key] : match); });
    var previous = '';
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
var buildCleanName = function (fileObj, opts) {
    var fileNameOld = fileObj._id;
    var base = fileNameOld.split('/').pop() || '';
    var ext = base.includes('.') ? base.slice(base.lastIndexOf('.')) : '';
    var name = base.slice(0, base.length - ext.length);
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
        var sceneGroup = '';
        var sceneGroupMatch = name.match(/-([A-Za-z0-9]+)$/);
        if (sceneGroupMatch && !isTechToken(sceneGroupMatch[1])) {
            sceneGroup = sceneGroupMatch[1];
            name = name.slice(0, name.length - sceneGroupMatch[0].length);
        }
        var techStart = name.search(new RegExp('\\s(?=(?:\\d{3,4}p|UHD|BluRay|Blu-Ray|BDRip|BRRip|REMUX|WEB-DL|WEBDL'
            + '|WEBRip|WEB|HDTV|DVDRip|x26[45]|H\\.26[45]|HEVC|AVC)(?![A-Za-z0-9]))', 'i'));
        if (techStart > 0) {
            var prefix = name.slice(0, techStart)
                .replace(/^(.+\S)\s((?:19|20)\d{2})(?=\s|$)(?!.*\s(?:19|20)\d{2}(?:\s|$))/, '$1 ($2)');
            var tech = name.slice(techStart).trim();
            name = "".concat(prefix, " (").concat(tech).concat(sceneGroup ? " - ".concat(sceneGroup) : '', ")");
        }
    }
    var revTechRe = new RegExp("\\(([^()]*(?:".concat(TECH_IN_PARENS, ")[^()]*)\\)\\s*$"), 'i');
    var revParen = (name.match(revTechRe) || [])[1] || '';
    var revOutside = revParen ? name.replace(revTechRe, '') : name;
    var repackMatch = revParen.match(/\b(?:REPACK|PROPER|RERIP)(\d)?\b/i)
        || revOutside.match(/\b(?:REPACK|PROPER|RERIP)(\d)?\b/);
    var repackNum = 0;
    if (repackMatch) {
        repackNum = repackMatch[1] ? parseInt(repackMatch[1], 10) : 1;
    }
    if (!repackNum && (/\bREAL\b/i.test(revParen) || /\bREAL\b/.test(revOutside)))
        repackNum = 1;
    var versionMatch = revParen.match(/\bv([2-9])\b/i)
        || revOutside.match(/(?:S\d{2}E\d{2,4}|\b\d{2,4})v([2-9])\b/i)
        || revOutside.match(/(?<![SE]\d)\bv([2-9])\b(?!\d)/);
    var versionNum = versionMatch ? parseInt(versionMatch[1], 10) : 0;
    var versionTag = versionNum ? "v".concat(versionNum) : '';
    var repackTag = '';
    if (repackNum > 1)
        repackTag = "REPACK".concat(repackNum);
    else if (repackNum)
        repackTag = 'REPACK';
    var isBracketedMovieTitle = /^\[[^\]]+\](?!\s)/.test(name) && /\(\d{4}(?:-\d{4})?\)/.test(name);
    var rawStreams = (fileObj.ffProbeData && fileObj.ffProbeData.streams) || [];
    var streams = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
    var videoCodecs = ['hevc', 'h264', 'av1', 'vp9', 'vp8', 'mpeg2video', 'mpeg4'];
    var audioCodecs = ['eac3', 'ac3', 'aac', 'truehd', 'dts', 'flac', 'opus', 'mp3', 'alac', 'vorbis'];
    var codecOf = function (s) { return String(s.codec_name || '').toLowerCase(); };
    var videoStream = streams.find(function (s) { return s.codec_type === 'video'
        || (videoCodecs.includes(codecOf(s)) && codecOf(s) !== 'mjpeg'); });
    var allAudioStreams = streams.filter(function (s) { return s.codec_type === 'audio' || audioCodecs.includes(codecOf(s)); });
    var audioStream = null;
    if (allAudioStreams.length > 0) {
        audioStream = allAudioStreams.reduce(function (best, s) { return (parseInt(s.channels || 0, 10) > parseInt(best.channels || 0, 10) ? s : best); });
    }
    var audioLanguages = allAudioStreams.map(function (s) { return String((s.tags && s.tags.language) || '').toLowerCase(); });
    var hasPrimaryLanguage = audioLanguages.some(function (l) { return opts.primaryLanguages.includes(l); });
    var distinctAudioLanguages = [];
    audioLanguages.forEach(function (l) {
        if (l !== '' && !distinctAudioLanguages.includes(l))
            distinctAudioLanguages.push(l);
    });
    var audioLanguagesTag = '';
    if (hasPrimaryLanguage && distinctAudioLanguages.length >= 3)
        audioLanguagesTag = 'Multi-Audio';
    else if (hasPrimaryLanguage && distinctAudioLanguages.length === 2)
        audioLanguagesTag = 'Dual-Audio';
    var codecFamily = '';
    if (videoStream) {
        var c = codecOf(videoStream);
        if (c.includes('hevc') || c.includes('265'))
            codecFamily = 'hevc';
        else if (c.includes('av1'))
            codecFamily = 'av1';
        else if (c.includes('h264') || c.includes('264') || c.includes('avc'))
            codecFamily = 'h264';
    }
    if (!codecFamily) {
        if (/\bHEVC\b|\b[xh]\.?265\b/i.test(name))
            codecFamily = 'hevc';
        else if (/\bAV1\b/i.test(name))
            codecFamily = 'av1';
        else if (/\b[xh]\.?264\b|\bAVC\b/i.test(name))
            codecFamily = 'h264';
    }
    var videoCodecTag = '';
    if (codecFamily) {
        var generic = CODEC_GENERIC[codecFamily];
        var orig = findCodecToken(base) || findCodecToken(opts.sourceTitle);
        var sniffed = (!orig || orig === 'x264' || orig === 'x265') ? opts.sniffEncoder() : 'skip';
        var encoderInStream = sniffed === 'x264' || sniffed === 'x265';
        if (orig) {
            if (CODEC_FAMILY[orig] !== codecFamily)
                videoCodecTag = generic;
            else if ((orig === 'x264' || orig === 'x265') && sniffed === 'none')
                videoCodecTag = generic;
            else
                videoCodecTag = orig;
        }
        else if (encoderInStream && CODEC_FAMILY[sniffed] === codecFamily)
            videoCodecTag = sniffed;
        else
            videoCodecTag = generic;
    }
    var probeBlob = JSON.stringify(fileObj.ffProbeData || {}).toLowerCase();
    var hdrTag = '';
    if (videoStream) {
        var transfer = String(videoStream.color_transfer || '').toLowerCase();
        var primaries = String(videoStream.color_primaries || '').toLowerCase();
        var sideDataList_1 = Array.isArray(videoStream.side_data_list) ? videoStream.side_data_list : [];
        var sideHas = function (text) { return sideDataList_1
            .some(function (s) { return String(s.side_data_type || '').toLowerCase().includes(text); }); };
        var hasDV = sideHas('dovi') || sideHas('dolby') || /\bDV\b/.test(fileNameOld)
            || probeBlob.includes('dovi') || probeBlob.includes('dolby vision');
        var hasHDR10Plus = sideHas('hdr10+ dynamic metadata');
        var hasHDR10 = transfer === 'smpte2084' || primaries === 'bt2020'
            || (!!fileObj.mediaInfo && JSON.stringify(fileObj.mediaInfo).includes('HDR10'));
        var hasHLG = transfer === 'arib-std-b67';
        if (hasDV && hasHDR10Plus)
            hdrTag = 'HDR10+ DV';
        else if (hasDV && hasHDR10)
            hdrTag = 'HDR10 DV';
        else if (hasDV)
            hdrTag = 'DV';
        else if (hasHDR10Plus)
            hdrTag = 'HDR10+';
        else if (hasHDR10)
            hdrTag = 'HDR10';
        else if (hasHLG)
            hdrTag = 'HLG';
    }
    if (!hdrTag) {
        if (/\bHDR10\+\b/i.test(name))
            hdrTag = 'HDR10+';
        else if (/\bHDR10\s+DV\b|\bDV\s+HDR10\b/i.test(name))
            hdrTag = 'HDR10 DV';
        else if (/\bHDR10\+\s+DV\b|\bDV\s+HDR10\+\b/i.test(name))
            hdrTag = 'HDR10+ DV';
        else if (/\bHDR10\b/i.test(name))
            hdrTag = 'HDR10';
        else if (/\bDolby\s*Vision\b/i.test(name))
            hdrTag = 'DV';
        else if (/(?<![a-zA-Z])DV(?![a-zA-Z])/.test(name))
            hdrTag = 'DV';
        else if (/\bHLG\b/i.test(name))
            hdrTag = 'HLG';
        else if (/\bHDR\b/i.test(name))
            hdrTag = 'HDR';
    }
    var audioTag = '';
    if (audioStream) {
        var codec = codecOf(audioStream);
        var channels = parseInt(audioStream.channels || 2, 10);
        var isLossless = losslessCodecs.includes(codec);
        if (isLossless || channels > 2) {
            var profile = String(audioStream.profile || '').toLowerCase();
            // only the track itself counts: the filename and other tracks can mention Atmos/DTS:X after a transcode
            var trackText = "".concat(profile, " ").concat(String((audioStream.tags && audioStream.tags.title) || '').toLowerCase());
            var isAtmos = /atmos/.test(trackText);
            var isDtsX = /dts:?x/.test(trackText);
            var codecLabel = codec.toUpperCase();
            if (codec === 'eac3')
                codecLabel = 'DDP';
            else if (codec === 'ac3')
                codecLabel = 'AC3';
            else if (codec === 'truehd')
                codecLabel = 'TrueHD';
            else if (codec === 'dts') {
                if (isDtsX)
                    codecLabel = 'DTS:X';
                else if (profile.includes('dts-hd ma'))
                    codecLabel = 'DTS-HD MA';
                else if (profile.includes('dts-hd hra'))
                    codecLabel = 'DTS-HD HRA';
                else
                    codecLabel = 'DTS';
            }
            else if (codec === 'flac')
                codecLabel = 'FLAC';
            else if (codec === 'alac')
                codecLabel = 'ALAC';
            else if (codec.startsWith('pcm'))
                codecLabel = 'PCM';
            else if (codec === 'opus')
                codecLabel = 'Opus';
            var channelLabel = "".concat(channels, "ch");
            if (channels === 8)
                channelLabel = '7.1';
            else if (channels === 6)
                channelLabel = '5.1';
            else if (channels === 2)
                channelLabel = '2.0';
            if (codecLabel === 'DTS:X')
                audioTag = channels >= 6 ? "DTS:X ".concat(channelLabel) : 'DTS:X';
            else if (isLossless)
                audioTag = channels >= 6 ? "".concat(codecLabel, " ").concat(channelLabel) : codecLabel;
            else
                audioTag = "".concat(codecLabel, " ").concat(channelLabel);
            if (isAtmos && !/atmos/i.test(audioTag))
                audioTag = "".concat(audioTag, " Atmos");
        }
    }
    var releaseGroupTag = '';
    var sourceTag = '';
    if (/\b(BDRemux|BD[-\s]?Remux|BluRay[-\s]?Remux|Remux)\b/i.test(name))
        sourceTag = 'Remux';
    else if (/\b(BDRip|BluRay|Blu-Ray|Bluray)\b|\bBD(?=[-\s]?\d{3,4}p)/i.test(name))
        sourceTag = 'Bluray';
    else if (/\b(WEB-DL|WEBDL)\b/i.test(name))
        sourceTag = 'WEBDL';
    else if (/\b(WEBRip|WEB-Rip)\b/i.test(name))
        sourceTag = 'WEBRip';
    else if (/\bWEB\b/i.test(name))
        sourceTag = 'WEB';
    else if (/\bHDTV\b/i.test(name))
        sourceTag = 'HDTV';
    else if (/\bPDTV\b/i.test(name))
        sourceTag = 'PDTV';
    else if (/\bDVD\b/i.test(name))
        sourceTag = 'DVD';
    else if (/\bSDTV\b/i.test(name))
        sourceTag = 'SDTV';
    else if (/\bHDCAM\b/i.test(name))
        sourceTag = 'HDCAM';
    var year = '';
    var yearMatch = name.match(/\((\d{4}(?:-\d{4})?)\)/);
    if (yearMatch) {
        year = yearMatch[1];
        name = name.replace(yearMatch[0], '').trim();
    }
    var editionPattern = new RegExp('\\b(Extended\\s+Cut|Director(?:\'?s)?\\s+Cut|Theatrical(?:\\s+Cut)?|Unrated'
        + '|Uncut|Special\\s+Edition|Ultimate\\s+Edition|Redux)\\b', 'gi');
    var editionTag = '';
    var editionMatch = name.match(editionPattern);
    if (editionMatch) {
        editionTag = editionMatch[0].replace(/\s+/g, ' ').trim();
        name = name.replace(editionPattern, '').trim();
    }
    var stuckGroupPattern = new RegExp("\\s-([^\\s()][^()]*?)\\s*(?=\\([^()]*(?:".concat(TECH_IN_PARENS, ")[^()]*\\)\\s*$)"), 'i');
    var stuckGroupMatch = name.match(stuckGroupPattern);
    if (stuckGroupMatch) {
        var candidate = stuckGroupMatch[1].trim();
        if (candidate.length >= 2 && !isTechToken(candidate) && !/\s{2,}/.test(candidate)) {
            releaseGroupTag = candidate;
            name = name.replace(stuckGroupPattern, '').trim();
        }
    }
    name = name.replace(new RegExp("\\(([^()]*(?:".concat(TECH_IN_PARENS, ")[^()]*)\\)"), 'gi'), function (match, inner) {
        var lastSepIdx = inner.lastIndexOf(' - ');
        if (lastSepIdx !== -1) {
            var candidate = inner.slice(lastSepIdx + 3).trim();
            var stuckPrefix = candidate.match(new RegExp('^(\\d{3,4}p|HEVC|H\\.264|H\\.265|x26[45]|AVC|AV1|WEBDL|WEBRip'
                + '|WEB|BluRay|Bluray|Remux|HDTV|Opus|FLAC|DTS|TrueHD|AC3|EAC3|DDP|AAC)-(.+)$', 'i'));
            if (stuckPrefix)
                candidate = stuckPrefix[2];
            if (candidate.length >= 2 && !isTechToken(candidate) && !/\s{2,}/.test(candidate) && !releaseGroupTag) {
                releaseGroupTag = candidate;
            }
        }
        return '';
    }).trim();
    name = name
        .replace(/[(]\s*(?:Multi[-\s]?Subs?|MSubs?|Multiple Subtitles?|Dual[-\s]?Audio|Multi[-\s]?Audio)\s*[)]/gi, '')
        .trim();
    var notes = '';
    var parenMatch = name.match(/\(([^()]+)\)\s*$/);
    if (parenMatch) {
        notes = stripTechTags(parenMatch[1]);
        name = name.replace(/\(([^()]+)\)\s*$/, '').trim();
    }
    if (!editionTag && videoStream) {
        var rawTitle = String((videoStream.tags && videoStream.tags.title) || '');
        var embeddedEdition = rawTitle.match(editionPattern);
        if (embeddedEdition)
            editionTag = embeddedEdition[0].replace(/\s+/g, ' ').trim();
    }
    name = name.replace(/(S\d{2}E\d{2,4}(?:[-+]E\d{2,4})?)[\s._-]*Episode[\s._]*\d{1,3}\b\.?/gi, '$1');
    var epTitleSep = '\x00EP_TITLE_SEP\x00';
    var epSepRegex = /(S\d{2}E\d{2,4}(?:[-+]E\d{2,4})?)[\s-]*(\S)/i;
    if (epSepRegex.test(name))
        name = name.replace(epSepRegex, "$1".concat(epTitleSep, "$2"));
    var leadingBracketMatch = name.match(/^\[([^\]]+)\]\s*/);
    if (leadingBracketMatch && !isBracketedMovieTitle && !releaseGroupTag
        && !isTechToken(leadingBracketMatch[1].trim())) {
        releaseGroupTag = leadingBracketMatch[1].trim();
    }
    if (!isBracketedMovieTitle)
        name = name.replace(/^\[[^\]]+\]\s*/g, '');
    name = name.replace(/\[[A-F0-9]{6,8}\]/gi, '');
    var groupName = '[a-zA-Z0-9\\u0400-\\u04FF_.-]+(?: [a-zA-Z0-9\\u0400-\\u04FF_.-]+)*';
    var techPrefix = '(?:\\d{3,4}p|HEVC|H\\.264|H\\.265|x26[45]|AVC|AV1|WEBDL|WEBRip|WEB|BluRay|Bluray|Remux|HDTV'
        + '|Opus|FLAC|DTS|TrueHD|AC3|EAC3|DDP|AAC)';
    var groupChainRegex = new RegExp("(?:".concat(techPrefix, "-)+(").concat(groupName, ")$"), 'i');
    var releaseGroupMatch = name.match(groupChainRegex);
    if (releaseGroupMatch && releaseGroupMatch[1].trim().length >= 2 && !releaseGroupTag
        && !isTechToken(releaseGroupMatch[1])) {
        releaseGroupTag = releaseGroupMatch[1].trim();
        name = name.replace(groupChainRegex, '').trim();
    }
    name = removeTokens(name);
    var hasEpisodeTitle = name.includes(epTitleSep);
    var epCodeMatch = name.match(/S\d{2}[\s]?E\d{2,4}(?:[-+]E\d{2,4})?/i);
    if (epCodeMatch) {
        name = name.replace(epCodeMatch[0], epCodeMatch[0].replace(/S(\d{2})\s+E(\d{2,4})/, 'S$1E$2'));
        var epCodeIdx = name.indexOf(epCodeMatch[0].replace(/S(\d{2})\s+E(\d{2,4})/, 'S$1E$2'));
        var rawTitlePart = name.substring(0, epCodeIdx);
        var titlePart = rawTitlePart.replace(/\s*-\s*$/, '').trim();
        var titleHasHyphen = /\s-\s/.test(titlePart);
        var hasHyphenBeforeEp = /\s+-\s*$/.test(rawTitlePart);
        var needsHyphen = hasEpisodeTitle || titleHasHyphen;
        if (needsHyphen && !hasHyphenBeforeEp)
            name = name.replace(/\s+(?=S\d{2}E\d{2})/i, ' - ');
        else if (!needsHyphen && hasHyphenBeforeEp)
            name = name.replace(/\s+-\s+(?=S\d{2}E\d{2})/i, ' ');
    }
    name = name.split(epTitleSep).join(' - ');
    name = name.replace(/\b(Mr|Mrs|Ms|Dr|St|Jr|Sr|Prof|vs)\.(?=\s)/gi, '$1DOT');
    name = name.replace(/\.([a-z]{2,4})(?=\s|-|pt|$)/gi, 'DOT$1');
    name = name.replace(/[._]/g, ' ');
    name = name.replace(/DOT/g, '.');
    if (!isBracketedMovieTitle)
        name = name.replace(/\[[^\]]*\]/g, '');
    name = name.replace(/\s*\+\s*/g, ' ').trim();
    name = name.replace(/\s+/g, ' ').trim();
    name = name.replace(/[\s-]+$/, '').trim();
    name = name.replace(/\s+-+\s*$/, '').trim();
    name = name.replace(/(\s+-){2,}/g, ' -').trim();
    name = name.replace(/-{2,}/g, '-');
    name = name.replace(/\s-\s-\s/g, ' - ');
    var resMap = {
        '480p': '480p',
        '576p': '576p',
        '720p': '720p',
        '1080p': '1080p',
        '1440p': '1440p',
        '4KUHD': '2160p',
        DCI4K: '2160p',
        '8KUHD': '8K',
    };
    var resMatch = name.match(/\b(480p|576p|720p|1080p|1440p|2160p)\b/i);
    var resolution = resMatch ? resMatch[0] : (resMap[fileObj.video_resolution || ''] || '');
    var sourceResolution = sourceTag && resolution ? "".concat(sourceTag, "-").concat(resolution) : sourceTag || resolution;
    if (!releaseGroupTag || /^(sonarr|radarr|lidarr|readarr)$/i.test(releaseGroupTag.trim())) {
        releaseGroupTag = opts.unknownGroup;
    }
    if (resMatch)
        name = name.replace(resMatch[0], '').replace(/\s+/g, ' ').trim();
    name = name.replace(/\s+-\s+$/, '').trim();
    var movieVersion = '';
    if (versionTag) {
        var epVer = /(S\d{2}E\d{2,4}(?:[-+]E\d{2,4})?)(?![v\d])/i;
        if (epVer.test(name))
            name = name.replace(epVer, "$1".concat(versionTag));
        else
            movieVersion = versionTag;
    }
    return fillTemplate(opts.template, {
        title: name,
        year: year,
        version: movieVersion,
        notes: notes,
        edition: editionTag,
        audioLanguages: audioLanguagesTag,
        source: sourceTag,
        resolution: resolution,
        sourceResolution: sourceResolution,
        repack: repackTag,
        hdr: hdrTag,
        videoCodec: videoCodecTag,
        audioCodec: audioTag,
        releaseGroup: releaseGroupTag,
    }) + ext;
};
exports.buildCleanName = buildCleanName;
var sniffEncoder = function (filePath) {
    try {
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        var fs = require('fs');
        var fd = fs.openSync(filePath, 'r');
        var buf = Buffer.alloc(32 * 1024 * 1024);
        var n = fs.readSync(fd, buf, 0, buf.length, 0);
        fs.closeSync(fd);
        var b = buf.subarray(0, n);
        if (b.includes('x265 (build'))
            return 'x265';
        if (b.includes('x264 - core'))
            return 'x264';
        return 'none';
    }
    catch (err) {
        return 'unreadable';
    }
};
var arrBase = function (url) {
    var u = String(url || '').trim();
    return u ? "".concat(u.replace(/\/+$/, '').replace(/\/api\/v3$/, ''), "/api/v3") : '';
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
var arrGet = function (args, arr, query) { return __awaiter(void 0, void 0, void 0, function () {
    var res, err_1;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                if (!arr.url || !arr.key)
                    return [2 /*return*/, null];
                _a.label = 1;
            case 1:
                _a.trys.push([1, 3, , 4]);
                return [4 /*yield*/, args.deps.axios({
                        method: 'get', url: "".concat(arr.url).concat(query), headers: { 'X-Api-Key': arr.key }, timeout: 10000,
                    })];
            case 2:
                res = _a.sent();
                return [2 /*return*/, res.data];
            case 3:
                err_1 = _a.sent();
                args.jobLog("Sonarr/Radarr request failed: ".concat(err_1.message, "\n"));
                return [2 /*return*/, null];
            case 4: return [2 /*return*/];
        }
    });
}); };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
var latestImport = function (history, filter) {
    var records = history && Array.isArray(history.records) ? history.records : history;
    if (!Array.isArray(records))
        return null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    var best = null;
    records.forEach(function (r) {
        if (r.eventType !== 'downloadFolderImported' || !filter(r))
            return;
        if (!best || String(r.date) > String(best.date))
            best = r;
    });
    return best ? best.sourceTitle : null;
};
var lookUpSourceTitle = function (args, sonarr, radarr, filePath) { return __awaiter(void 0, void 0, void 0, function () {
    var base, parsed_1, ids_1, history_1, parsed, history_2;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                base = filePath.split('/').pop() || '';
                if (!/S\d{2,4}E\d{2,4}/i.test(base)) return [3 /*break*/, 4];
                return [4 /*yield*/, arrGet(args, sonarr, "/parse?path=".concat(encodeURIComponent(filePath)))];
            case 1:
                parsed_1 = _a.sent();
                if (!(parsed_1 && parsed_1.series && Array.isArray(parsed_1.episodes) && parsed_1.episodes.length)) return [3 /*break*/, 3];
                ids_1 = parsed_1.episodes.map(function (e) { return e.id; });
                return [4 /*yield*/, arrGet(args, sonarr, "/history/series?seriesId=".concat(parsed_1.series.id))];
            case 2:
                history_1 = _a.sent();
                return [2 /*return*/, latestImport(history_1, function (r) { return ids_1.includes(r.episodeId); })];
            case 3: return [2 /*return*/, null];
            case 4: return [4 /*yield*/, arrGet(args, radarr, "/parse?title=".concat(encodeURIComponent(base.replace(/\.[^.]+$/, ''))))];
            case 5:
                parsed = _a.sent();
                if (!(parsed && parsed.movie && parsed.movie.id)) return [3 /*break*/, 7];
                return [4 /*yield*/, arrGet(args, radarr, "/history/movie?movieId=".concat(parsed.movie.id))];
            case 6:
                history_2 = _a.sent();
                return [2 /*return*/, latestImport(history_2, function () { return true; })];
            case 7: return [2 /*return*/, null];
        }
    });
}); };
var rescan = function (args, sonarr, radarr, filePath) { return __awaiter(void 0, void 0, void 0, function () {
    var targets, i, t, items, hit, err_2;
    var _a;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                targets = [
                    {
                        arr: sonarr, list: 'series', cmd: 'RescanSeries', idKey: 'seriesId',
                    },
                    {
                        arr: radarr, list: 'movie', cmd: 'RescanMovie', idKey: 'movieId',
                    },
                ].filter(function (t) { return t.arr.url && t.arr.key; });
                i = 0;
                _b.label = 1;
            case 1:
                if (!(i < targets.length)) return [3 /*break*/, 8];
                t = targets[i];
                return [4 /*yield*/, arrGet(args, t.arr, "/".concat(t.list))];
            case 2:
                items = _b.sent();
                hit = Array.isArray(items) ? items.find(function (item) { return item.path && filePath.startsWith("".concat(item.path, "/")); })
                    : null;
                if (!hit) return [3 /*break*/, 7];
                _b.label = 3;
            case 3:
                _b.trys.push([3, 5, , 6]);
                // eslint-disable-next-line no-await-in-loop
                return [4 /*yield*/, args.deps.axios({
                        method: 'post',
                        url: "".concat(t.arr.url, "/command"),
                        headers: { 'X-Api-Key': t.arr.key, 'Content-Type': 'application/json' },
                        data: (_a = { name: t.cmd }, _a[t.idKey] = hit.id, _a),
                        timeout: 10000,
                    })];
            case 4:
                // eslint-disable-next-line no-await-in-loop
                _b.sent();
                args.jobLog("Sent ".concat(t.cmd, " for ").concat(hit.title, "\n"));
                return [3 /*break*/, 6];
            case 5:
                err_2 = _b.sent();
                args.jobLog("".concat(t.cmd, " failed: ").concat(err_2.message, "\n"));
                return [3 /*break*/, 6];
            case 6: return [2 /*return*/];
            case 7:
                i++;
                return [3 /*break*/, 1];
            case 8: return [2 /*return*/];
        }
    });
}); };
var plugin = function (args) { return __awaiter(void 0, void 0, void 0, function () {
    var lib, filePath, sonarr, radarr, sourceTitle, _a, newBase, newPath;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                lib = require('../../../../../methods/lib')();
                // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
                args.inputs = lib.loadDefaultValues(args.inputs, details);
                filePath = args.inputFileObj._id;
                sonarr = { url: arrBase(args.inputs.sonarrUrl), key: String(args.inputs.sonarrApiKey).trim() };
                radarr = { url: arrBase(args.inputs.radarrUrl), key: String(args.inputs.radarrApiKey).trim() };
                if (!(args.inputs.lookUpRelease === true)) return [3 /*break*/, 2];
                return [4 /*yield*/, lookUpSourceTitle(args, sonarr, radarr, filePath)];
            case 1:
                _a = _b.sent();
                return [3 /*break*/, 3];
            case 2:
                _a = null;
                _b.label = 3;
            case 3:
                sourceTitle = _a;
                if (sourceTitle)
                    args.jobLog("Original release: ".concat(sourceTitle, "\n"));
                newBase = buildCleanName(args.inputFileObj, {
                    template: String(args.inputs.template),
                    primaryLanguages: String(args.inputs.primaryLanguages).split(',')
                        .map(function (l) { return l.trim().toLowerCase(); }).filter(function (l) { return l.length > 0; }),
                    unknownGroup: String(args.inputs.unknownGroup).trim(),
                    sourceTitle: sourceTitle,
                    sniffEncoder: function () { return (args.inputs.detectEncoder === true ? sniffEncoder(filePath) : 'skip'); },
                });
                newPath = "".concat(filePath.slice(0, filePath.lastIndexOf('/') + 1)).concat(newBase);
                if (newPath === filePath) {
                    args.jobLog('Filename already clean, no rename needed.\n');
                    return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables }];
                }
                if (args.inputs.dryRun === true) {
                    args.jobLog("Dry run, would rename to: ".concat(newBase, "\n"));
                    return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables }];
                }
                return [4 /*yield*/, (0, fileMoveOrCopy_1.default)({
                        operation: 'move',
                        sourcePath: filePath,
                        destinationPath: newPath,
                        args: args,
                        requireSourceDeletion: true,
                    })];
            case 4:
                _b.sent();
                args.jobLog("Renamed to: ".concat(newBase, "\n"));
                if (!(args.inputs.rescan === true)) return [3 /*break*/, 6];
                return [4 /*yield*/, rescan(args, sonarr, radarr, newPath)];
            case 5:
                _b.sent();
                _b.label = 6;
            case 6: return [2 /*return*/, {
                    outputFileObj: __assign(__assign({}, args.inputFileObj), { _id: newPath }),
                    outputNumber: 1,
                    variables: args.variables,
                }];
        }
    });
}); };
exports.plugin = plugin;
