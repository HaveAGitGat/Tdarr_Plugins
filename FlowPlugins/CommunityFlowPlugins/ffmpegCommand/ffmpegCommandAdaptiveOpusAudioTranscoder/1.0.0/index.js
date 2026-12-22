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
var flowUtils_1 = require("../../../../FlowHelpers/1.0.0/interfaces/flowUtils");
/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
var slider = function (max, displayConditions) { return (__assign({ type: 'slider', sliderOptions: { min: 0, max: max } }, (displayConditions ? { displayConditions: displayConditions } : {}))); };
var showWhen = function (name, value) { return ({
    logic: 'AND',
    sets: [{ logic: 'AND', inputs: [{ name: name, value: value, condition: '===' }] }],
}); };
var layoutLabels = { stereo: 'Stereo', surround51: '5.1', surround71: '7.1' };
var groupLabels = {
    base: 'AAC/MP3/Vorbis/Opus/Other',
    ac3: 'AC3',
    eac3: 'E-AC3/AC-4',
    atmos: 'E-AC3/AC-4 Atmos',
};
var defaultCopyThresholds = {
    base: { stereo: 256, surround51: 384, surround71: 512 },
    ac3: { stereo: 320, surround51: 448, surround71: 576 },
    eac3: { stereo: 384, surround51: 512, surround71: 640 },
    atmos: { stereo: 672, surround51: 832, surround71: 1024 },
};
var layouts = ['stereo', 'surround51', 'surround71'];
var groups = ['base', 'ac3', 'eac3', 'atmos'];
var thresholdName = function (group, layout) { return "copyThreshold_".concat(group, "_").concat(layout); };
var details = function () { return ({
    name: 'Adaptive Opus Audio Transcoder',
    description: "\n  Decides per audio stream whether to copy it or transcode it to Opus, based on codec, channel layout and bitrate.\n  - Lossless streams (FLAC, ALAC, TrueHD, MLP, PCM) and DTS are transcoded to the target bitrate for their layout.\n  - Other streams are copied when their bitrate is at or below the copy threshold for their codec and layout,\n  otherwise they are transcoded.\n  - E-AC3/AC-4 Atmos streams can use their own, higher copy thresholds.\n  - Streams with an unknown bitrate are transcoded or copied, as chosen (Opus streams with unknown bitrate are\n  always copied so they are not re-encoded on later runs). Note that FFmpeg-muxed MKV files often lack audio bitrate\n  metadata unless track statistics tags are present.\n  Layouts: 5 to 7 channels (or 3 to 4 channel LFE layouts remapped to 5.1) use the 5.1 settings, 8 or more uses the\n  7.1 settings, everything else the stereo settings.\n  Bitrates are in kbps. Video and subtitle streams are not changed.\n  ",
    style: {
        borderColor: '#6efefc',
    },
    tags: 'audio',
    isStartPlugin: false,
    pType: '',
    requiresVersion: '2.11.01',
    sidebarPosition: -1,
    icon: '',
    inputs: __spreadArray(__spreadArray([
        {
            label: 'Transcode Lossless',
            name: 'transcodeLossless',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: 'Always transcode FLAC, ALAC, TrueHD, MLP and PCM streams to Opus. When off, they are copied.',
        },
        {
            label: 'Transcode DTS',
            name: 'transcodeDts',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: 'Always transcode DTS streams (including DTS-HD MA and DTS:X) to Opus. When off, they are copied.',
        },
        {
            label: 'Lossless/DTS Stereo Bitrate',
            name: 'losslessStereoBitrate',
            type: 'number',
            defaultValue: '160',
            inputUI: slider(512),
            tooltip: 'Opus bitrate in kbps for lossless and DTS streams with the stereo layout.',
        },
        {
            label: 'Lossy Stereo Bitrate',
            name: 'lossyStereoBitrate',
            type: 'number',
            defaultValue: '144',
            inputUI: slider(512),
            tooltip: 'Opus bitrate in kbps for lossy stereo streams above their copy threshold.',
        },
        {
            label: '5.1 Bitrate',
            name: 'surround51Bitrate',
            type: 'number',
            defaultValue: '288',
            inputUI: slider(1024),
            tooltip: 'Opus bitrate in kbps for every transcoded stream with 5 to 7 channels.',
        },
        {
            label: '7.1 Bitrate',
            name: 'surround71Bitrate',
            type: 'number',
            defaultValue: '448',
            inputUI: slider(1536),
            tooltip: 'Opus bitrate in kbps for every transcoded 7.1 stream.',
        },
        {
            label: 'Unknown Bitrate Streams',
            name: 'unknownBitrate',
            type: 'string',
            defaultValue: 'transcode',
            inputUI: { type: 'dropdown', options: ['transcode', 'copy'] },
            tooltip: "What to do with lossy streams whose bitrate is not in the file's metadata (common in FFmpeg-muxed MKVs).\n      Opus streams with an unknown bitrate are always copied so they are never re-encoded in a loop.\n      transcode uses the \"Unknown Bitrate Stereo Bitrate\" for stereo and the 5.1/7.1 bitrates otherwise.",
        },
        {
            label: 'Unknown Bitrate Stereo Bitrate',
            name: 'unknownStereoBitrate',
            type: 'number',
            defaultValue: '192',
            inputUI: slider(512, showWhen('unknownBitrate', 'transcode')),
            tooltip: 'Opus bitrate in kbps for stereo streams with an unknown bitrate.',
        },
        {
            label: 'Separate Atmos Copy Thresholds',
            name: 'atmosThresholds',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: 'Use the Atmos copy thresholds for E-AC3/AC-4 streams that mention Atmos,'
                + ' instead of the E-AC3/AC-4 ones.',
        }
    ], groups.flatMap(function (group) { return layouts.map(function (layout) { return ({
        label: "".concat(layoutLabels[layout], " Copy Threshold (").concat(groupLabels[group], ")"),
        name: thresholdName(group, layout),
        type: 'number',
        defaultValue: String(defaultCopyThresholds[group][layout]),
        inputUI: slider(1536, group === 'atmos' ? showWhen('atmosThresholds', 'true') : undefined),
        tooltip: "".concat(groupLabels[group], " ").concat(layoutLabels[layout], " streams at or below this bitrate in kbps are copied."),
    }); }); }), true), [
        {
            label: 'Set Title To Bitrate',
            name: 'setTitle',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: 'Set the title of transcoded streams to their new bitrate, for example "288kbps".',
        },
        {
            label: 'Write BPS Tag',
            name: 'writeBps',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: "Write a BPS tag with the new bitrate on transcoded streams, so players like Jellyfin show it and\n      subsequent runs know the bitrate. Old stream tags (BPS, DURATION etc.) are always cleared on transcoded streams,\n      keeping the language.",
        },
    ], false),
    outputs: [
        {
            number: 1,
            tooltip: 'Continue to next plugin',
        },
    ],
}); };
exports.details = details;
var losslessCodecs = ['flac', 'alac', 'truehd', 'mlp'];
// libopus (mapping family 1) only accepts the Vorbis channel layouts. Other layouts are remapped to the
// smallest Vorbis layout that keeps every channel, with an LFE channel when the source has one.
var vorbisLayout = function (channels, sourceLayout) {
    var rawLayout = sourceLayout.trim().toLowerCase();
    var layout = /^\d+\s*channels?$/.test(rawLayout) ? '' : rawLayout;
    if (['3.0', 'quad', '5.0', '5.1', '6.1', '7.1'].includes(layout))
        return layout;
    // without a known layout, 6 and 8 channels are almost always 5.1 and 7.1
    var hasLfe = layout ? /\.1/.test(layout) || layout.includes('lfe') : channels === 6 || channels >= 8;
    if (hasLfe) {
        if (channels >= 8)
            return '7.1';
        return channels === 7 ? '6.1' : '5.1';
    }
    if (channels <= 3)
        return '3.0';
    if (channels === 4)
        return 'quad';
    if (channels === 5)
        return '5.0';
    return channels === 6 ? '6.1' : '7.1';
};
var dtsCodecs = ['dts', 'dca', 'dts_hd_ma', 'dts-hd_ma'];
var getStreamBitrate = function (stream) {
    var tags = (stream.tags || {});
    var bpsTags = Object.keys(tags)
        .filter(function (key) { return /^bps(-|$)/i.test(key); })
        .map(function (key) { return tags[key]; });
    var candidates = __spreadArray([stream.bit_rate, tags.BPS, tags['BPS-eng']], bpsTags, true);
    for (var i = 0; i < candidates.length; i++) {
        var value = parseInt(String(candidates[i] || 0), 10);
        if (value > 0) {
            return value;
        }
    }
    return 0;
};
// eslint-disable-next-line @typescript-eslint/no-unused-vars
var plugin = function (args) {
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    (0, flowUtils_1.checkFfmpegCommandInit)(args);
    var inputs = args.inputs;
    var num = function (name) { return Number(inputs[name]); };
    args.variables.ffmpegCommand.streams.forEach(function (stream) {
        var _a;
        if (stream.codec_type !== 'audio' || stream.removed) {
            return;
        }
        var codec = String(stream.codec_name || '').toLowerCase();
        var channels = parseInt(String(stream.channels || 2), 10);
        var remappedLayout = channels > 2 ? vorbisLayout(channels, String(stream.channel_layout || '')) : '';
        var layout = 'stereo';
        if (channels >= 8) {
            layout = 'surround71';
        }
        else if (channels >= 5 || remappedLayout === '5.1' || remappedLayout === '6.1') {
            layout = 'surround51';
        }
        var bitrate = getStreamBitrate(stream);
        var isLossless = losslessCodecs.includes(codec) || codec.startsWith('pcm_');
        var isDts = dtsCodecs.includes(codec);
        var target = 0;
        var reason = '';
        if ((isLossless && inputs.transcodeLossless === true) || (isDts && inputs.transcodeDts === true)) {
            target = layout === 'stereo' ? num('losslessStereoBitrate') : num("".concat(layout, "Bitrate"));
            reason = 'lossless/DTS';
        }
        else if (isLossless || isDts) {
            reason = 'lossless/DTS transcoding is off';
        }
        else if (bitrate === 0) {
            if (codec === 'opus') {
                reason = 'opus with unknown bitrate';
            }
            else {
                reason = 'unknown bitrate';
                if (inputs.unknownBitrate === 'transcode') {
                    target = layout === 'stereo' ? num('unknownStereoBitrate') : num("".concat(layout, "Bitrate"));
                }
            }
        }
        else {
            var group = 'base';
            if (codec === 'ac3') {
                group = 'ac3';
            }
            else if (codec === 'eac3' || codec === 'ac4') {
                var isAtmos = /atmos/i.test(JSON.stringify(stream));
                group = isAtmos && inputs.atmosThresholds === true ? 'atmos' : 'eac3';
            }
            var threshold = num(thresholdName(group, layout));
            if (codec === 'opus') {
                // Never transcode this plugin's own output again when a target bitrate is above the copy threshold.
                // The 10% covers VBR streams that end up slightly above their target.
                var targets = [num('surround51Bitrate')];
                if (layout === 'stereo') {
                    targets = [num('losslessStereoBitrate'), num('lossyStereoBitrate'), num('unknownStereoBitrate')];
                }
                else if (layout === 'surround71') {
                    // 7 channels use the 5.1 bitrate, but can end up as 7.1
                    targets = [num('surround71Bitrate'), num('surround51Bitrate')];
                }
                threshold = Math.max(threshold, Math.round(Math.max.apply(Math, targets) * 1.1));
            }
            reason = "".concat(Math.round(bitrate / 1000), "kbps vs ").concat(threshold, "kbps ").concat(groupLabels[group], " ")
                + "".concat(layoutLabels[layout], " threshold");
            if (bitrate / 1000 > threshold) {
                target = layout === 'stereo' ? num('lossyStereoBitrate') : num("".concat(layout, "Bitrate"));
            }
        }
        if (target <= 0) {
            args.jobLog("Audio stream ".concat(stream.index, " (").concat(codec, ", ").concat(channels, "ch): copy (").concat(reason, ")\n"));
            return;
        }
        args.jobLog("Audio stream ".concat(stream.index, " (").concat(codec, ", ").concat(channels, "ch): Opus ").concat(target, "k (").concat(reason, ")\n"));
        stream.outputArgs.push('-c:{outputIndex}', 'libopus', '-b:{outputIndex}', "".concat(target, "k"), '-vbr:{outputIndex}', 'on', '-compression_level:{outputIndex}', '10');
        if (channels > 2) {
            stream.outputArgs.push('-filter:{outputIndex}', "aformat=channel_layouts=".concat(remappedLayout));
        }
        stream.outputArgs.push('-mapping_family:{outputIndex}', '1');
        // Clear this stream's old tags (BPS, DURATION, title...) one by one. -map_metadata:s would also stop ffmpeg
        // from copying the tags of every other stream, so subtitles and video would lose their language and title.
        Object.keys(stream.tags || {})
            .filter(function (key) { return key.toLowerCase() !== 'language'; })
            .forEach(function (key) { return stream.outputArgs.push('-metadata:s:{outputIndex}', "".concat(key, "=")); });
        stream.outputArgs.push('-metadata:s:{outputIndex}', "language=".concat(((_a = stream.tags) === null || _a === void 0 ? void 0 : _a.language) || 'und'));
        if (inputs.setTitle === true) {
            stream.outputArgs.push('-metadata:s:{outputIndex}', "title=".concat(target, "kbps"));
        }
        if (inputs.writeBps === true) {
            stream.outputArgs.push('-metadata:s:{outputIndex}', "BPS=".concat(target * 1000));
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
