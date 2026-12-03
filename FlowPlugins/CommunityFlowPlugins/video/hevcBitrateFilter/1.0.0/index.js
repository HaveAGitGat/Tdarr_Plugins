"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.details = void 0;
/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
var tiers = 'Comma separated Mbps for 4K, 1080p, 720p and SD.';
var details = function () { return ({
    name: 'HEVC Bitrate Filter',
    description: "\n  Decides if the video stream is worth re-encoding, from its codec, resolution, HDR and bitrate.\n  Output 1: re-encode the video. Output 2: keep the video as it is.\n  Files under the bitrate floor are always kept. Above it, HEVC and other codecs each have their own\n  thresholds per resolution and HDR. Dolby Vision, HDR10+, 10-bit and AV1 sources can be kept as they are,\n  since most hardware encoders can't keep that data or encode that format.\n  Can tag re-encoded files with the encoder and quality used, so they are never re-encoded again\n  at the same setting.\n  ",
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
            label: 'Bitrate Floor SDR (Mbps)',
            name: 'floorSdr',
            type: 'string',
            defaultValue: '8,3,1.5,0.8',
            inputUI: { type: 'text' },
            tooltip: "Files under this overall bitrate are always kept. ".concat(tiers),
        },
        {
            label: 'Bitrate Floor HDR (Mbps)',
            name: 'floorHdr',
            type: 'string',
            defaultValue: '12,5,2,0.8',
            inputUI: { type: 'text' },
            tooltip: "Same as the SDR floor, for HDR files. ".concat(tiers),
        },
        {
            label: 'HEVC Threshold SDR (Mbps)',
            name: 'hevcSdr',
            type: 'string',
            defaultValue: '20,10,4,2',
            inputUI: { type: 'text' },
            tooltip: "HEVC files at or above this overall bitrate are re-encoded. ".concat(tiers),
        },
        {
            label: 'HEVC Threshold HDR (Mbps)',
            name: 'hevcHdr',
            type: 'string',
            defaultValue: '25,12,4,2',
            inputUI: { type: 'text' },
            tooltip: "Same as the HEVC SDR threshold, for HDR files. ".concat(tiers),
        },
        {
            label: 'Other Codecs Threshold SDR (Mbps)',
            name: 'otherSdr',
            type: 'string',
            defaultValue: '15,6,3,1.5',
            inputUI: { type: 'text' },
            tooltip: "Non-HEVC files (H.264, MPEG-2...) at or above this overall bitrate are re-encoded. ".concat(tiers),
        },
        {
            label: 'Other Codecs Threshold HDR (Mbps)',
            name: 'otherHdr',
            type: 'string',
            defaultValue: '20,8,3,1.5',
            inputUI: { type: 'text' },
            tooltip: "Same as the other codecs SDR threshold, for HDR files. ".concat(tiers),
        },
        {
            label: 'Keep Dolby Vision',
            name: 'keepDolbyVision',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: 'Keep the video of Dolby Vision files, since re-encoding drops the Dolby Vision metadata.',
        },
        {
            label: 'Keep HDR10+',
            name: 'keepHdr10Plus',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: "Keep the video of HDR10+ files, since re-encoding drops the dynamic metadata.\n      PQ/HLG files are checked by reading the first frames. If that check fails, the video is kept too.",
        },
        {
            label: 'Keep 10-bit',
            name: 'keep10Bit',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: 'Keep the video of 10-bit files, for hardware encoders that can only encode 8-bit HEVC.',
        },
        {
            label: 'Keep AV1',
            name: 'keepAv1',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: 'Keep the video of AV1 files.',
        },
        {
            label: 'Keep Files Tagged TDARR_SIZE_FAIL',
            name: 'keepSizeFail',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: 'Keep the video of files with a TDARR_SIZE_FAIL file tag, set after an earlier re-encode came out'
                + ' too big or too small.',
        },
        {
            label: 'Tag Re-encoded Files',
            name: 'tagEncodes',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: "When the video is re-encoded, add TDARR_LAST_CQP and TDARR_LAST_ENCODER file tags.\n      Files that already have these tags with the same encoder codec and quality are kept,\n      so a file is never re-encoded twice at the same setting. Needs Begin Command before this plugin.",
        },
        {
            label: 'Quality Value',
            name: 'quality',
            type: 'number',
            defaultValue: '20',
            inputUI: {
                type: 'text',
                displayConditions: {
                    logic: 'AND',
                    sets: [{ logic: 'AND', inputs: [{ name: 'tagEncodes', value: 'true', condition: '===' }] }],
                },
            },
            tooltip: 'The quality (CQP/CRF) your encoder plugin uses, written to TDARR_LAST_CQP.',
        },
        {
            label: 'Encoder Name',
            name: 'encoder',
            type: 'string',
            defaultValue: 'hevc_vaapi:/dev/dri/renderD128',
            inputUI: {
                type: 'text',
                displayConditions: {
                    logic: 'AND',
                    sets: [{ logic: 'AND', inputs: [{ name: 'tagEncodes', value: 'true', condition: '===' }] }],
                },
            },
            tooltip: 'The encoder your encoder plugin uses, written to TDARR_LAST_ENCODER, e.g. hevc_vaapi, hevc_nvenc,'
                + ' libx265.',
        },
    ],
    outputs: [
        {
            number: 1,
            tooltip: 'Re-encode the video',
        },
        {
            number: 2,
            tooltip: 'Keep the video as it is',
        },
    ],
}); };
exports.details = details;
var parseTiers = function (value) {
    var parts = String(value).split(',').map(function (v) { return parseFloat(v.trim()); });
    return [0, 1, 2, 3].map(function (i) { return (Number.isFinite(parts[i]) ? parts[i] : 0); });
};
var tierIndex = function (resolution, height) {
    if (resolution === '4KUHD' || resolution === 'DCI4K' || height >= 2160)
        return 0;
    if (resolution === '1080p' || height >= 1080)
        return 1;
    if (resolution === '720p' || height >= 720)
        return 2;
    return 3;
};
var encoderCodec = function (encoder) {
    var name = encoder.split(':')[0].toLowerCase();
    if (/hevc|265/.test(name))
        return 'hevc';
    if (/264/.test(name))
        return 'h264';
    if (/av1/.test(name))
        return 'av1';
    return '';
};
var probeHdr10Plus = function (args, filePath) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    var spawnSync = require('child_process').spawnSync;
    var ffprobe = (args.ffmpegPath || 'ffmpeg').replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
    var res = spawnSync(ffprobe, ['-v', 'error', '-select_streams', 'v:0', '-read_intervals', '%+#48', '-show_frames',
        '-show_entries', 'frame=side_data_list', '-of', 'json', filePath], { maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' });
    if (res.status !== 0 || typeof res.stdout !== 'string')
        return null;
    return /SMPTE ?2094-40/i.test(res.stdout);
};
var plugin = function (args) {
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    var inputs = args.inputs;
    var file = args.inputFileObj;
    var streams = (file.ffProbeData && file.ffProbeData.streams) || [];
    var video = streams.find(function (s) { return s.codec_type === 'video'
        && !['mjpeg', 'png'].includes(String(s.codec_name || '').toLowerCase()); });
    var keep = function (reason) {
        args.jobLog("Keeping video: ".concat(reason, "\n"));
        return { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables };
    };
    if (!video)
        return keep('no video stream');
    var codec = String(video.codec_name || '').toLowerCase();
    var pixFmt = String(video.pix_fmt || '').toLowerCase();
    var is10Bit = pixFmt.includes('10le') || pixFmt.includes('10be');
    var sideData = Array.isArray(video.side_data_list) ? video.side_data_list : [];
    var dv = sideData.find(function (sd) { return sd.dv_profile !== undefined; });
    var transfer = String(video.color_transfer || '').toLowerCase();
    var isPqOrHlg = transfer === 'smpte2084' || transfer === 'arib-std-b67';
    var isHdr = isPqOrHlg || String(video.color_primaries || '').toLowerCase() === 'bt2020'
        || sideData.some(function (sd) { return String(sd.side_data_type || '').toLowerCase().includes('dovi'); });
    var formatTags = (file.ffProbeData && file.ffProbeData.format && file.ffProbeData.format.tags) || {};
    var tag = function (name) {
        var key = Object.keys(formatTags).find(function (k) { return k.toUpperCase() === name; });
        return key ? String(formatTags[key]) : undefined;
    };
    var bitrateMbps = Number(file.bit_rate || 0) / 1000 / 1000;
    var tier = tierIndex(String(file.video_resolution || ''), Number(video.height) || 0);
    var tierNames = ['4K', '1080p', '720p', 'SD'];
    args.jobLog("".concat(codec, " ").concat(tierNames[tier], ", HDR: ").concat(isHdr, ", 10-bit: ").concat(is10Bit, ", ")
        + "bitrate ".concat(bitrateMbps.toFixed(2), " Mbps\n"));
    if (inputs.keepSizeFail === true && tag('TDARR_SIZE_FAIL') !== undefined) {
        return keep('TDARR_SIZE_FAIL tag from an earlier re-encode');
    }
    if (inputs.keepDolbyVision === true && dv)
        return keep("Dolby Vision profile ".concat(dv.dv_profile));
    if (inputs.keepHdr10Plus === true && isPqOrHlg) {
        var hdr10Plus = probeHdr10Plus(args, file._id);
        if (hdr10Plus === null)
            return keep('PQ/HLG source and the HDR10+ check failed');
        if (hdr10Plus)
            return keep('HDR10+ dynamic metadata');
    }
    if (inputs.keep10Bit === true && is10Bit)
        return keep('10-bit source');
    if (inputs.keepAv1 === true && codec === 'av1')
        return keep('AV1 source');
    var floor = parseTiers(isHdr ? inputs.floorHdr : inputs.floorSdr)[tier];
    if (bitrateMbps < floor)
        return keep("under the ".concat(floor, " Mbps floor"));
    if (inputs.tagEncodes === true) {
        var lastCqp = tag('TDARR_LAST_CQP');
        var lastEncoder = tag('TDARR_LAST_ENCODER');
        if (lastCqp !== undefined && lastEncoder !== undefined && encoderCodec(lastEncoder) === codec
            && parseInt(lastCqp, 10) === parseInt(String(inputs.quality), 10)) {
            return keep("already encoded with ".concat(lastEncoder.split(':')[0], " at quality ").concat(lastCqp));
        }
    }
    var thresholds = codec === 'hevc'
        ? parseTiers(isHdr ? inputs.hevcHdr : inputs.hevcSdr)
        : parseTiers(isHdr ? inputs.otherHdr : inputs.otherSdr);
    var group = codec === 'hevc' ? 'HEVC' : 'other codecs';
    if (bitrateMbps < thresholds[tier])
        return keep("under the ".concat(thresholds[tier], " Mbps ").concat(group, " threshold"));
    args.jobLog("Re-encoding video: ".concat(bitrateMbps.toFixed(2), " Mbps is at or above the ").concat(thresholds[tier], " Mbps ")
        + "".concat(group, " threshold\n"));
    if (inputs.tagEncodes === true && args.variables.ffmpegCommand && args.variables.ffmpegCommand.init) {
        args.variables.ffmpegCommand.overallOuputArguments.push('-metadata', "TDARR_LAST_CQP=".concat(inputs.quality), '-metadata', "TDARR_LAST_ENCODER=".concat(inputs.encoder), '-metadata', "TDARR_LAST_SRC_10BIT=".concat(is10Bit ? '1' : '0'), '-metadata', "TDARR_LAST_SRC_BITRATE_MBPS=".concat(bitrateMbps.toFixed(2)));
    }
    return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
};
exports.plugin = plugin;
