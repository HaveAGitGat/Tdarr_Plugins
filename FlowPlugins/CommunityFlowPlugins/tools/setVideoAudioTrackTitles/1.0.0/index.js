"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.measureAss = exports.fillTemplate = exports.details = exports.buildVideoTitleValues = exports.buildAudioTitle = void 0;
/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
/* eslint-disable no-template-curly-in-string */
var details = function () { return ({
    name: 'Set Video & Audio Track Titles',
    description: "\n  Sets the video track title from the filename and the video bitrate, for example\n  \"S01E02 - Episode Title | GROUP - 5.5Mbps - WEB\", and audio track titles to their bitrate, for example \"448kbps\".\n  Can also fill in missing subtitle languages from the MediaInfo scan and measure the size of ASS subtitles.\n  Only changes MKV files, in place with mkvpropedit, and only the titles that are not already correct.\n  Use it at the end of a flow, after the file has its final streams and name.\n  ",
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
            label: 'Video Title Template',
            name: 'videoTemplate',
            type: 'string',
            defaultValue: '${title} | ${releaseGroup} - ${bitrate} - ${source}',
            inputUI: {
                type: 'text',
            },
            tooltip: "Title for the video track. Empty tokens are removed together with the separator next to them.\n      Leave empty to leave the video title alone.\n      \\nTokens:\\n\n      ${title} - \"SxxExx - Episode Title\" for episodes, the cleaned title for movies\n      ${seriesTitle} ${episodeCode} ${episodeTitle} - the parts of ${title}\n      ${releaseGroup} - release group from the filename\n      ${bitrate} - video bitrate, e.g. 5.5Mbps or 640kbps\n      ${source} - Bluray, WEB or HDTV",
        },
        {
            label: 'Set Audio Titles',
            name: 'setAudioTitles',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: {
                type: 'switch',
            },
            tooltip: 'Set each audio track title to its bitrate, rounded to 16 kbps, for example "448kbps".',
        },
        {
            label: 'Add Channel Layout For Atmos',
            name: 'atmosLayout',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: {
                type: 'switch',
                displayConditions: {
                    logic: 'AND',
                    sets: [{ logic: 'AND', inputs: [{ name: 'setAudioTitles', value: 'true', condition: '===' }] }],
                },
            },
            tooltip: 'Add the channel layout to the title of Atmos tracks, for example "768kbps - 5.1".',
        },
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
            tooltip: "Measure the dialogue font size of ASS/SSA subtitles as a share of the video height and store it in a\n      TDARR_SUB_RATIO file tag. Tracks below the threshold are also listed in a TDARR_SUB_SMALL tag,\n      so you can find files with hard to read subtitles. Only measures, the subtitles are not changed.",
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
}); };
exports.details = details;
var stripAllTokens = function (input) {
    var s = input;
    var patterns = [
        /\b(Rus|Eng|Ger|Fre|Spa|Ita|Por|Jpn|Chi|Kor|Ara|Pol|Dut|Swe|Nor|Dan|Fin|Tur|Heb|Hin|Vie|Tha)\b/g,
        /\b(TV-MA|TV-14|TV-PG|TV-G|TV-Y7|TV-Y|MA15\+|R18\+|M15\+|NC-17|PG-13|MA)\b/g,
        /\bH\.?264\b/gi, /\bH\s264\b/gi, /\bx264\b/gi, /\bAVC\b/gi, /\bH\.?265\b/gi, /\bH\s265\b/gi, /\bx265\b/gi,
        /\bHEVC\b/gi, /\bAV1\b/gi, /\bHi10P?\b/gi, /\b10bit\b/gi, /\b[248]K\b/gi,
        /\b(WEB-DL|WEBDL|WEBRip|WEB-Rip|WEB|BluRay|Blu-Ray|Bluray|BDRip|BDRemux|BD)[-\s]?(?=\d{3,4}p)/gi,
        new RegExp('\\b(AMZN|DSNP|NF|CR|WEB-DL|WEBDL|WEBRip|WEB-Rip|BluRay|Blu-Ray|Bluray|BDRemux|BD[-\\s]?Remux'
            + '|BluRay[-\\s]?Remux|REMUX|BDRip|BD|UHD|Hybrid|HDTV|PDTV|DVD|SDTV|HDCAM)\\b', 'gi'),
        /(?<![a-zA-Z])WEB(?![-a-zA-Z])/g, /\bREPACK\b/gi, /\bPROPER\b/gi, /\bREAL\b/gi, /\bRERIP\b/gi, /\bDDPA\b/gi,
        /(?<![a-zA-Z])MAX(?![a-zA-Z])/g, /(?<![SE]\d)\bv[23]\b(?!\d)/gi,
        /\bVOSTFR\b/gi, /\bVOSTA\b/gi, /\bVOSTDE\b/gi, /\bVOSTES\b/gi, /\bVFF\b/g, /(?<![a-zA-Z])VF(?![a-zA-Z])/g,
        /\bMSubs?\b/gi, /\bMulti-?Subs?\b/gi,
        /\bDTS[-\s]?HD[-\s]?MA\b/gi, /\bDTS[-\s]?HD[-\s]?HRA\b/gi, /\bDTS[-\s]?HD\b/gi, /\bDTS:X\b/gi, /\bDTS\b/gi,
        /\bTrueHD\b/gi, /\bAtmos\b/gi, /\bDDP\s*5[\s.]?1\b/gi, /\bDDP\s*2[\s.]?0\b/gi, /\bDDP\b/gi, /\bDD\+\b/gi,
        /\bDD\s*5[\s.]?1\b/gi, /\bDD\s*7[\s.]?1\b/gi, /\bDD\s*2[\s.]?0\b/gi, /\bDD\b/gi, /\bEAC3\b/gi,
        /\bAC3\s*5[\s.]?1\b/gi, /\bAC3\s*2[\s.]?0\b/gi, /\bAC3\b/gi, /\bAAC\s*2[\s.]?0\b/gi, /\bAAC\b/gi,
        /\bFLAC\s*2[\s.]?0\b/gi, /\bFLAC\b/gi, /\bOpus\s*2[\s.]?0\b/gi, /\bOpus\b/gi, /\bMP3\b/gi,
        /\b5[\s.]1\b/gi, /\b7[\s.]1\b/gi, /\b2[\s.]0\b/gi,
        /\bDual-?Audio\b/gi, /\bDUAL(?!-Audio)\b/gi, /\bMulti-?Audio\b/gi, /\bMULTi\b/gi,
        /\bHDR10\+\b/gi, /\bHDR10\b/gi, /\bHDR\b/gi, /\bDolby\s*Vision\b/gi, /(?<![a-zA-Z])DV(?![a-zA-Z])/g, /\bHLG\b/gi,
        /\biT\b/g,
    ];
    patterns.forEach(function (re) {
        s = s.replace(re, '');
    });
    return s
        .replace(/\s*\+\s*/g, ' ')
        .replace(/\b\d{3,4}p\b/gi, '')
        .replace(/\(\s*[-\s]*\)/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/-[a-zA-Z0-9][a-zA-Z0-9_-]*$/, '')
        .replace(/^[,\-\s]+|[,\-\s]+$/g, '')
        .trim();
};
var fixDots = function (s) { return s
    .replace(/\b(Mr|Mrs|Ms|Dr|St|Jr|Sr|Prof|vs)\.(?=\s)/gi, '$1DOT')
    .replace(/\.([a-z]{2,4})(?=\s|-|$)/gi, 'DOT$1')
    .replace(/[._]/g, ' ')
    .replace(/DOT/g, '.'); };
var TECH_TOKEN_RE = new RegExp('^(?:\\d{3,4}p|4k|8k|hevc|h\\.?26[45]|avc|x26[45]|av1|vp9|vp8|webdl|web-?dl|webrip'
    + '|web-?rip|web|bluray|blu-?ray|bdrip|bdremux|bd|remux|hdtv|pdtv|sdtv|dvd|hdcam|opus|flac'
    + '|dts(?:-?hd)?(?:-?ma|-?hra)?|dts:x|truehd|atmos|ac3|eac3|ddp\\d?(?:\\.\\d)?|dd\\+?|aac|mp3|pcm|alac'
    + '|hdr10\\+?|hdr|dv|hlg|multi-?audio|dual-?audio|multi|dual|uhd|hybrid|repack|proper|real|rerip)$', 'i');
var isTechToken = function (str) { return TECH_TOKEN_RE.test((str || '').trim()); };
var roundTo16 = function (bps) { return Math.round(bps / 1000 / 16) * 16; };
var streamBitrate = function (stream) {
    var tags = stream.tags || {};
    return parseInt(tags['BPS-eng'] || tags.BPS || 0, 10) || parseInt(stream.bit_rate || 0, 10) || 0;
};
var formatVideoBitrate = function (bps) {
    var kbps = bps / 1000;
    if (kbps <= 0)
        return '';
    if (kbps < 700)
        return "".concat(roundTo16(bps), "kbps");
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
// Scene-style names (Show.Name.S01E02.1080p.WEB-DL.DDP5.1.H.264-GROUP) are rewritten into the Sonarr/Radarr
// style the parser expects: "Show Name S01E02 Episode Title (1080p WEB-DL DDP5.1 H.264 - GROUP)".
var sceneToSpaced = function (input) {
    if (/\s/.test(input) || (input.match(/[._]/g) || []).length < 3)
        return input;
    var name = input
        .replace(/(?<![A-Za-z0-9])([HhXx])\.(26[45])(?![0-9])/g, '$1@@DOT@@$2')
        .replace(/(\d)\.(\d)(?!\d)/g, '$1@@DOT@@$2')
        .replace(/[._]/g, ' ')
        .split('@@DOT@@')
        .join('.')
        .replace(/\s+/g, ' ')
        .trim();
    var group = '';
    var groupMatch = name.match(/-([A-Za-z0-9]+)$/);
    if (groupMatch && !isTechToken(groupMatch[1])) {
        group = groupMatch[1];
        name = name.slice(0, name.length - groupMatch[0].length);
    }
    var techStart = name.search(new RegExp('\\s(?=(?:\\d{3,4}p|UHD|BluRay|Blu-Ray|BDRip|BRRip|REMUX|WEB-DL|WEBDL'
        + '|WEBRip|WEB|HDTV|DVDRip|x26[45]|H\\.26[45]|HEVC|AVC)(?![A-Za-z0-9]))', 'i'));
    if (techStart <= 0)
        return name;
    var prefix = name.slice(0, techStart)
        .replace(/^(.+\S)\s((?:19|20)\d{2})(?=\s|$)(?!.*\s(?:19|20)\d{2}(?:\s|$))/, '$1 ($2)');
    return "".concat(prefix, " (").concat(name.slice(techStart).trim()).concat(group ? " - ".concat(group) : '', ")");
};
var buildVideoTitleValues = function (fileName, videoBps) {
    var filename = sceneToSpaced((fileName.split('/').pop() || '').replace(/\.[^.]+$/, '')
        .replace(/-TdarrCacheFile-[a-zA-Z0-9_-]+/gi, ''));
    var isBracketedMovieTitle = /^\[[^\]]+\](?!\s)/.test(filename) && /\(\d{4}(?:-\d{4})?\)/.test(filename);
    var epCodeMatch = filename.match(/\b(S\d{2}[\s]?E\d{2,4}(?:[-+]E\d{2,4})?)\b/i);
    var episodeCode = epCodeMatch ? epCodeMatch[1].toUpperCase() : '';
    var seriesTitle = '';
    var episodeTitle = '';
    if (epCodeMatch) {
        seriesTitle = fixDots(filename.substring(0, filename.indexOf(epCodeMatch[1]))).replace(/[-\s]+$/, '').trim();
        var afterCode = filename.substring(filename.indexOf(epCodeMatch[1]) + epCodeMatch[1].length);
        episodeTitle = stripAllTokens(fixDots(afterCode.replace(/[[(].*$/, '').replace(/^\s*-\s*/, '')).trim());
    }
    else {
        seriesTitle = stripAllTokens(fixDots(filename
            .replace(new RegExp('\\([^)]*(?:WEB|Bluray|Remux|HDTV|HEVC|H\\.264|AV1|HDR|DDP|AC3|DTS|TrueHD|FLAC|Opus'
            + '|\\d{3,4}p)[^)]*\\)', 'gi'), '')
            .replace(/\(\d{4}(?:-\d{4})?\)/g, '')));
    }
    var source = '';
    if (/\b(BDRemux|BD[-\s]?Remux|BluRay[-\s]?Remux|Remux)\b/i.test(filename))
        source = 'Bluray';
    else if (/\b(BDRip|BluRay|Blu-Ray|Bluray)\b|\bBD(?=[-\s]?\d{3,4}p)/i.test(filename))
        source = 'Bluray';
    else if (/\b(WEB-DL|WEBDL|WEBRip|WEB-Rip|WEB)\b/i.test(filename))
        source = 'WEB';
    else if (/\bHDTV\b/i.test(filename))
        source = 'HDTV';
    var releaseGroup = '';
    var techInParens = 'WEB|Bluray|Remux|HDTV|PDTV|DVD|SDTV|HEVC|H\\.264|AV1|HDR|DDP|AC3|DTS|TrueHD|FLAC|Opus'
        + '|\\d{3,4}p';
    var parenGroupMatch = filename.match(new RegExp("\\(([^()]*(?:".concat(techInParens, ")[^()]*)\\)"), 'i'));
    if (parenGroupMatch) {
        var inner = parenGroupMatch[1];
        var lastSepIdx = inner.lastIndexOf(' - ');
        if (lastSepIdx !== -1) {
            var candidate = inner.slice(lastSepIdx + 3).trim();
            var stuckPrefix = candidate.match(new RegExp('^(\\d{3,4}p|HEVC|H\\.264|AVC|AV1|WEBDL|WEBRip|WEB|BluRay|Bluray'
                + '|Remux|HDTV|Opus|FLAC|DTS|TrueHD|AC3|EAC3|DDP|AAC)-(.+)$', 'i'));
            if (stuckPrefix)
                candidate = stuckPrefix[2];
            if (candidate.length >= 2 && !isTechToken(candidate) && !/\s{2,}/.test(candidate))
                releaseGroup = candidate;
        }
    }
    if (!releaseGroup && !isBracketedMovieTitle) {
        var leadingBracketMatch = filename.match(/^\[([^\]]+)\]\s*/);
        if (leadingBracketMatch && !isTechToken(leadingBracketMatch[1].trim())) {
            releaseGroup = leadingBracketMatch[1].trim();
        }
    }
    if (!releaseGroup) {
        var groupName = '[a-zA-Z0-9\\u0400-\\u04FF_-]+(?: [a-zA-Z0-9\\u0400-\\u04FF_-]+)*';
        var techPrefix = '(?:\\d{3,4}p|HEVC|H\\.264|AVC|AV1|WEBDL|WEBRip|WEB|BluRay|Bluray|Remux|HDTV|Opus|FLAC|DTS'
            + '|TrueHD|AC3|EAC3|DDP|AAC)';
        var m = filename.match(new RegExp("(?:".concat(techPrefix, "-)+(").concat(groupName, ")$"), 'i'));
        if (m && m[1].trim().length >= 2 && !isTechToken(m[1]))
            releaseGroup = m[1].trim();
    }
    if (/^sonarr$/i.test(releaseGroup.trim()))
        releaseGroup = '';
    var titleParts = epCodeMatch ? [episodeCode, episodeTitle] : [seriesTitle];
    return {
        title: titleParts.filter(Boolean).join(' - '),
        seriesTitle: seriesTitle,
        episodeCode: episodeCode,
        episodeTitle: episodeTitle,
        releaseGroup: releaseGroup,
        bitrate: formatVideoBitrate(videoBps),
        source: source,
    };
};
exports.buildVideoTitleValues = buildVideoTitleValues;
var buildAudioTitle = function (stream, atmosLayout) {
    var br = streamBitrate(stream);
    var bitrateLabel = br > 0 ? "".concat(roundTo16(br), "kbps") : '';
    var isAtmos = /atmos/i.test("".concat(stream.profile || '', " ").concat((stream.tags && stream.tags.title) || ''));
    if (!atmosLayout || !isAtmos)
        return bitrateLabel;
    var channels = parseInt(stream.channels || 2, 10);
    var layoutLabels = {
        8: '7.1', 6: '5.1', 2: '2.0', 1: '1.0',
    };
    return [bitrateLabel, layoutLabels[channels] || "".concat(channels, "ch")].filter(Boolean).join(' - ');
};
exports.buildAudioTitle = buildAudioTitle;
var measureAss = function (text) {
    var skipStyle = /sign|title|titre|kara|song|lyric|insert|\b(op|ed)\b|^(op|ed)[\s_\d-]/i;
    var skipText = /\\(pos|move|kf|ko|k|K|clip|iclip|org|p[1-9])/;
    var resX = 0;
    var resY = 0;
    var section = '';
    var styleFmt = null;
    var eventFmt = null;
    var sizes = {};
    var counts = {};
    text.split(/\r?\n/).forEach(function (raw) {
        var l = raw.replace(/^\uFEFF/, '');
        if (/^\[.*\]$/.test(l.trim())) {
            section = l.trim().toLowerCase();
            return;
        }
        var m = l.match(/^PlayResX:\s*(\d+)/i);
        if (m) {
            resX = parseInt(m[1], 10);
            return;
        }
        m = l.match(/^PlayResY:\s*(\d+)/i);
        if (m) {
            resY = parseInt(m[1], 10);
            return;
        }
        if (/^Format:/i.test(l)) {
            var f = l.replace(/^Format:\s*/i, '').split(',').map(function (x) { return x.trim().toLowerCase(); });
            if (section.includes('styles'))
                styleFmt = f;
            else if (section.includes('events'))
                eventFmt = f;
            return;
        }
        if (/^Style:/i.test(l)) {
            var parts = l.replace(/^Style:\s*/i, '').split(',');
            var ni = styleFmt && styleFmt.indexOf('name') >= 0 ? styleFmt.indexOf('name') : 0;
            var si = styleFmt && styleFmt.indexOf('fontsize') >= 0 ? styleFmt.indexOf('fontsize') : 2;
            sizes[(parts[ni] || '').trim()] = parseFloat(parts[si]);
            return;
        }
        if (/^Dialogue:/i.test(l)) {
            var parts = l.replace(/^Dialogue:\s*/i, '').split(',');
            var fmt = (eventFmt || []);
            var n = fmt.length || 10;
            var sti = fmt.indexOf('style') >= 0 ? fmt.indexOf('style') : 3;
            var dialogue = parts.slice(n - 1).join(',');
            var styleName = (parts[sti] || '').trim().replace(/^\*/, '');
            if (skipStyle.test(styleName) || skipText.test(dialogue))
                return;
            counts[styleName] = (counts[styleName] || 0) + 1;
        }
    });
    if (!resY) {
        if (!resX)
            resY = 288;
        else
            resY = resX === 1280 ? 1024 : Math.round((resX * 3) / 4);
    }
    var mainStyle = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
    if (!mainStyle || !sizes[mainStyle])
        return null;
    return { resY: resY, mainStyle: mainStyle, fontSize: sizes[mainStyle] };
};
exports.measureAss = measureAss;
var xmlEsc = function (v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
var plugin = function (args) {
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    var spawnSync = require('child_process').spawnSync;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    var fs = require('fs');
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
    var subtitleStreams = streams.filter(function (s) { return s.codec_type === 'subtitle'; });
    var mkvArgs = [filePath];
    var template = String(args.inputs.videoTemplate).trim();
    if (template && videoStream) {
        var nameSource = (args.originalLibraryFile && args.originalLibraryFile._id) || filePath;
        var fileBitRate = parseInt(String(args.inputFileObj.bit_rate || 0), 10);
        var videoBps = streamBitrate(videoStream) || fileBitRate;
        var newTitle = fillTemplate(template, buildVideoTitleValues(nameSource, videoBps));
        var currentTitle = String((videoStream.tags && videoStream.tags.title) || '');
        var cqpMatch = currentTitle.match(/- CQP \d+$/);
        if (cqpMatch && !newTitle.includes('CQP'))
            newTitle = "".concat(newTitle, " ").concat(cqpMatch[0]);
        if (newTitle && newTitle !== currentTitle) {
            args.jobLog("Setting video title: \"".concat(newTitle, "\"\n"));
            mkvArgs.push('--edit', 'track:v1', '--set', "name=".concat(newTitle));
        }
    }
    if (args.inputs.setAudioTitles === true) {
        audioStreams.forEach(function (stream, i) {
            var newTitle = buildAudioTitle(stream, args.inputs.atmosLayout === true);
            if (!newTitle || newTitle === String((stream.tags && stream.tags.title) || ''))
                return;
            args.jobLog("Setting audio track ".concat(i + 1, " title: \"").concat(newTitle, "\"\n"));
            mkvArgs.push('--edit', "track:a".concat(i + 1), '--set', "name=".concat(newTitle));
        });
    }
    var backfilled = false;
    if (args.inputs.backfillSubtitleLanguages === true) {
        var fileObj = args.inputFileObj;
        var tracks_1 = (fileObj.mediaInfo && fileObj.mediaInfo.track)
            || (fileObj.meta && fileObj.meta.mediaInfo && fileObj.meta.mediaInfo.track) || [];
        subtitleStreams.forEach(function (s, i) {
            var currentLang = String((s.tags && s.tags.language) || '').toLowerCase();
            if (currentLang && currentLang !== 'und')
                return;
            var mi = tracks_1.find(function (t) { return String(t.StreamOrder) === String(s.index); });
            if (!mi || !mi.Language)
                return;
            args.jobLog("Setting language of subtitle track ".concat(i + 1, " to ").concat(mi.Language, "\n"));
            mkvArgs.push('--edit', "track:s".concat(i + 1), '--set', "language-ietf=".concat(mi.Language));
            backfilled = true;
        });
    }
    if (mkvArgs.length > 1) {
        var res = spawnSync(args.mkvpropeditPath, mkvArgs, { encoding: 'utf8', timeout: 60000 });
        if (res.status !== 0 && res.status !== 1) {
            args.jobLog("mkvpropedit failed: ".concat(res.stderr || res.stdout || res.error, "\n"));
            throw new Error('mkvpropedit failed');
        }
    }
    else {
        args.jobLog('Track titles already correct.\n');
    }
    if (args.inputs.measureSubtitles === true && !backfilled) {
        var languages_1 = String(args.inputs.measureLanguages).split(',').map(function (l) { return l.trim().toLowerCase(); })
            .filter(function (l) { return l.length > 0; });
        var formatTags_1 = ((args.inputFileObj.ffProbeData && args.inputFileObj.ffProbeData.format
            && args.inputFileObj.ffProbeData.format.tags) || {});
        var targets = subtitleStreams
            .map(function (s, i) { return ({ s: s, trackNum: i + 1, lang: String((s.tags && s.tags.language) || '').toLowerCase() }); })
            .filter(function (t) { return ['ass', 'ssa'].includes(String(t.s.codec_name || '').toLowerCase()) && languages_1.includes(t.lang); });
        if (Object.keys(formatTags_1).some(function (k) { return k.toUpperCase() === 'TDARR_SUB_RATIO'; })) {
            args.jobLog('Subtitle size already measured.\n');
        }
        else if (targets.length === 0) {
            args.jobLog('No ASS/SSA subtitles to measure.\n');
        }
        else {
            var results_1 = [];
            var small_1 = [];
            targets.forEach(function (t) {
                var extract = spawnSync(args.ffmpegPath, ['-nostdin', '-v', 'error', '-i', filePath, '-map', "0:".concat(t.s.index), '-t', '600', '-c', 'copy', '-f', 'ass', '-'], { encoding: 'utf8', timeout: 180000, maxBuffer: 64 * 1024 * 1024 });
                var size = extract.status === 0 ? measureAss(extract.stdout) : null;
                if (!size) {
                    args.jobLog("Could not measure subtitle track ".concat(t.trackNum, "\n"));
                    return;
                }
                var ratio = size.fontSize / size.resY;
                var entry = "s".concat(t.trackNum, " ").concat(t.lang, " ").concat(ratio.toFixed(3), " ").concat(size.mainStyle);
                results_1.push(entry);
                if (ratio < Number(args.inputs.smallThreshold))
                    small_1.push(entry);
            });
            if (results_1.length > 0) {
                var merged_1 = {};
                Object.keys(formatTags_1).forEach(function (k) {
                    if (!/^TDARR_SUB_(RATIO|SMALL)$/i.test(k))
                        merged_1[k] = String(formatTags_1[k]);
                });
                merged_1.TDARR_SUB_RATIO = results_1.join('; ');
                if (small_1.length)
                    merged_1.TDARR_SUB_SMALL = small_1.join('; ');
                var simples = Object.keys(merged_1).map(function (k) { return "    <Simple>\n      <Name>".concat(xmlEsc(k), "</Name>\n")
                    + "      <String>".concat(xmlEsc(merged_1[k]), "</String>\n    </Simple>\n"); }).join('');
                var tagFile = "".concat(filePath, ".tdarr_subtags.xml");
                fs.writeFileSync(tagFile, '<?xml version="1.0" encoding="UTF-8"?>\n'
                    + "<!DOCTYPE Tags SYSTEM \"matroskatags.dtd\">\n<Tags>\n  <Tag>\n".concat(simples, "  </Tag>\n</Tags>\n"));
                var res = spawnSync(args.mkvpropeditPath, [filePath, '--tags', "global:".concat(tagFile)], { encoding: 'utf8' });
                fs.unlinkSync(tagFile);
                var smallText = small_1.length ? " | TDARR_SUB_SMALL=".concat(merged_1.TDARR_SUB_SMALL) : '';
                args.jobLog(res.status === 0 || res.status === 1
                    ? "TDARR_SUB_RATIO=".concat(merged_1.TDARR_SUB_RATIO).concat(smallText, "\n")
                    : "Writing subtitle size tags failed: ".concat(res.stderr, "\n"));
            }
        }
    }
    return done;
};
exports.plugin = plugin;
