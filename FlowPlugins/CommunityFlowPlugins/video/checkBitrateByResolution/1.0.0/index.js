"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.details = void 0;
var hdrUtils_1 = __importDefault(require("../../../../FlowHelpers/1.0.0/hdrUtils"));
var details = function () { return ({
    name: 'Check Bitrate By Resolution',
    description: "Check if bitrate is at or above the threshold for the file's resolution (4K, 1080p, 720p or SD).\n  1440p uses the 1080p threshold. DCI 4K and 8K use the 4K threshold.",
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
            label: 'Thresholds (Mbps)',
            name: 'thresholds',
            type: 'string',
            defaultValue: '20,10,4,2',
            inputUI: {
                type: 'text',
            },
            tooltip: 'Specify the 4K,1080p,720p,SD thresholds in Mbps using a comma separated list e.g. 20,10,4,2',
        },
        {
            label: 'Separate HDR Thresholds',
            name: 'separateHdrThresholds',
            type: 'boolean',
            defaultValue: 'false',
            inputUI: {
                type: 'switch',
            },
            tooltip: 'Specify whether to use separate thresholds for HDR files (PQ, HLG or Dolby Vision)',
        },
        {
            label: 'HDR Thresholds (Mbps)',
            name: 'hdrThresholds',
            type: 'string',
            defaultValue: '25,12,4,2',
            inputUI: {
                type: 'text',
                displayConditions: {
                    logic: 'AND',
                    sets: [
                        {
                            logic: 'AND',
                            inputs: [
                                {
                                    name: 'separateHdrThresholds',
                                    value: 'true',
                                    condition: '===',
                                },
                            ],
                        },
                    ],
                },
            },
            tooltip: 'Specify the HDR 4K,1080p,720p,SD thresholds in Mbps using a comma separated list e.g. 25,12,4,2',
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
            tooltip: "Specify which bitrate to check.\n      \\noverall - overall file bitrate\n      \\nvideo - video stream bitrate, or overall file bitrate if it is not known",
        },
    ],
    outputs: [
        {
            number: 1,
            tooltip: 'Bitrate is at or above threshold',
        },
        {
            number: 2,
            tooltip: 'Bitrate is below threshold, or file has no video',
        },
    ],
}); };
exports.details = details;
// In the same order as the thresholds
var tiers = [
    { resolutions: ['4KUHD', 'DCI4K', '8KUHD'], minHeight: 2160 },
    { resolutions: ['1080p', '1440p'], minHeight: 1080 },
    { resolutions: ['720p'], minHeight: 720 },
    { resolutions: ['480p', '576p'], minHeight: 0 },
];
var getThreshold = function (thresholdList, resolution, height) {
    if (height === void 0) { height = 0; }
    var thresholds = thresholdList.split(',').map(function (row) { return parseFloat(row); });
    if (thresholds.length !== tiers.length || thresholds.some(function (row) { return Number.isNaN(row); })) {
        throw new Error("Thresholds must be ".concat(tiers.length, " comma separated numbers, got: ").concat(thresholdList));
    }
    var tierIndex = tiers.findIndex(function (tier) { return tier.resolutions.includes(resolution); });
    // Sizes Tdarr classes as 'Other', such as 8192x8192, are matched by height
    return thresholds[tierIndex === -1 ? tiers.findIndex(function (tier) { return height >= tier.minHeight; }) : tierIndex];
};
var getBitrate = function (_a) {
    var _b, _c;
    var inputs = _a.inputs, inputFileObj = _a.inputFileObj;
    var overallBitrate = inputFileObj.bit_rate;
    if (inputs.source === 'overall') {
        return overallBitrate;
    }
    var videoTrack = (_c = (_b = inputFileObj.mediaInfo) === null || _b === void 0 ? void 0 : _b.track) === null || _c === void 0 ? void 0 : _c.find(function (track) { return track['@type'].toLowerCase() === 'video'; });
    // ffmpeg keeps the source's MKV bitrate tags when re-encoding, so a video bitrate above overall is out of date
    return Math.min(Number(videoTrack === null || videoTrack === void 0 ? void 0 : videoTrack.BitRate) || overallBitrate, overallBitrate);
};
var plugin = function (args) {
    var _a;
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    var _b = args.inputFileObj, ffProbeData = _b.ffProbeData, resolution = _b.video_resolution;
    var videoStream = (_a = ffProbeData.streams) === null || _a === void 0 ? void 0 : _a.find(function (stream) { var _a; return stream.codec_type === 'video' && Number((_a = stream.disposition) === null || _a === void 0 ? void 0 : _a.attached_pic) !== 1; });
    var outputNumber = 2;
    if (videoStream) {
        var useHdr = args.inputs.separateHdrThresholds && (0, hdrUtils_1.default)(videoStream);
        var threshold = getThreshold(String(useHdr ? args.inputs.hdrThresholds : args.inputs.thresholds), resolution, videoStream.height);
        var bitrate = getBitrate(args) / 1000000;
        args.jobLog("Bitrate is ".concat(bitrate, " Mbps, ").concat(resolution).concat(useHdr ? ' HDR' : '', " threshold is ").concat(threshold, " Mbps"));
        outputNumber = bitrate >= threshold ? 1 : 2;
    }
    else {
        args.jobLog('File has no video stream');
    }
    return {
        outputFileObj: args.inputFileObj,
        outputNumber: outputNumber,
        variables: args.variables,
    };
};
exports.plugin = plugin;
