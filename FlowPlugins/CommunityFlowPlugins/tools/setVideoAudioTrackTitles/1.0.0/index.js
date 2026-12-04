"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.layoutLabel = exports.fillTemplate = exports.details = exports.buildVideoTitleValues = exports.buildAudioTitle = void 0;
/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
/* eslint-disable no-template-curly-in-string */
var details = function () { return ({
    name: 'Set Video & Audio Track Titles',
    description: "\n  Sets the video track title from the filename and the video bitrate, for example\n  \"S01E02 - Episode Title | GROUP - 5.5Mbps - WEB\", and audio track titles to their bitrate, for example \"448kbps\".\n  Only changes MKV files, in place with mkvpropedit, and only the titles that are not already correct.\n  Use it at the end of a flow, after the file has its final streams and name.\n  ",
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
            tooltip: "Title for the video track. Empty tokens are removed together with the separator next to them.\n      \\nTokens:\\n\n      ${title} - \"SxxExx - Episode Title\" for episodes, the title without the year for movies\n      ${seriesTitle} ${episodeCode} ${episodeTitle} - the parts of ${title}\n      ${releaseGroup} - release group from the filename\n      ${bitrate} - video bitrate, e.g. 5.5Mbps or 640kbps\n      ${source} - source from the filename, see Source Names",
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
            defaultValue: 'atmos',
            inputUI: {
                type: 'dropdown',
                options: [
                    'atmos',
                    'all',
                    'off',
                ],
                displayConditions: {
                    logic: 'AND',
                    sets: [{ logic: 'AND', inputs: [{ name: 'setAudioTitles', value: 'true', condition: '===' }] }],
                },
            },
            tooltip: "Which audio tracks the ${layout} token is filled in for, for example \"768kbps - 5.1\". The layout comes\n      from ffprobe's channel_layout, so height channels are kept (5.1.2), and from the channel count when that is\n      missing. ${channels} is always filled in.\n      \\natmos - only Atmos tracks\n      \\nall - every audio track\n      \\noff - never",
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
    var tags = stream.tags || {};
    return parseInt(tags['BPS-eng'] || tags.BPS || 0, 10) || parseInt(stream.bit_rate || 0, 10) || 0;
};
var formatVideoBitrate = function (bps, capitalKbps) {
    var kbps = bps / 1000;
    if (kbps <= 0)
        return '';
    if (kbps < 700)
        return "".concat(roundTo16(bps)).concat(capitalKbps ? 'Kbps' : 'kbps');
    return "".concat(Math.round((kbps / 1000) * 2) / 2, "Mbps");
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
var isGroup = function (group) { return group.length >= 2 && !isTechWord(group) && !/^sonarr$/i.test(group); };
var buildVideoTitleValues = function (fileName, videoBps, options) {
    if (options === void 0) { options = {}; }
    var name = (fileName.split('/').pop() || '').replace(/\.[^.]+$/, '').replace(/-TdarrCacheFile-[\w-]+/gi, '');
    var releaseGroup = '';
    // "[Group] Show - 01 (1080p)", but not "[Title] (2020)"
    var leading = name.match(/^\[([^\]]+)\]\s*(?!\(\d{4})/);
    if (leading) {
        if (isGroup(leading[1].trim()))
            releaseGroup = leading[1].trim();
        name = name.slice(leading[0].length);
    }
    if (!/\s/.test(name) && (name.match(/[._]/g) || []).length >= 3)
        name = undot(name);
    // Split the name into the title and the technical part. The technical part starts at the first bracket with a tech
    // word in it, "(WEBDL-1080p H.264 - GROUP)", or else everything from the first tech word, "1080p WEB-DL x264-GROUP".
    var techStart = -1;
    var bracketRe = /[([][^()[\]]*[)\]]/g;
    var hasTechWord = new RegExp("(?:^|[^A-Za-z0-9])(?:".concat(TECH_WORDS, ")(?![A-Za-z0-9])"), 'i');
    var bracket = bracketRe.exec(name);
    while (bracket) {
        if (techStart === -1 && hasTechWord.test(bracket[0]))
            techStart = bracket.index;
        bracket = bracketRe.exec(name);
    }
    if (techStart === -1) {
        var firstTech = name.match(new RegExp("\\s(?:".concat(TECH_WORDS, ")(?![A-Za-z0-9])"), 'i'));
        if (firstTech)
            techStart = firstTech.index;
    }
    var titlePart = (techStart > 0 ? name.slice(0, techStart) : name).replace(/[\s-]+$/, '').trim();
    var tech = techStart > 0 ? name.slice(techStart) : '';
    // Release group: after the last " - " inside the bracket, or "-GROUP" right after it or after the last tech word.
    var inBracket = tech.match(/ - ([^()[\]]+)[)\]]/);
    var trailing = tech.match(/-([A-Za-z0-9][\w.]*)$/);
    if (inBracket && isGroup(inBracket[1].trim())) {
        releaseGroup = inBracket[1].trim();
        tech = tech.replace(inBracket[0], ')');
    }
    else if (trailing && isGroup(trailing[1])) {
        releaseGroup = trailing[1];
        tech = tech.slice(0, trailing.index);
    }
    var year = /\s*\(?\b(?:19|20)\d{2}(?:-\d{4})?\b\)?$/;
    var episode = titlePart.match(/\bS\d{2}\s?E\d{2,4}(?:[-+]?E\d{2,4})?\b/i);
    var seriesTitle = titlePart.replace(year, '').trim();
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
    if (layoutMode === void 0) { layoutMode = 'atmos'; }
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
    if (layoutMode === void 0) { layoutMode = 'atmos'; }
    if (capitalKbps === void 0) { capitalKbps = false; }
    return fillTemplate(template, audioTitleValues(stream, layoutMode, capitalKbps));
};
exports.buildAudioTitle = buildAudioTitle;
var plugin = function (args) {
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    var spawnSync = require('child_process').spawnSync;
    var done = { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
    var filePath = args.inputFileObj._id;
    if (!/\.mkv$/i.test(filePath)) {
        args.jobLog('Not an MKV file, skipping.\n');
        return done;
    }
    var rawStreams = (args.inputFileObj.ffProbeData && args.inputFileObj.ffProbeData.streams) || [];
    var streams = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
    var videoStream = streams.find(function (s) { return s.codec_type === 'video'
        && !['mjpeg', 'png'].includes(String(s.codec_name || '').toLowerCase()); });
    var audioStreams = streams.filter(function (s) { return s.codec_type === 'audio'; });
    var mkvArgs = [filePath];
    var capitalKbps = args.inputs.capitalKbps === true;
    var template = String(args.inputs.videoTemplate).trim();
    if (args.inputs.setVideoTitle === true && template && videoStream) {
        var nameSource = (args.originalLibraryFile && args.originalLibraryFile._id) || filePath;
        var fileBitRate = parseInt(String(args.inputFileObj.bit_rate || 0), 10);
        var videoBps = streamBitrate(videoStream) || fileBitRate;
        var values = buildVideoTitleValues(nameSource, videoBps, {
            capitalKbps: capitalKbps,
            sourceNames: args.inputs.sourceNames,
        });
        var newTitle = fillTemplate(template, values);
        var currentTitle = String((videoStream.tags && videoStream.tags.title) || '');
        var cqpMatch = currentTitle.match(/- CQP \d+$/);
        if (cqpMatch && !newTitle.includes('CQP'))
            newTitle = "".concat(newTitle, " ").concat(cqpMatch[0]);
        if (newTitle && newTitle !== currentTitle) {
            args.jobLog("Setting video title: \"".concat(newTitle, "\"\n"));
            mkvArgs.push('--edit', 'track:v1', '--set', "name=".concat(newTitle));
        }
    }
    var audioTemplate = String(args.inputs.audioTemplate).trim();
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
        return done;
    }
    var res = spawnSync(args.mkvpropeditPath, mkvArgs, { encoding: 'utf8', timeout: 60000 });
    if (res.status !== 0 && res.status !== 1) {
        args.jobLog("mkvpropedit failed: ".concat(res.stderr || res.stdout || res.error, "\n"));
        throw new Error('mkvpropedit failed');
    }
    return done;
};
exports.plugin = plugin;
