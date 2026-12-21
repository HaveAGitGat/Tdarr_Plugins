"use strict";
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
exports.plugin = exports.details = void 0;
var tiersHint = 'Comma separated Mbps thresholds for 4K, 1080p, 720p and SD.';
var details = function () { return ({
    name: 'Check Bitrate By Resolution',
    description: "\n  Checks whether a file's bitrate is at or above a resolution-specific threshold (4K, 1080p, 720p, SD).\n  Output 1: bitrate is at or above the threshold for the file's resolution.\n  Output 2: bitrate is below the threshold.\n  Codec-neutral: chain with Check Video Codec, Check HDR Video or Check 10 Bit Video to build transcode filters\n  without duplicating Check Overall Bitrate nodes for every resolution.\n  ",
    style: {
        borderColor: 'orange',
    },
    tags: 'video',
    isStartPlugin: false,
    pType: '',
    requiresVersion: '2.11.01',
    sidebarPosition: -1,
    icon: 'faQuestion',
    inputs: [
        {
            label: 'Bitrate Thresholds (Mbps)',
            name: 'thresholds',
            type: 'string',
            defaultValue: '20,10,4,2',
            inputUI: {
                type: 'text',
            },
            tooltip: "Files at or above this bitrate route to output 1. ".concat(tiersHint),
        },
        {
            label: 'Separate HDR Thresholds',
            name: 'separateHdrThresholds',
            type: 'boolean',
            defaultValue: 'false',
            inputUI: {
                type: 'switch',
            },
            tooltip: 'Use higher thresholds for HDR video (PQ, HLG or Dolby Vision) instead of the main thresholds.',
        },
        {
            label: 'HDR Bitrate Thresholds (Mbps)',
            name: 'hdrThresholds',
            type: 'string',
            defaultValue: '25,12,4,2',
            inputUI: {
                type: 'text',
                displayConditions: {
                    logic: 'AND',
                    sets: [{ logic: 'AND', inputs: [{ name: 'separateHdrThresholds', value: 'true', condition: '===' }] }],
                },
            },
            tooltip: "Thresholds for HDR files when Separate HDR Thresholds is enabled. ".concat(tiersHint),
        },
        {
            label: 'Bitrate Source',
            name: 'source',
            type: 'string',
            defaultValue: 'overall',
            inputUI: {
                type: 'dropdown',
                options: [
                    'overall',
                    'video',
                ],
            },
            tooltip: "Which bitrate to compare against the threshold.\n      \\noverall - overall file bitrate (bit_rate)\n      \\nvideo - video stream bitrate (or Matroska BPS tag), falling back to overall file bitrate when missing",
        },
    ],
    outputs: [
        {
            number: 1,
            tooltip: 'Bitrate is at or above threshold',
        },
        {
            number: 2,
            tooltip: 'Bitrate is below threshold',
        },
    ],
}); };
exports.details = details;
var parseTiers = function (value) {
    var parts = String(value || '').split(',').map(function (v) { return parseFloat(v.trim()); });
    return [0, 1, 2, 3].map(function (i) { return (Number.isFinite(parts[i]) ? parts[i] : 0); });
};
var tierIndex = function (resolution, height) {
    if (resolution === '4KUHD' || resolution === 'DCI4K' || resolution === '8KUHD')
        return 0;
    if (resolution === '1080p' || resolution === '1440p')
        return 1;
    if (resolution === '720p')
        return 2;
    if (resolution === '480p' || resolution === '576p')
        return 3;
    if (height >= 2160)
        return 0;
    if (height >= 1080)
        return 1;
    if (height >= 720)
        return 2;
    return 3;
};
var isHdrStream = function (video) {
    var transfer = String(video.color_transfer || '').toLowerCase();
    if (transfer === 'smpte2084' || transfer === 'arib-std-b67')
        return true;
    var tag = String(video.codec_tag_string || '').toLowerCase();
    if (tag.includes('dvhe') || tag.includes('dvav') || tag.includes('dav1') || tag.includes('dvh1'))
        return true;
    var sideData = Array.isArray(video.side_data_list) ? video.side_data_list : [];
    return sideData.some(function (sd) { return sd.dv_profile !== undefined
        || /dovi|dolby|hdr10\+/i.test(String(sd.side_data_type || '')); });
};
var videoStreamBitrate = function (video) {
    var tags = (video.tags || {});
    var bpsTags = Object.keys(tags)
        .filter(function (key) { return /^bps(-|$)/i.test(key); })
        .map(function (key) { return tags[key]; });
    var candidates = __spreadArray([video.bit_rate, tags.BPS, tags['BPS-eng']], bpsTags, true);
    var found = candidates
        .map(function (v) { return parseInt(String(v || 0), 10); })
        .find(function (v) { return Number.isFinite(v) && v > 0; });
    return found || 0;
};
var plugin = function (args) {
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    var file = args.inputFileObj;
    var rawStreams = (file.ffProbeData && file.ffProbeData.streams) || [];
    var streams = Array.isArray(rawStreams) ? rawStreams : Object.values(rawStreams);
    var video = streams.find(function (s) { return s.codec_type === 'video' && !['mjpeg', 'png'].includes(String(s.codec_name || '').toLowerCase()); });
    if (!video) {
        args.jobLog('No video stream found, routing to below threshold.\n');
        return { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables };
    }
    var tierNames = ['4K', '1080p', '720p', 'SD'];
    var tier = tierIndex(String(file.video_resolution || ''), Number(video.height) || 0);
    var useHdr = args.inputs.separateHdrThresholds === true && isHdrStream(video);
    var threshold = parseTiers(useHdr ? args.inputs.hdrThresholds : args.inputs.thresholds)[tier];
    var overallBps = Number(file.bit_rate || 0);
    var bps = args.inputs.source === 'video' ? (videoStreamBitrate(video) || overallBps) : overallBps;
    var bitrateMbps = bps / 1000 / 1000;
    args.jobLog("".concat(tierNames[tier], " (").concat(useHdr ? 'HDR' : 'SDR', "): ").concat(bitrateMbps.toFixed(2), " Mbps vs ").concat(threshold, " Mbps threshold\n"));
    var above = bitrateMbps >= threshold;
    return {
        outputFileObj: args.inputFileObj,
        outputNumber: above ? 1 : 2,
        variables: args.variables,
    };
};
exports.plugin = plugin;
