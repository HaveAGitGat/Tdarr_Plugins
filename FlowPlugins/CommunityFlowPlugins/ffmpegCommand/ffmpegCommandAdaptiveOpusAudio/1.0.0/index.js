"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.details = void 0;
var flowUtils_1 = require("../../../../FlowHelpers/1.0.0/interfaces/flowUtils");
/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
var details = function () { return ({
    name: 'Adaptive Opus Audio',
    description: "\n  Transcodes audio streams to Opus only when it is worth it, per stream.\n  \\n\\n\n  - Opus streams are always copied.\n  - Lossless streams and codecs in \"Always Transcode Codecs\" are transcoded to the target bitrate for their layout.\n  - Other lossy streams are copied when their bitrate is at or below the copy threshold for their layout,\n  otherwise they are transcoded. Lossy streams with an unknown bitrate are copied.\n  - Atmos and DTS:X streams can be left untouched, since Opus cannot keep the object metadata.\n  \\n\\n\n  Layouts: up to 2 channels is stereo, 3 to 7 channels uses the 5.1 settings, 8 or more uses the 7.1 settings.\n  Video and subtitle streams are not changed.\n  ",
    style: {
        borderColor: '#6efefc',
    },
    tags: 'audio',
    isStartPlugin: false,
    pType: '',
    requiresVersion: '2.11.01',
    sidebarPosition: -1,
    icon: '',
    inputs: [
        {
            label: 'Stereo Target Bitrate (kbps)',
            name: 'stereoBitrate',
            type: 'number',
            defaultValue: '160',
            inputUI: {
                type: 'text',
            },
            tooltip: 'Opus bitrate in kbps for streams with up to 2 channels.',
        },
        {
            label: '5.1 Target Bitrate (kbps)',
            name: 'surround51Bitrate',
            type: 'number',
            defaultValue: '288',
            inputUI: {
                type: 'text',
            },
            tooltip: 'Opus bitrate in kbps for streams with 3 to 7 channels.',
        },
        {
            label: '7.1 Target Bitrate (kbps)',
            name: 'surround71Bitrate',
            type: 'number',
            defaultValue: '448',
            inputUI: {
                type: 'text',
            },
            tooltip: 'Opus bitrate in kbps for streams with 8 or more channels.',
        },
        {
            label: 'Stereo Copy Threshold (kbps)',
            name: 'stereoCopyThreshold',
            type: 'number',
            defaultValue: '320',
            inputUI: {
                type: 'text',
            },
            tooltip: 'Lossy stereo streams at or below this bitrate in kbps are copied.',
        },
        {
            label: '5.1 Copy Threshold (kbps)',
            name: 'surround51CopyThreshold',
            type: 'number',
            defaultValue: '448',
            inputUI: {
                type: 'text',
            },
            tooltip: 'Lossy 5.1 streams at or below this bitrate in kbps are copied. 448 keeps standard AC3 5.1.',
        },
        {
            label: '7.1 Copy Threshold (kbps)',
            name: 'surround71CopyThreshold',
            type: 'number',
            defaultValue: '640',
            inputUI: {
                type: 'text',
            },
            tooltip: 'Lossy 7.1 streams at or below this bitrate in kbps are copied.',
        },
        {
            label: 'Always Transcode Codecs',
            name: 'alwaysTranscodeCodecs',
            type: 'string',
            defaultValue: 'dts',
            inputUI: {
                type: 'text',
            },
            tooltip: "Comma separated codec names that are always transcoded, whatever their bitrate.\n      Lossless codecs (flac, alac, truehd, mlp, pcm_*) are always transcoded and do not need to be listed.\n      \\nExample:\\n\n      dts,ac3",
        },
        {
            label: 'Keep Atmos And DTS:X',
            name: 'keepObjectAudio',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: {
                type: 'switch',
            },
            tooltip: 'Copy streams whose profile or title mentions Atmos or DTS:X instead of transcoding them.',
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
var losslessCodecs = ['flac', 'alac', 'truehd', 'mlp'];
var getStreamBitrate = function (stream) {
    var tags = (stream.tags || {});
    var candidates = [stream.bit_rate, tags.BPS, tags['BPS-eng']];
    for (var i = 0; i < candidates.length; i++) {
        var value = Number(candidates[i]);
        if (Number.isFinite(value) && value > 0) {
            return value;
        }
    }
    return 0;
};
var isObjectAudio = function (stream) {
    var tags = (stream.tags || {});
    var text = "".concat(stream.profile || '', " ").concat(tags.title || '').toLowerCase();
    return text.includes('atmos') || /dts:?\s?x/.test(text);
};
// eslint-disable-next-line @typescript-eslint/no-unused-vars
var plugin = function (args) {
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    (0, flowUtils_1.checkFfmpegCommandInit)(args);
    var targets = {
        stereo: Number(args.inputs.stereoBitrate),
        surround51: Number(args.inputs.surround51Bitrate),
        surround71: Number(args.inputs.surround71Bitrate),
    };
    var copyThresholds = {
        stereo: Number(args.inputs.stereoCopyThreshold),
        surround51: Number(args.inputs.surround51CopyThreshold),
        surround71: Number(args.inputs.surround71CopyThreshold),
    };
    var alwaysTranscode = String(args.inputs.alwaysTranscodeCodecs)
        .split(',')
        .map(function (codec) { return codec.trim().toLowerCase(); })
        .filter(function (codec) { return codec.length > 0; });
    var keepObjectAudio = args.inputs.keepObjectAudio === true;
    args.variables.ffmpegCommand.streams.forEach(function (stream) {
        if (stream.codec_type !== 'audio' || stream.removed) {
            return;
        }
        var codec = String(stream.codec_name || '').toLowerCase();
        var channels = Number(stream.channels) || 2;
        var layout = 'stereo';
        if (channels >= 8) {
            layout = 'surround71';
        }
        else if (channels > 2) {
            layout = 'surround51';
        }
        if (codec === 'opus') {
            args.jobLog("Stream ".concat(stream.index, ": already Opus, copying\n"));
            return;
        }
        if (keepObjectAudio && isObjectAudio(stream)) {
            args.jobLog("Stream ".concat(stream.index, ": Atmos/DTS:X ").concat(codec, ", copying\n"));
            return;
        }
        var isLossless = losslessCodecs.includes(codec) || codec.startsWith('pcm_');
        var bitrateKbps = getStreamBitrate(stream) / 1000;
        var transcode = false;
        if (isLossless || alwaysTranscode.includes(codec)) {
            transcode = true;
        }
        else if (bitrateKbps > copyThresholds[layout]) {
            transcode = true;
        }
        if (!transcode) {
            var shown = bitrateKbps > 0 ? "".concat(Math.round(bitrateKbps), "kbps") : 'unknown bitrate';
            args.jobLog("Stream ".concat(stream.index, ": ").concat(codec, " ").concat(channels, "ch at ").concat(shown, ", copying\n"));
            return;
        }
        args.jobLog("Stream ".concat(stream.index, ": ").concat(codec, " ").concat(channels, "ch, transcoding to Opus ").concat(targets[layout], "k\n"));
        stream.outputArgs.push('-c:{outputIndex}', 'libopus', '-b:{outputIndex}', "".concat(targets[layout], "k"), '-vbr:{outputIndex}', 'on', '-compression_level:{outputIndex}', '10');
        if (channels > 2) {
            // libopus only accepts the Vorbis channel layouts, so 5.1(side) etc. must be remapped first
            stream.outputArgs.push('-filter:{outputIndex}', 'aformat=channel_layouts=7.1|6.1|5.1|5.0|quad|3.0', '-mapping_family:{outputIndex}', '1');
        }
        // eslint-disable-next-line no-param-reassign
        args.variables.ffmpegCommand.shouldProcess = true;
    });
    return {
        outputFileObj: args.inputFileObj,
        outputNumber: 1,
        variables: args.variables,
    };
};
exports.plugin = plugin;
