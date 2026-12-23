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
var fs_1 = require("fs");
var fileMoveOrCopy_1 = __importDefault(require("../../../../FlowHelpers/1.0.0/fileMoveOrCopy"));
var fileUtils_1 = require("../../../../FlowHelpers/1.0.0/fileUtils");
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
            defaultValue: '${title} (${year}) {${edition}} [${version}] (${notes}) '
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
            defaultValue: 'eng',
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
}); };
exports.details = details;
// Words that only appear in the technical part of a release name: resolution, source and video codec.
var TECH_WORDS = '\\d{3,4}p|UHD|Blu-?Ray|BDRip|BRRip|BD|Remux|WEB-?DL|WEB-?Rip|WEB|HDTV|PDTV|SDTV|DVD\\w*|HDCAM'
    + '|x26[45]|H\\.?26[45]|HEVC|AVC|AV1';
var isTechWord = function (word) { return new RegExp("^(?:".concat(TECH_WORDS, ")$"), 'i').test(word.trim()); };
var hasTechWord = function (text) { return new RegExp("(?:^|[^A-Za-z0-9])(?:".concat(TECH_WORDS, ")(?![A-Za-z0-9])"), 'i')
    .test(text); };
// Tags scene names put between the title and the technical part, for example "Title.2020.REPACK.MULTi.1080p".
var CLEAR_TAGS = 'REPACK\\d?|RERIP|v[2-9]|Dual-?Audio|Multi-?Audio|MSubs?|Multi-?Subs?|HDR10\\+?|HDR|HLG|10bit|Hi10P?'
    + '|AMZN|DSNP|ATVP';
var LANGUAGE_TAGS = 'Rus|Eng|Ger|Fre|Spa|Ita|Por|Jpn|Chi|Kor|Ara|Pol|Dut|Swe|Nor|Dan|Fin|Tur|Heb|Hin|Vie|Tha';
var CLEAR_TAG = new RegExp("\\s+(?:".concat(CLEAR_TAGS, ")$"), 'i');
// These are also ordinary words ("Deal With It", "Mad Max"), so only the exact scene spelling counts, and a language
// only next to another one.
var EXACT_TAG = new RegExp('\\s+(?:PROPER|REAL|iNTERNAL|INTERNAL|MULTi|MULTI|DUAL|DL|DV|NF|CR|MAX|HULU|iT'
    + "|(?:".concat(LANGUAGE_TAGS, ")(?:\\s+(?:").concat(LANGUAGE_TAGS, "))+)$"));
// After the year no title words follow, so there any spelling counts.
var TAGS_AFTER_YEAR = new RegExp('(?<=\\S\\s+\\(?(?:19|20)\\d{2}\\)?)'
    + "(?:\\s+(?:".concat(CLEAR_TAGS, "|PROPER|REAL|INTERNAL|MULTI|DUAL|DL|DV|NF|CR|MAX|HULU|iT|").concat(LANGUAGE_TAGS, "))+$"), 'i');
var findTag = function (title) { return title.match(TAGS_AFTER_YEAR) || title.match(CLEAR_TAG)
    || title.match(EXACT_TAG); };
// Each source: how to find it in the technical part and the name to use.
var SOURCES = [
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
var EDITION = new RegExp('\\b(Extended\\s+(?:Cut|Edition)|Director(?:\'?s)?\\s+Cut|Theatrical(?:\\s+Cut)?|Unrated'
    + '|Uncut|Special\\s+Edition|Ultimate\\s+Edition|Redux)\\b', 'i');
// Between the title and the year only an edition in brackets counts, "Movie (Extended) (2020)". Without brackets it
// can be part of the title.
var BRACKETED_EDITION = new RegExp("\\s*[([{]\\s*(".concat(EDITION.source, "|Extended)\\s*[)\\]}]\\s*$"), 'i');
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
// Scene names use dots or underscores instead of spaces. Dots in "H.264" and "5.1" are kept.
var undot = function (name) { return name
    .replace(/([HhXx])\.(26[45])/g, '$1@@$2')
    .replace(/(?<!\d)(\d)\.(\d)(?!\d)/g, '$1@@$2')
    .replace(/[._]/g, ' ')
    .replace(/@@/g, '.')
    .replace(/\s+/g, ' ')
    .trim(); };
// "Show.Name.S01E02" and "Alien.1979.1080p" have few dots, but an episode code or a tech word gives them away
var isDotted = function (name) { return !/\s/.test(name) && /[._]/.test(name) && ((name.match(/[._]/g) || []).length >= 3 || /S\d{2}E\d{2}/i.test(name) || hasTechWord(name)); };
var isGroup = function (group) { return group.length >= 2 && !isTechWord(group)
    && !/^(sonarr|radarr|lidarr|readarr)$/i.test(group); };
// Splits a filename (without extension) into the title, the technical part and the release group.
// "Show - S01E02 - Title (WEBDL-1080p H.264 - GROUP)", "Show - S01E02 - Title [WEBDL-1080p][x264]-GROUP" and
// "Show.S01E02.Title.1080p.WEB-DL.x264-GROUP" all give the title "Show - S01E02 - Title" or "Show S01E02 Title".
var splitName = function (fileName) {
    var name = fileName;
    var group = '';
    // "[Group] Show - 01 (1080p) [ABCD1234]", but not "[Title] (2020)" or "[Title] 2 (2020)"
    var leading = name.match(new RegExp('^\\[([^\\]]+)\\]([\\s._]*)(?=[^(\\[]*\\p{L})', 'u'));
    var leadingIsTech = !!leading && hasTechWord(leading[1]);
    if (leading) {
        if (isGroup(leading[1].trim()) && !leadingIsTech)
            group = leading[1].trim();
        name = name.slice(leading[0].length);
    }
    name = name.replace(/\s*\[[A-F0-9]{8}\]\s*$/i, '');
    if (isDotted(name))
        name = undot(name);
    // The technical part starts at the first bracket with a tech word in it, or else at the first tech word.
    var techStart = -1;
    var bracketRe = /[([][^()[\]]*[)\]]/g;
    var bracket = bracketRe.exec(name);
    while (bracket && techStart === -1) {
        if (hasTechWord(bracket[0]))
            techStart = bracket.index;
        bracket = bracketRe.exec(name);
    }
    if (techStart === -1) {
        // "Web" is a title word ("Charlotte's Web"), releases write the source as "WEB" or "web"
        var techRe = new RegExp("\\s(?:".concat(TECH_WORDS, ")(?![A-Za-z0-9])"), 'gi');
        var firstTech = techRe.exec(name);
        while (firstTech && firstTech[0].trim() === 'Web')
            firstTech = techRe.exec(name);
        if (firstTech)
            techStart = firstTech.index;
    }
    var title = (techStart > 0 ? name.slice(0, techStart) : name).trim();
    var tech = techStart > 0 ? name.slice(techStart).trim() : '';
    // Scene tags right before the technical part belong to it.
    var tag = findTag(title);
    while (tag && techStart > 0) {
        tech = "".concat(tag[0].trim(), " ").concat(tech);
        title = title.slice(0, tag.index).trim();
        tag = findTag(title);
    }
    // Release group: after the last " - " inside the bracket, as "-GROUP" at the very end, or as " -GROUP" stuck to
    // the end of the title. Avoid splitting hyphenated audio tags like "DTS-X-GRP" into group "X-GRP".
    var techForGroup = tech.replace(/\bDTS-(?:X|HD(?:-(?:MA|HRA))?)\b/gi, function (m) { return m.replace(/-/g, ' '); });
    var hasOtherGroup = false;
    var inBracket = tech.match(/ - ([^()[\]]+)[)\]]/);
    var trailing = techForGroup.match(/-([A-Za-z0-9][\w.-]*)$/);
    var stuck = title.match(/\s-([^\s()-][^()]*)$/);
    if (inBracket) {
        var candidate = inBracket[1].trim().replace(new RegExp("^(?:(?:".concat(TECH_WORDS, ")-)+"), 'i'), '');
        if (isGroup(candidate)) {
            group = candidate;
            hasOtherGroup = true;
        }
        tech = tech.replace(inBracket[0], ')');
    }
    else if (trailing && isGroup(trailing[1])) {
        group = trailing[1];
        hasOtherGroup = true;
        tech = tech.slice(0, trailing.index);
    }
    else if (stuck && isGroup(stuck[1].trim()) && techStart > 0) {
        group = stuck[1].trim();
        hasOtherGroup = true;
        title = title.slice(0, stuck.index).trim();
    }
    // With a group at the end too, the first bracket is part of the title: "[Title] 3 Subtitle (2020) (1080p - GROUP)"
    if (leading && hasOtherGroup && !leadingIsTech)
        title = "[".concat(leading[1], "]").concat(leading[2] ? ' ' : '').concat(title);
    return { title: title, tech: tech, group: group };
};
var MEDIA_ID = /\s*(?:\{(?:imdb|tmdb|tvdb)(?:id)?-\w+\}|\[(?:imdb|tmdb|tvdb)(?:id)?-\w+\])/gi;
// Characters some filesystems don't allow are left out, unless the current name already has them, "Title:sub"
var fillTemplate = function (template, values, currentName) {
    var out = template.replace(/\$\{(\w+)\}/g, function (match, key) { return (key in values ? values[key] : match); });
    var previous = '';
    while (previous !== out) {
        previous = out;
        out = out
            .replace(/\s+/g, ' ')
            .replace(/([([{])\s+/g, '$1')
            .replace(/\s+([)\]}])/g, '$1')
            .replace(/\s*-\s*([)\]}])/g, '$1')
            .replace(/\(\s*\)|\[\s*\]|\{\s*\}/g, '');
    }
    return out.replace(/[<>:"/\\|?*]/g, function (char) { return (currentName.includes(char) ? char : ''); }).replace(/\s+/g, ' ').trim();
};
var buildCleanName = function (fileObj, opts) {
    var fileNameOld = fileObj._id;
    var base = fileNameOld.split('/').pop() || '';
    var ext = base.includes('.') ? base.slice(base.lastIndexOf('.')) : '';
    var stem = base.slice(0, base.length - ext.length);
    var parts = splitName(stem);
    var tech = parts.tech;
    var name = parts.title;
    var repackMatch = tech.match(/\b(?:REPACK|PROPER|RERIP)(\d)?\b/i);
    var repackNum = 0;
    if (repackMatch)
        repackNum = repackMatch[1] ? parseInt(repackMatch[1], 10) : 1;
    else if (/\bREAL\b/.test(tech))
        repackNum = 1;
    var repackTag = '';
    if (repackNum > 1)
        repackTag = "REPACK".concat(repackNum);
    else if (repackNum)
        repackTag = 'REPACK';
    // "v2" in the technical part, or stuck to the episode number: "S01E02v2", "- 05v2"
    var versionMatch = tech.match(/\bv([2-9])\b/i) || name.match(/(?:S\d{2}E\d{2,4}|\b\d{2,4})v([2-9])\b/i);
    var versionTag = versionMatch ? "v".concat(versionMatch[1]) : '';
    name = name.replace(/(S\d{2}E\d{2,4}(?:[-+]?E\d{2,4})*|\b\d{2,4})v[2-9]\b/gi, '$1');
    var rawStreams = (fileObj.ffProbeData && fileObj.ffProbeData.streams) || [];
    var streams = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
    var videoCodecs = ['hevc', 'h264', 'av1', 'vp9', 'vp8', 'mpeg2video', 'mpeg4'];
    var audioCodecs = ['eac3', 'ac3', 'aac', 'truehd', 'dts', 'flac', 'opus', 'mp3', 'alac', 'vorbis'];
    var codecOf = function (s) { return String(s.codec_name || '').toLowerCase(); };
    var videoStream = streams.find(function (s) {
        var _a;
        return (s.codec_type === 'video' && Number((_a = s.disposition) === null || _a === void 0 ? void 0 : _a.attached_pic) !== 1)
            || (videoCodecs.includes(codecOf(s)) && codecOf(s) !== 'mjpeg');
    });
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
        if (/\bHEVC\b|\b[xh]\.?265\b/i.test(stem))
            codecFamily = 'hevc';
        else if (/\bAV1\b/i.test(stem))
            codecFamily = 'av1';
        else if (/\b[xh]\.?264\b|\bAVC\b/i.test(stem))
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
    // An SDR file can still have HDR in its name or leftover Dolby Vision data from before a transcode. bt2020-10 is not
    // counted as SDR because some Dolby Vision 8.4 files use it.
    var transfer = String((videoStream === null || videoStream === void 0 ? void 0 : videoStream.color_transfer) || '').toLowerCase().replace('unknown', '');
    var isSdr = !!transfer && !['smpte2084', 'arib-std-b67', 'bt2020-10'].includes(transfer);
    var nameHasHdr10Plus = /\bHDR10\+(?!\w)/i.test(stem);
    var mediaInfoText = JSON.stringify(fileObj.mediaInfo || {});
    var hdrTag = '';
    if (videoStream) {
        var sideDataList_1 = Array.isArray(videoStream.side_data_list) ? videoStream.side_data_list : [];
        var sideHas = function (text) { return sideDataList_1
            .some(function (s) { return String(s.side_data_type || '').toLowerCase().includes(text); }); };
        var hasHDR10 = !isSdr && (transfer === 'smpte2084'
            || mediaInfoText.includes('HDR10') || mediaInfoText.includes('SMPTE ST 2094 App 4'));
        // Compatibility id 2 is Dolby Vision with an SDR base layer (profile 8.2)
        var hasDV = isSdr ? sideDataList_1.some(function (s) { return s.dv_bl_signal_compatibility_id === 2; })
            : sideHas('dovi') || sideHas('dolby') || /dovi|dolby vision/i.test(JSON.stringify(videoStream))
                || ((!!transfer || hasHDR10) && /\bDV\b/.test(stem));
        // ffprobe only shows HDR10+ on frames, not on the stream. MediaInfo does show it, so the filename only counts when
        // MediaInfo has no HDR details.
        var hasHDR10Plus = !isSdr && (/HDR10\+|SMPTE ST 2094 App 4/.test(mediaInfoText)
            || sideHas('hdr10+ dynamic metadata')
            || (hasHDR10 && nameHasHdr10Plus && !mediaInfoText.includes('HDR_Format')));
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
    if (!hdrTag && !isSdr) {
        if (/\bHDR10\+\s+DV\b|\bDV\s+HDR10\+(?!\w)/i.test(stem))
            hdrTag = 'HDR10+ DV';
        else if (nameHasHdr10Plus)
            hdrTag = 'HDR10+';
        else if (/\bHDR10\s+DV\b|\bDV\s+HDR10\b/i.test(stem))
            hdrTag = 'HDR10 DV';
        else if (/\bHDR10\b/i.test(stem))
            hdrTag = 'HDR10';
        else if (/\bDolby\s*Vision\b/i.test(stem))
            hdrTag = 'DV';
        else if (/(?<![a-zA-Z])DV(?![a-zA-Z])/.test(stem))
            hdrTag = 'DV';
        else if (/\bHLG\b/i.test(stem))
            hdrTag = 'HLG';
        else if (/\bHDR\b/i.test(stem))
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
                    codecLabel = 'DTS-X';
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
            if (codecLabel === 'DTS-X')
                audioTag = channels >= 6 ? "DTS-X ".concat(channelLabel) : 'DTS-X';
            else if (isLossless)
                audioTag = channels >= 6 ? "".concat(codecLabel, " ").concat(channelLabel) : codecLabel;
            else
                audioTag = "".concat(codecLabel, " ").concat(channelLabel);
            if (isAtmos && !/atmos/i.test(audioTag))
                audioTag = "".concat(audioTag, " Atmos");
        }
    }
    var found = SOURCES.find(function (_a) {
        var re = _a[0];
        return re.test(tech);
    });
    var sourceTag = found ? found[1] : '';
    // Split year first so edition words inside the main title (e.g. "Uncut Gems") are never stripped.
    var year = '';
    var afterYear = '';
    var parenYear = name.match(/\((\d{4}(?:-\d{4})?)\)/);
    // Without parentheses only at the end or before an edition, so "Desert Run 2099 - S01E03 - Title" keeps its number
    var bareYearRe = new RegExp("\\s((?:19|20)\\d{2})(?=$|\\s+(?:".concat(EDITION.source, "|Extended$))"), 'gi');
    var bareYear = null;
    var nextYear = bareYearRe.exec(name);
    while (nextYear) {
        bareYear = nextYear;
        nextYear = bareYearRe.exec(name);
    }
    var yearMatch = parenYear || bareYear;
    if (yearMatch && yearMatch.index !== undefined) {
        year = yearMatch[1];
        var beforeYear = name.slice(0, yearMatch.index).trim();
        afterYear = name.slice(yearMatch.index + yearMatch[0].length).trim();
        // Move an edition from before the year to after it, where the other names have it
        var preYearEdition = beforeYear.match(BRACKETED_EDITION);
        if (preYearEdition && preYearEdition.index) {
            beforeYear = beforeYear.slice(0, preYearEdition.index);
            afterYear = "(".concat(preYearEdition[1], ") ").concat(afterYear).trim();
        }
        name = beforeYear;
    }
    // Media server IDs like "{imdb-tt1234567}" and "[tmdbid-123]" stay right after the year
    var idTag = '';
    if (year && opts.template.includes('(${year})')) {
        var ids = afterYear.match(MEDIA_ID) || [];
        idTag = ids.map(function (id) { return id.trim(); }).join(' ');
        afterYear = afterYear.replace(MEDIA_ID, ' ').trim();
    }
    var templateUsesEdition = opts.template.includes('${edition}');
    var editionTag = '';
    // "{edition-Final Cut}" is how Plex and Radarr write any edition, "{Final Cut}" is how the default template does
    var bracedEdition = afterYear.match(/\{(?:edition-)?([^{}]+)\}/i);
    var postYearEdition = afterYear.match(EDITION) || afterYear.match(/(?<=^|[([{]\s*)Extended(?=$|\s*[)\]}])/i);
    if (bracedEdition) {
        editionTag = bracedEdition[1].trim();
        afterYear = afterYear.replace(bracedEdition[0], templateUsesEdition ? ' ' : " ".concat(editionTag, " "))
            .replace(/\s+/g, ' ').trim();
    }
    else if (postYearEdition) {
        editionTag = postYearEdition[0].replace(/\s+/g, ' ').trim();
        if (templateUsesEdition) {
            var escEdition = postYearEdition[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            afterYear = afterYear.replace(new RegExp("[({\\[]?\\s*".concat(escEdition, "\\s*[)}\\]]?"), 'i'), '').trim();
        }
        else if (!opts.template.includes('${notes}')) {
            // no token to put it in, so keep it as a plain part of the title
            afterYear = afterYear.replace(/[([{]\s*([^()[\]{}]+?)\s*[)\]}]/, '$1');
        }
    }
    else {
        var techEdition = tech.match(EDITION);
        if (techEdition)
            editionTag = techEdition[0].replace(/\s+/g, ' ').trim();
    }
    if (!editionTag && videoStream) {
        var embeddedEdition = String((videoStream.tags && videoStream.tags.title) || '').match(EDITION);
        // the track title can hold the movie title, so "Uncut" is not an edition in "Uncut Gems"
        var isInTitle = !!embeddedEdition && parts.title.toLowerCase().includes(embeddedEdition[0].toLowerCase());
        if (embeddedEdition && !isInTitle)
            editionTag = embeddedEdition[0].replace(/\s+/g, ' ').trim();
    }
    if (afterYear)
        name = "".concat(name, " ").concat(afterYear).trim();
    // Whatever is left in the last parentheses of the title, like "(Part 2)", goes to ${notes}.
    var audioOrSubsNote = /\(\s*(?:Multi[-\s]?Subs?|MSubs?|Multiple Subtitles?|(?:Dual|Multi)[-\s]?Audio)\s*\)/gi;
    name = name.replace(audioOrSubsNote, '').trim();
    var notes = '';
    var parenMatch = name.match(/\(([^()]+)\)\s*$/);
    if (parenMatch) {
        notes = parenMatch[1].trim();
        name = name.slice(0, parenMatch.index).trim();
    }
    // Episodes: "Show S01E02 Title" becomes "Show - S01E02 - Title", "Episode 2" after the code is dropped.
    name = name.replace(/(S\d{2}E\d{2,4}(?:[-+]?E\d{2,4})*)[\s-]*Episode\s*\d{1,3}\b\.?/gi, '$1');
    var episode = name.match(/S(\d{2})\s?E(\d{2,4}(?:[-+]?E\d{2,4})*)/i);
    if (episode) {
        var code = "S".concat(episode[1], "E").concat(episode[2]).toUpperCase();
        var series = name.slice(0, episode.index).replace(/[\s-]+$/, '').trim();
        var episodeTitle = name.slice(episode.index + episode[0].length).replace(/^[\s-]+/, '').trim();
        var needsHyphen = episodeTitle !== '' || /\s-\s/.test(series);
        var seriesSep = needsHyphen ? ' - ' : ' ';
        name = [series, code].filter(Boolean).join(seriesSep) + (episodeTitle ? " - ".concat(episodeTitle) : '');
        if (versionTag)
            name = name.replace(code, "".concat(code).concat(versionTag));
    }
    name = name.replace(/\s+/g, ' ').replace(/[\s-]+$/, '').trim();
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
    var resMatch = tech.match(/\b(480p|576p|720p|1080p|1440p|2160p)\b/i);
    var resolution = resMatch ? resMatch[1] : (resMap[fileObj.video_resolution || ''] || '');
    var sourceResolution = sourceTag && resolution ? "".concat(sourceTag, "-").concat(resolution) : sourceTag || resolution;
    var template = idTag ? opts.template.replace('(${year})', '(${year}) ${idTag}') : opts.template;
    return fillTemplate(template, {
        title: name,
        idTag: idTag,
        year: year,
        version: episode ? '' : versionTag,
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
        releaseGroup: parts.group || opts.unknownGroup,
    }, base) + ext;
};
exports.buildCleanName = buildCleanName;
var sniffEncoder = function (filePath) {
    var fd = -1;
    try {
        fd = (0, fs_1.openSync)(filePath, 'r');
        var buf = Buffer.alloc(32 * 1024 * 1024);
        var n = (0, fs_1.readSync)(fd, buf, 0, buf.length, 0);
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
    finally {
        if (fd !== -1)
            (0, fs_1.closeSync)(fd);
    }
};
// A name that only differs in case is the same file on a case-insensitive filesystem
var isSameFile = function (a, b) { return __awaiter(void 0, void 0, void 0, function () {
    var _a, statA, statB;
    return __generator(this, function (_b) {
        switch (_b.label) {
            case 0:
                if (a.toLowerCase() !== b.toLowerCase())
                    return [2 /*return*/, false];
                return [4 /*yield*/, Promise.all([fs_1.promises.stat(a), fs_1.promises.stat(b)])];
            case 1:
                _a = _b.sent(), statA = _a[0], statB = _a[1];
                return [2 /*return*/, statA.ino === statB.ino && statA.dev === statB.dev];
        }
    });
}); };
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
            case 8:
                if (targets.length > 0) {
                    args.jobLog("No matching series or movie found in Sonarr/Radarr for ".concat(filePath, " (check path mappings).\n"));
                }
                return [2 /*return*/];
        }
    });
}); };
var plugin = function (args) { return __awaiter(void 0, void 0, void 0, function () {
    var lib, filePath, sonarr, radarr, sourceTitle, _a, newBase, newPath, _b;
    return __generator(this, function (_c) {
        switch (_c.label) {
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
                _a = _c.sent();
                return [3 /*break*/, 3];
            case 2:
                _a = null;
                _c.label = 3;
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
                return [4 /*yield*/, (0, fileUtils_1.fileExists)(newPath)];
            case 4:
                _b = (_c.sent());
                if (!_b) return [3 /*break*/, 6];
                return [4 /*yield*/, isSameFile(filePath, newPath)];
            case 5:
                _b = !(_c.sent());
                _c.label = 6;
            case 6:
                if (_b) {
                    args.jobLog("Target file already exists, skipping rename to avoid overwriting: ".concat(newPath, "\n"));
                    return [2 /*return*/, { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables }];
                }
                return [4 /*yield*/, (0, fileMoveOrCopy_1.default)({
                        operation: 'move',
                        sourcePath: filePath,
                        destinationPath: newPath,
                        args: args,
                        requireSourceDeletion: true,
                    })];
            case 7:
                _c.sent();
                args.jobLog("Renamed to: ".concat(newBase, "\n"));
                if (!(args.inputs.rescan === true)) return [3 /*break*/, 9];
                return [4 /*yield*/, rescan(args, sonarr, radarr, newPath)];
            case 8:
                _c.sent();
                _c.label = 9;
            case 9: return [2 /*return*/, {
                    outputFileObj: __assign(__assign({}, args.inputFileObj), { _id: newPath }),
                    outputNumber: 1,
                    variables: args.variables,
                }];
        }
    });
}); };
exports.plugin = plugin;
