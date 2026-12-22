"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.details = void 0;
var details = function () { return ({
    name: 'Check Dolby Vision',
    description: "Check which Dolby Vision profile, if any, the file has.\n  Profile 5 has no HDR10 fallback, so it is usually left alone or tone mapped.\n  Profile 7 is dual layer (base layer + enhancement layer), as found on UHD Blu-ray remuxes.\n  Profile 8 is single layer with an HDR10, SDR or HLG compatible base layer.\n  All video streams are checked, as some profile 7 remuxes keep the enhancement layer in a separate stream.",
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
            tooltip: 'File has Dolby Vision profile 5',
        },
        {
            number: 2,
            tooltip: 'File has Dolby Vision profile 7',
        },
        {
            number: 3,
            tooltip: 'File has Dolby Vision profile 8',
        },
        {
            number: 4,
            tooltip: 'File has another Dolby Vision profile (e.g. 4, 9, 10), or Dolby Vision whose profile '
                + 'could not be read',
        },
        {
            number: 5,
            tooltip: 'File does not have Dolby Vision',
        },
    ],
}); };
exports.details = details;
var profileOutputs = { 5: 1, 7: 2, 8: 3 };
var dvCodecTags = ['dvhe', 'dvh1', 'dvav', 'dva1', 'dav1'];
// PQ, HLG and bt2020-10, which some profile 8.4 (HLG) files use
var hdrTransfers = ['smpte2084', 'arib-std-b67', 'bt2020-10'];
// Some ffmpeg versions keep the record when re-encoding to SDR, so ignore it if the stream has a
// non-HDR transfer, unless the base layer is meant to be SDR (compatibility id 2, e.g. profile 8.2).
var getDoviRecord = function (stream) {
    var _a;
    return (_a = stream.side_data_list) === null || _a === void 0 ? void 0 : _a.find(function (sideData) { return sideData.dv_profile !== undefined && (!stream.color_transfer
        || hdrTransfers.includes(stream.color_transfer)
        || sideData.dv_bl_signal_compatibility_id === 2); });
};
var plugin = function (args) {
    var _a, _b;
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    var streams = (_a = args.inputFileObj.ffProbeData) === null || _a === void 0 ? void 0 : _a.streams;
    if (!Array.isArray(streams)) {
        throw new Error('File has no stream data');
    }
    var videoStreams = streams.filter(function (stream) { return stream.codec_type === 'video'; });
    var recordStream = videoStreams.find(getDoviRecord);
    var record = recordStream && getDoviRecord(recordStream);
    var outputNumber = 5;
    if (record) {
        outputNumber = (_b = profileOutputs[record.dv_profile]) !== null && _b !== void 0 ? _b : 4;
        args.jobLog("File has Dolby Vision profile ".concat(record.dv_profile, " (level ").concat(record.dv_level)
            + ", compatibility id ".concat(record.dv_bl_signal_compatibility_id)
            + ", enhancement layer ".concat(record.el_present_flag ? 'present' : 'absent', ") on stream ").concat(recordStream === null || recordStream === void 0 ? void 0 : recordStream.index));
    }
    else if (videoStreams.some(function (stream) { return dvCodecTags.includes(stream.codec_tag_string); })) {
        outputNumber = 4;
        args.jobLog('File has a Dolby Vision codec tag but no usable DOVI configuration record, profile unknown');
    }
    else {
        args.jobLog('File does not have Dolby Vision');
    }
    return {
        outputFileObj: args.inputFileObj,
        outputNumber: outputNumber,
        variables: args.variables,
    };
};
exports.plugin = plugin;
