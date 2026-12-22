"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.details = void 0;
/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
var details = function () { return ({
    name: 'Check HDR Video',
    description: 'Check if video is HDR',
    style: {
        borderColor: 'orange',
    },
    tags: 'video',
    isStartPlugin: false,
    pType: '',
    requiresVersion: '2.11.01',
    sidebarPosition: -1,
    icon: 'faQuestion',
    inputs: [],
    outputs: [
        {
            number: 1,
            tooltip: 'File is HDR',
        },
        {
            number: 2,
            tooltip: 'File is not HDR',
        },
    ],
}); };
exports.details = details;
// PQ and HLG
var hdrTransfers = ['smpte2084', 'arib-std-b67'];
var dvCodecTags = ['dvhe', 'dvh1', 'dvav', 'dva1', 'dav1'];
var isHdrStream = function (stream) {
    var _a;
    var isHdrTransfer = hdrTransfers.includes(stream.color_transfer);
    // MKV files and MP4 files tagged hvc1/hev1 only signal Dolby Vision in side data. Some ffmpeg
    // versions keep it when re-encoding to SDR, so ignore it if the stream has a non-HDR transfer.
    // bt2020-10 is allowed because some Dolby Vision 8.4 (HLG) files use it.
    var hasDvSideData = (isHdrTransfer || !stream.color_transfer || stream.color_transfer === 'bt2020-10')
        && ((_a = stream.side_data_list) === null || _a === void 0 ? void 0 : _a.some(function (sideData) { return sideData.dv_profile !== undefined; }));
    return stream.codec_type === 'video' && ((isHdrTransfer && stream.color_primaries === 'bt2020')
        || dvCodecTags.some(function (tag) { var _a; return (_a = stream.codec_tag_string) === null || _a === void 0 ? void 0 : _a.includes(tag); })
        || hasDvSideData);
};
// eslint-disable-next-line @typescript-eslint/no-unused-vars
var plugin = function (args) {
    var _a, _b;
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    var isHdr = false;
    if (Array.isArray((_b = (_a = args === null || args === void 0 ? void 0 : args.inputFileObj) === null || _a === void 0 ? void 0 : _a.ffProbeData) === null || _b === void 0 ? void 0 : _b.streams)) {
        isHdr = args.inputFileObj.ffProbeData.streams.some(isHdrStream);
    }
    else {
        throw new Error('File has not stream data');
    }
    return {
        outputFileObj: args.inputFileObj,
        outputNumber: isHdr ? 1 : 2,
        variables: args.variables,
    };
};
exports.plugin = plugin;
