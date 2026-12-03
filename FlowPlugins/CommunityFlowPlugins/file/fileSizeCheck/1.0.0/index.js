"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.plugin = exports.detectCorruption = exports.details = void 0;
/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
var details = function () { return ({
    name: 'File Size Check',
    description: "\n  Checks the original file for signs of corruption, then checks the new file size against the original.\n  Output 1: everything is fine. Output 2: the source looks corrupted or the new file is too big or too small.\n  Corruption checks: ExifTool scan errors, no video or no audio stream, a stream much shorter or longer than the\n  file, and a video bitrate too low for the resolution.\n  On failure the original can be tagged with TDARR_SIZE_FAIL and TDARR_SIZE_FAIL_REASON (MKV only),\n  so HEVC Bitrate Filter keeps its video the next time instead of re-encoding it again.\n  Use it after Execute and before Replace Original File.\n  ",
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
            label: 'Lower Bound (%)',
            name: 'lowerBound',
            type: 'number',
            defaultValue: '40',
            inputUI: { type: 'slider', sliderOptions: { min: 0, max: 100 } },
            tooltip: 'Fail if the new file is smaller than this percentage of the original.',
        },
        {
            label: 'Upper Bound (%)',
            name: 'upperBound',
            type: 'number',
            defaultValue: '110',
            inputUI: { type: 'slider', sliderOptions: { min: 100, max: 200 } },
            tooltip: 'Fail if the new file is bigger than this percentage of the original.',
        },
        {
            label: 'Check Source For Corruption',
            name: 'checkCorruption',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: "Fail if the original has ExifTool scan errors, no video or audio stream, a stream duration more than\n      50% off the file duration, or a video bitrate under 80/150/400/1500 kbps for SD/720p/1080p/4K.",
        },
        {
            label: 'Tag Original On Failure',
            name: 'tagOriginal',
            type: 'boolean',
            defaultValue: 'true',
            inputUI: { type: 'switch' },
            tooltip: 'Write TDARR_SIZE_FAIL and TDARR_SIZE_FAIL_REASON file tags to the original (MKV only)'
                + ' when the check fails.',
        },
    ],
    outputs: [
        {
            number: 1,
            tooltip: 'Source looks fine and the new file size is within the bounds',
        },
        {
            number: 2,
            tooltip: 'Source looks corrupted or the new file size is out of bounds',
        },
    ],
}); };
exports.details = details;
var detectCorruption = function (orig) {
    var reasons = [];
    var streams = (orig.ffProbeData && orig.ffProbeData.streams) || [];
    if (orig.meta && orig.meta.Error)
        reasons.push("ExifTool scan error: ".concat(orig.meta.Error));
    var videoStreams = streams.filter(function (s) { return s.codec_type === 'video'; });
    if (videoStreams.length === 0 || orig.fileMedium !== 'video' || !orig.video_codec_name) {
        reasons.push("No video stream detected in source (fileMedium=".concat(orig.fileMedium || 'unknown', ", ")
            + "video_codec_name=".concat(orig.video_codec_name || 'none', ", ffProbe video streams=").concat(videoStreams.length, ")"));
    }
    var containerDuration = parseFloat(orig.ffProbeData && orig.ffProbeData.format && orig.ffProbeData.format.duration);
    if (containerDuration > 0) {
        streams.forEach(function (s) {
            var streamDuration = parseFloat(s.duration);
            if ((s.codec_type === 'video' || s.codec_type === 'audio') && streamDuration > 0) {
                var diff = Math.abs(streamDuration - containerDuration) / containerDuration;
                if (diff > 0.5) {
                    reasons.push("Stream duration mismatch: ".concat(s.codec_type, " stream index ").concat(s.index, " duration=")
                        + "".concat(streamDuration.toFixed(1), "s vs container duration=").concat(containerDuration.toFixed(1), "s ")
                        + "(".concat((diff * 100).toFixed(0), "% diff)"));
                }
            }
        });
    }
    var video = videoStreams[0];
    if (video) {
        var height = video.height || 0;
        var kbps = 0;
        if (video.bit_rate)
            kbps = parseInt(video.bit_rate, 10) / 1000;
        else if (orig.ffProbeData && orig.ffProbeData.format && orig.ffProbeData.format.bit_rate) {
            kbps = parseInt(orig.ffProbeData.format.bit_rate, 10) / 1000;
        }
        var floor = 80;
        if (height >= 2000)
            floor = 1500;
        else if (height >= 1000)
            floor = 400;
        else if (height >= 500)
            floor = 150;
        if (kbps > 0 && kbps < floor) {
            reasons.push("Video bitrate implausibly low: ".concat(kbps.toFixed(0), "kbps for height=").concat(height, "px ")
                + "(floor=".concat(floor, "kbps)"));
        }
    }
    if (!streams.some(function (s) { return s.codec_type === 'audio'; }))
        reasons.push('No audio stream detected in source');
    return reasons;
};
exports.detectCorruption = detectCorruption;
var xmlEsc = function (v) { return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
var tagOriginal = function (args, filePath, reason) {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    var spawnSync = require('child_process').spawnSync;
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    var fs = require('fs');
    var tagFile = "".concat(filePath, ".tdarr_tags.xml");
    if (fs.existsSync(tagFile))
        fs.unlinkSync(tagFile);
    var kept = '';
    var mkvextract = (args.mkvpropeditPath || 'mkvpropedit').replace(/mkvpropedit(\.exe)?$/i, 'mkvextract$1');
    var ex = spawnSync(mkvextract, [filePath, 'tags', tagFile]);
    if (ex.status === 0 && fs.existsSync(tagFile)) {
        var strip_1 = /<Simple>\s*<Name>(TDARR_SIZE_FAIL|TDARR_SIZE_FAIL_REASON)<\/Name>[\s\S]*?<\/Simple>\s*/g;
        var blocks = fs.readFileSync(tagFile, 'utf8').match(/<Tag>[\s\S]*?<\/Tag>/g) || [];
        kept = blocks.filter(function (t) { return !/UID>/.test(t); }).map(function (t) { return t.replace(strip_1, ''); })
            .filter(function (t) { return /<Simple>/.test(t); }).join('\n');
    }
    var xml = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE Tags SYSTEM "matroskatags.dtd">\n<Tags>\n'
        + "".concat(kept, "\n  <Tag>\n    <Simple>\n      <Name>TDARR_SIZE_FAIL</Name>\n      <String>1</String>\n    </Simple>\n")
        + '    <Simple>\n      <Name>TDARR_SIZE_FAIL_REASON</Name>\n'
        + "      <String>".concat(xmlEsc(reason), "</String>\n    </Simple>\n")
        + '  </Tag>\n</Tags>\n';
    fs.writeFileSync(tagFile, xml);
    var res = spawnSync(args.mkvpropeditPath, [filePath, '--tags', "global:".concat(tagFile)], { encoding: 'utf8' });
    fs.unlinkSync(tagFile);
    args.jobLog(res.status === 0 || res.status === 1
        ? 'Tagged the original with TDARR_SIZE_FAIL\n'
        : "Tagging the original failed: ".concat(res.stderr, "\n"));
};
var plugin = function (args) {
    var lib = require('../../../../../methods/lib')();
    // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
    args.inputs = lib.loadDefaultValues(args.inputs, details);
    var orig = args.originalLibraryFile;
    var fail = function (reason) {
        args.jobLog("".concat(reason, "\n"));
        if (args.inputs.tagOriginal === true && /\.mkv$/i.test(orig._id))
            tagOriginal(args, orig._id, reason);
        return { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables };
    };
    if (args.inputs.checkCorruption === true) {
        var reasons = detectCorruption(orig);
        if (reasons.length > 0)
            return fail("Source appears corrupted: ".concat(reasons.join('; ')));
    }
    var newSize = Number(args.inputFileObj.file_size);
    var oldSize = Number(orig.file_size);
    if (!newSize || !oldSize) {
        args.jobLog('No file size to compare, skipping the size check.\n');
        return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
    }
    var ratio = Math.round((newSize / oldSize) * 100);
    var sizeText = "New file is ".concat(newSize.toFixed(3), " MB, ").concat(ratio, "% of the original ").concat(oldSize.toFixed(3), " MB");
    var upper = Number(args.inputs.upperBound);
    var lower = Number(args.inputs.lowerBound);
    if (newSize > (upper / 100) * oldSize)
        return fail("Output exceeded upperBound (".concat(upper, "%). ").concat(sizeText));
    if (newSize < (lower / 100) * oldSize)
        return fail("Output below lowerBound (".concat(lower, "%). ").concat(sizeText));
    args.jobLog("Size check passed. ".concat(sizeText, "\n"));
    return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
};
exports.plugin = plugin;
