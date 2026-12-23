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
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.layoutLabel = exports.fillTemplate = exports.details = exports.buildVideoTitleValues = exports.buildAudioTitle = void 0;
var cliUtils_1 = require("../../../../FlowHelpers/1.0.0/cliUtils");
/* eslint-disable no-template-curly-in-string */
var details = function () { return ({
    name: 'Set Video & Audio Track Titles',
    description: "\n  Sets MKV video and audio track titles from templates using stream metadata and the filename, for example\n  \"S01E02 - Episode Title | GROUP - 5.5Mbps - WEB\" for video and \"English 448kbps - 5.1\" for audio.\n  Only changes MKV files, in place with mkvpropedit, and only updates titles that differ.\n  Optionally refreshes MKV track statistics tags first so bitrates are accurate right after a transcode.\n  Use it at the end of a flow, after the file has its final streams and name.\n  ",
    style: {
        borderColor: 'orange',
    },
    tags: 'video',
    isStartPlugin: false,
    pType: '',
    requiresVersion: '2.11.01',
    sidebarPosition: -1,
    icon: '',
    inputs: [
        {
            label: 'Refresh Track Statistics First',
            name: 'refreshTrackStats',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: {
                type: 'switch',
            },
            tooltip: "Run mkvpropedit --add-track-statistics-tags and rescan the file before building titles,\n      so bitrates reflect the current streams after an FFmpeg transcode. Turn off if Run MKVPropEdit already ran.",
        },
        {
            label: 'Set Video Title',
            name: 'setVideoTitle',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: {
                type: 'switch',
            },
            tooltip: 'Set the video track title from the Video Title Template.',
        },
        {
            label: 'Video Title Template',
            name: 'videoTemplate',
            type: 'string',
            defaultValue: '${title} | ${releaseGroup} - ${bitrate} - ${source}',
            inputUI: {
                type: 'text',
                displayConditions: {
                    logic: 'AND',
                    sets: [{ logic: 'AND', inputs: [{ name: 'setVideoTitle', value: 'true', condition: '===' }] }],
                },
            },
            tooltip: "Title for the video track. Empty tokens are removed together with the separator next to them.\n      \\nTokens:\\n\n      ${title} - \"SxxExx - Episode Title\" for episodes, the title without the year for movies\n      ${seriesTitle} ${episodeCode} ${episodeTitle} - the parts of ${title}\n      ${releaseGroup} - release group from the filename\n      ${bitrate} - video bitrate, e.g. 5.5Mbps or 640kbps\n      ${resolution} - video resolution from stream metadata, e.g. 2160p, 1080p, 720p\n      ${codec} - video codec from stream metadata, e.g. HEVC, H.264, AV1\n      ${source} - source from the filename, see Source Names",
        },
        {
            label: 'Source Names',
            name: 'sourceNames',
            type: 'string',
            defaultValue: 'short',
            inputUI: {
                type: 'dropdown',
                options: [
                    'short',
                    'specific',
                ],
            },
            tooltip: "How ${source} is written.\n      \\nshort - WEB-DL and WEBRip become WEB, Remux becomes Bluray. Other sources as in specific.\n      \\nspecific - each source by its own name, the same names Radarr uses: WEBDL, WEBRip, Bluray, Remux,\n      BR-DISK, HDTV, Raw-HD, SDTV, DVD, DVDSCR, TELECINE, TELESYNC, CAM, WORKPRINT.",
        },
        {
            label: 'Capital K In Kbps',
            name: 'capitalKbps',
            type: 'boolean',
            defaultValue: 'false',
            inputUI: {
                type: 'switch',
            },
            tooltip: 'Write bitrates below 1 Mbps as "640Kbps" instead of "640kbps", in video and audio titles.',
        },
        {
            label: 'Set Audio Titles',
            name: 'setAudioTitles',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: {
                type: 'switch',
            },
            tooltip: 'Set each audio track title from the Audio Title Template.',
        },
        {
            label: 'Audio Title Template',
            name: 'audioTemplate',
            type: 'string',
            defaultValue: '${language} ${bitrate} - ${layout}',
            inputUI: {
                type: 'text',
                displayConditions: {
                    logic: 'AND',
                    sets: [{ logic: 'AND', inputs: [{ name: 'setAudioTitles', value: 'true', condition: '===' }] }],
                },
            },
            tooltip: "Title for each audio track. Empty tokens are removed together with the separator next to them.\n      \\nTokens:\\n\n      ${language} - language name, e.g. English\n      ${languageCode} - language code from the file, e.g. eng\n      ${bitrate} - bitrate rounded to 16 kbps, e.g. 448kbps\n      ${codec} - e.g. Opus, AAC, E-AC3, TrueHD, DTS-HD MA\n      ${channels} - channel layout, e.g. 2.0, 5.1, 5.1.2\n      ${layout} - the channel layout, only on the tracks chosen in Add Channel Layout\n      ${atmos} - Atmos on Atmos tracks",
        },
        {
            label: 'Add Channel Layout',
            name: 'channelLayout',
            type: 'string',
            defaultValue: 'all',
            inputUI: {
                type: 'dropdown',
                options: [
                    'all',
                    'atmos',
                    'off',
                ],
                displayConditions: {
                    logic: 'AND',
                    sets: [{ logic: 'AND', inputs: [{ name: 'setAudioTitles', value: 'true', condition: '===' }] }],
                },
            },
            tooltip: "Which audio tracks the ${layout} token is filled in for, for example \"768kbps - 5.1\". The layout comes\n      from ffprobe's channel_layout, so height channels are kept (5.1.2), and from the channel count when that is\n      missing. ${channels} is always filled in.\n      \\nall - every audio track\n      \\natmos - only Atmos tracks\n      \\noff - never",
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
var roundTo16 = function (bps) { return Math.round(bps / 1000 / 16) * 16; };
var streamBitrate = function (stream) {
    var tags = (stream.tags || {});
    var bpsTags = Object.keys(tags)
        .filter(function (key) { return /^bps(-|$)/i.test(key); })
        .map(function (key) { return tags[key]; });
    var candidates = __spreadArray(__spreadArray([tags.BPS, tags['BPS-eng']], bpsTags, true), [stream.bit_rate], false);
    var found = candidates
        .map(function (v) { return parseInt(String(v || 0), 10); })
        .find(function (v) { return Number.isFinite(v) && v > 0; });
    return found || 0;
};
var formatVideoBitrate = function (bps, capitalKbps) {
    var kbps = bps / 1000;
    if (kbps <= 0)
        return '';
    if (kbps < 1000)
        return "".concat(roundTo16(bps)).concat(capitalKbps ? 'Kbps' : 'kbps');
    return "".concat(Math.round((kbps / 1000) * 2) / 2, "Mbps");
};
var VIDEO_CODEC_NAMES = {
    hevc: 'HEVC',
    h264: 'H.264',
    av1: 'AV1',
    vp9: 'VP9',
    mpeg2video: 'MPEG-2',
    vc1: 'VC-1',
};
var videoCodecLabel = function (stream) {
    var codec = String((stream && stream.codec_name) || '').toLowerCase();
    if (!codec)
        return '';
    return VIDEO_CODEC_NAMES[codec] || codec.toUpperCase();
};
var videoResolutionLabel = function (stream, fileRes) {
    var resMap = {
        '4KUHD': '2160p', DCI4K: '2160p', '8KUHD': '4320p',
    };
    if (fileRes) {
        if (resMap[fileRes])
            return resMap[fileRes];
        if (/^\d{3,4}p$/i.test(fileRes))
            return fileRes.toLowerCase();
    }
    var height = Number((stream && stream.height) || 0);
    if (height >= 4320)
        return '4320p';
    if (height >= 2160)
        return '2160p';
    if (height >= 1440)
        return '1440p';
    if (height >= 1080)
        return '1080p';
    if (height >= 720)
        return '720p';
    if (height >= 576)
        return '576p';
    if (height > 0)
        return '480p';
    return '';
};
var EMPTY = '@@EMPTY@@';
var fillTemplate = function (template, values) {
    var marked = template.replace(/\$\{(\w+)\}/g, function (match, key) {
        if (!(key in values))
            return match;
        return values[key] ? values[key] : EMPTY;
    });
    return marked
        .replace(new RegExp("(\\s*[-|]\\s*)?".concat(EMPTY, "(\\s*[-|]\\s*)?"), 'g'), function (m, before, after) {
        if (before && after)
            return before.includes('|') || after.includes('|') ? ' | ' : ' - ';
        return '';
    })
        .replace(/\s+/g, ' ')
        .replace(/^(\s*[-|]\s)+|(\s[-|]\s*)+$/g, '')
        .trim();
};
exports.fillTemplate = fillTemplate;
// Words that only appear in the technical part of a release name: resolution, source and video codec.
var TECH_WORDS = '\\d{3,4}p|UHD|Blu-?Ray|BDRip|BRRip|BD|Remux|WEB-?DL|WEB-?Rip|WEB|HDTV|PDTV|SDTV|DVD\\w*'
    + '|x26[45]|H\\.?26[45]|HEVC|AVC|AV1';
var isTechWord = function (word) { return new RegExp("^(?:".concat(TECH_WORDS, ")$"), 'i').test(word); };
// Each source: how to find it in the technical part, its Radarr name and its short name.
var SOURCES = [
    [/remux/i, 'Remux', 'Bluray'],
    [/br-?disk/i, 'BR-DISK', 'Bluray'],
    [/blu-?ray|bdrip|brrip|\bbd\b/i, 'Bluray', 'Bluray'],
    [/web-?rip/i, 'WEBRip', 'WEB'],
    [/web/i, 'WEBDL', 'WEB'],
    [/raw-?hd/i, 'Raw-HD', 'Raw-HD'],
    [/hdtv/i, 'HDTV', 'HDTV'],
    [/sdtv|pdtv/i, 'SDTV', 'SDTV'],
    [/dvd-?scr|\bscr\b/i, 'DVDSCR', 'DVDSCR'],
    [/dvd/i, 'DVD', 'DVD'],
    [/telecine|\btc\b/i, 'TELECINE', 'TELECINE'],
    [/telesync|\bhd-?ts\b|\bts\b/i, 'TELESYNC', 'TELESYNC'],
    [/\b(?:hd-?)?cam(?:rip)?\b/i, 'CAM', 'CAM'],
    [/workprint/i, 'WORKPRINT', 'WORKPRINT'],
];
var findSource = function (tech, names) {
    var found = SOURCES.find(function (_a) {
        var re = _a[0];
        return re.test(tech);
    });
    if (!found)
        return '';
    return names === 'specific' ? found[1] : found[2];
};
// Scene names use dots or underscores instead of spaces. Dots in "H.264" and "5.1" are kept.
var undot = function (name) { return name
    .replace(/([HhXx])\.(26[45])/g, '$1@@$2')
    .replace(/(?<!\d)(\d)\.(\d)(?!\d)/g, '$1@@$2')
    .replace(/[._]/g, ' ')
    .replace(/@@/g, '.')
    .replace(/\s+/g, ' ')
    .trim(); };
var hasTechWord = function (text) { return new RegExp("(?:^|[^A-Za-z0-9])(?:".concat(TECH_WORDS, ")(?![A-Za-z0-9])"), 'i')
    .test(text); };
// "Show.Name.S01E02" and "Alien.1979.1080p" have few dots, but an episode code or a tech word gives them away
var isDotted = function (name) { return !/\s/.test(name) && /[._]/.test(name) && ((name.match(/[._]/g) || []).length >= 3 || /S\d{2}E\d{2}/i.test(name) || hasTechWord(name)); };
// "{imdb-tt1234567}" or "[tmdbid-123]" in names made for media servers
var MEDIA_ID = /\s*(?:\{(?:imdb|tmdb|tvdb)(?:id)?-\w+\}|\[(?:imdb|tmdb|tvdb)(?:id)?-\w+\])/gi;
var isGroup = function (group) { return group.length >= 2 && !isTechWord(group) && !/^sonarr$/i.test(group); };
var buildVideoTitleValues = function (fileName, videoBps, options) {
    if (options === void 0) { options = {}; }
    var name = (fileName.split('/').pop() || '').replace(/\.[^.]+$/, '').replace(/-TdarrCacheFile-[\w-]+/gi, '')
        .replace(MEDIA_ID, '');
    var releaseGroup = '';
    // "[Group] Show - 01 (1080p)", but not "[Title] (2020)" or "[Title] 2 (2020)"
    var leading = name.match(new RegExp('^\\[([^\\]]+)\\]([\\s._]*)(?=[^(\\[]*\\p{L})', 'u'));
    if (leading) {
        if (isGroup(leading[1].trim()))
            releaseGroup = leading[1].trim();
        name = name.slice(leading[0].length);
    }
    if (isDotted(name))
        name = undot(name);
    // Split the name into the title and the technical part. The technical part starts at the first bracket with a tech
    // word in it, "(WEBDL-1080p H.264 - GROUP)", or else everything from the first tech word, "1080p WEB-DL x264-GROUP".
    var techStart = -1;
    var bracketRe = /[([][^()[\]]*[)\]]/g;
    var bracket = bracketRe.exec(name);
    while (bracket) {
        if (techStart === -1 && hasTechWord(bracket[0]))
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
    var titlePart = (techStart > 0 ? name.slice(0, techStart) : name).replace(/[\s-]+$/, '').trim();
    var tech = techStart > 0 ? name.slice(techStart) : '';
    // Release group: after the last " - " inside the bracket, or "-GROUP" right after it or after the last tech word.
    var hasOtherGroup = false;
    var inBracket = tech.match(/ - ([^()[\]]+)[)\]]/);
    var trailing = tech.match(/-([A-Za-z0-9][\w.]*)$/);
    if (inBracket && isGroup(inBracket[1].trim())) {
        releaseGroup = inBracket[1].trim();
        hasOtherGroup = true;
        tech = tech.replace(inBracket[0], ')');
    }
    else if (trailing && isGroup(trailing[1])) {
        releaseGroup = trailing[1];
        hasOtherGroup = true;
        tech = tech.slice(0, trailing.index);
    }
    // With a group at the end too, the first bracket is part of the title: "[Title] 3 Subtitle (2020) (1080p - GROUP)"
    if (leading && hasOtherGroup)
        titlePart = "[".concat(leading[1], "]").concat(leading[2] ? ' ' : '').concat(titlePart);
    // the year at the end, or right before a last bracket: "Movie (2020) {Extended Cut}"
    var year = /\s*\(?\b(?:19|20)\d{2}(?:-\d{4})?\b\)?(?=$|\s*[([{](?!\d{4})[^()[\]{}]*[)\]}]$)/;
    var episode = titlePart.match(/\bS\d{2}\s?E\d{2,4}(?:[-+]?E\d{2,4})?\b/i);
    // "1917" is the whole title, not a year to remove
    var seriesTitle = titlePart.replace(year, '').trim() || titlePart;
    var episodeCode = '';
    var episodeTitle = '';
    if (episode) {
        episodeCode = episode[0].toUpperCase().replace(/\s/g, '');
        seriesTitle = titlePart.slice(0, episode.index).replace(/[\s-]+$/, '').trim();
        episodeTitle = titlePart.slice(episode.index + episode[0].length)
            .replace(/^[\s-]+/, '')
            .replace(/\s+(?:REPACK\d?|PROPER|iNTERNAL)$/i, '')
            .trim();
    }
    return {
        title: episode ? [episodeCode, episodeTitle].filter(Boolean).join(' - ') : seriesTitle,
        seriesTitle: seriesTitle,
        episodeCode: episodeCode,
        episodeTitle: episodeTitle,
        releaseGroup: releaseGroup,
        bitrate: formatVideoBitrate(videoBps, options.capitalKbps === true),
        resolution: String(options.resolution || ''),
        codec: String(options.codec || ''),
        source: findSource(tech, String(options.sourceNames || 'short')),
    };
};
exports.buildVideoTitleValues = buildVideoTitleValues;
var LAYOUT_NAMES = {
    mono: '1.0', stereo: '2.0', quad: '4.0', downmix: '2.0',
};
var CHANNEL_COUNTS = {
    1: '1.0', 2: '2.0', 3: '2.1', 4: '4.0', 5: '5.0', 6: '5.1', 7: '6.1', 8: '7.1',
};
// "5.1(side)" becomes "5.1", "5.1.2" stays "5.1.2"
var layoutLabel = function (stream) {
    var layout = String(stream.channel_layout || '').toLowerCase().replace(/\(.*\)$/, '');
    if (LAYOUT_NAMES[layout])
        return LAYOUT_NAMES[layout];
    if (/^\d\.\d(\.\d)?$/.test(layout))
        return layout;
    var channels = parseInt(stream.channels || 0, 10);
    return CHANNEL_COUNTS[channels] || (channels > 0 ? "".concat(channels, "ch") : '');
};
exports.layoutLabel = layoutLabel;
var CODEC_NAMES = {
    opus: 'Opus',
    aac: 'AAC',
    ac3: 'AC3',
    eac3: 'E-AC3',
    truehd: 'TrueHD',
    flac: 'FLAC',
    alac: 'ALAC',
    mp3: 'MP3',
    vorbis: 'Vorbis',
};
var codecLabel = function (stream) {
    var codec = String(stream.codec_name || '').toLowerCase();
    var profile = String(stream.profile || '');
    if (codec === 'dts') {
        if (/dts:?x/i.test(profile))
            return 'DTS:X';
        if (/dts-hd ma/i.test(profile))
            return 'DTS-HD MA';
        return 'DTS';
    }
    if (codec.startsWith('pcm'))
        return 'PCM';
    return CODEC_NAMES[codec] || codec.toUpperCase();
};
// "eng" and "en" become "English". Missing, "und" and unknown codes give no name.
var languageName = function (code) {
    if (!code || /^(und|mis|mul|zxx)$/i.test(code))
        return '';
    try {
        var name_1 = new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || '';
        return name_1.toLowerCase() === code.toLowerCase() ? '' : name_1;
    }
    catch (err) {
        return '';
    }
};
var audioTitleValues = function (stream, layoutMode, capitalKbps) {
    if (layoutMode === void 0) { layoutMode = 'all'; }
    if (capitalKbps === void 0) { capitalKbps = false; }
    var br = streamBitrate(stream);
    var isAtmos = /atmos/i.test("".concat(stream.profile || '', " ").concat((stream.tags && stream.tags.title) || ''));
    var addLayout = layoutMode === 'all' || (layoutMode === 'atmos' && isAtmos);
    var languageCode = String((stream.tags && stream.tags.language) || '');
    return {
        language: languageName(languageCode),
        languageCode: /^und$/i.test(languageCode) ? '' : languageCode,
        bitrate: br > 0 ? "".concat(roundTo16(br)).concat(capitalKbps ? 'Kbps' : 'kbps') : '',
        codec: codecLabel(stream),
        channels: layoutLabel(stream),
        layout: addLayout ? layoutLabel(stream) : '',
        atmos: isAtmos ? 'Atmos' : '',
    };
};
var buildAudioTitle = function (stream, template, layoutMode, capitalKbps) {
    if (template === void 0) { template = '${language} ${bitrate} - ${layout}'; }
    if (layoutMode === void 0) { layoutMode = 'all'; }
    if (capitalKbps === void 0) { capitalKbps = false; }
    return fillTemplate(template, audioTitleValues(stream, layoutMode, capitalKbps));
};
exports.buildAudioTitle = buildAudioTitle;
var runMkvPropEdit = function (args, spawnArgs) { return __awaiter(void 0, void 0, void 0, function () {
    var cli, res;
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0:
                cli = new cliUtils_1.CLI({
                    cli: args.mkvpropeditPath,
                    spawnArgs: spawnArgs,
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
                return [2 /*return*/];
        }
    });
}); };
var rescanFile = function (args) {
    var _a = args.inputFileObj, _id = _a._id, file = _a.file, DB = _a.DB, footprintId = _a.footprintId, hasClosedCaptions = _a.hasClosedCaptions;
    var fileToScan = {
        _id: _id,
        file: file,
        DB: DB,
        footprintId: footprintId,
    };
    // The result replaces the file object, so keep the data later plugins may need
    var scanTypes = {
        exifToolScan: true,
        mediaInfoScan: true,
        closedCaptionScan: hasClosedCaptions === true,
    };
    // added in 2.19.01
    if (typeof args.scanIndividualFile !== 'undefined') {
        return args.scanIndividualFile(fileToScan, scanTypes);
    }
    return args.deps.axiosMiddleware('api/v2/scan-individual-file', {
        file: fileToScan,
        scanTypes: scanTypes,
    });
};
var plugin = function (args) { return __awaiter(void 0, void 0, void 0, function () {
    var lib, filePath, fileObj, rawStreams, streams, videoStreams, videoIndex, videoStream, audioStreams, mkvArgs, capitalKbps, template, fileBitRate, videoBps, values, newTitle, currentTitle, trackNum, audioTemplate;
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
                if (!(args.inputs.refreshTrackStats === true)) return [3 /*break*/, 3];
                args.jobLog('Refreshing MKV track statistics tags before building titles.\n');
                return [4 /*yield*/, runMkvPropEdit(args, ['--add-track-statistics-tags', filePath])];
            case 1:
                _a.sent();
                return [4 /*yield*/, rescanFile(args)];
            case 2:
                fileObj = _a.sent();
                _a.label = 3;
            case 3:
                rawStreams = (fileObj.ffProbeData && fileObj.ffProbeData.streams) || [];
                streams = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
                videoStreams = streams.filter(function (s) { return s.codec_type === 'video'; });
                videoIndex = videoStreams.findIndex(function (s) { return !['mjpeg', 'png'].includes(String(s.codec_name || '').toLowerCase()); });
                videoStream = videoIndex >= 0 ? videoStreams[videoIndex] : undefined;
                audioStreams = streams.filter(function (s) { return s.codec_type === 'audio'; });
                mkvArgs = [filePath];
                capitalKbps = args.inputs.capitalKbps === true;
                template = String(args.inputs.videoTemplate).trim();
                if (args.inputs.setVideoTitle === true && template && videoStream) {
                    fileBitRate = parseInt(String(fileObj.bit_rate || 0), 10);
                    videoBps = streamBitrate(videoStream) || fileBitRate;
                    values = buildVideoTitleValues(filePath, videoBps, {
                        capitalKbps: capitalKbps,
                        sourceNames: args.inputs.sourceNames,
                        resolution: videoResolutionLabel(videoStream, fileObj.video_resolution),
                        codec: videoCodecLabel(videoStream),
                    });
                    newTitle = fillTemplate(template, values);
                    currentTitle = String((videoStream.tags && videoStream.tags.title) || '');
                    if (newTitle && newTitle !== currentTitle) {
                        trackNum = videoIndex + 1;
                        args.jobLog("Setting video track ".concat(trackNum, " title: \"").concat(newTitle, "\"\n"));
                        mkvArgs.push('--edit', "track:v".concat(trackNum), '--set', "name=".concat(newTitle));
                    }
                }
                audioTemplate = String(args.inputs.audioTemplate).trim();
                if (args.inputs.setAudioTitles === true && audioTemplate) {
                    audioStreams.forEach(function (stream, i) {
                        var newTitle = buildAudioTitle(stream, audioTemplate, String(args.inputs.channelLayout), capitalKbps);
                        if (!newTitle || newTitle === String((stream.tags && stream.tags.title) || ''))
                            return;
                        args.jobLog("Setting audio track ".concat(i + 1, " title: \"").concat(newTitle, "\"\n"));
                        mkvArgs.push('--edit', "track:a".concat(i + 1), '--set', "name=".concat(newTitle));
                    });
                }
                if (mkvArgs.length === 1) {
                    args.jobLog('Track titles already correct.\n');
                    return [2 /*return*/, { outputFileObj: fileObj, outputNumber: 1, variables: args.variables }];
                }
                return [4 /*yield*/, runMkvPropEdit(args, mkvArgs)];
            case 4:
                _a.sent();
                return [2 /*return*/, { outputFileObj: fileObj, outputNumber: 1, variables: args.variables }];
        }
    });
}); };
exports.plugin = plugin;
