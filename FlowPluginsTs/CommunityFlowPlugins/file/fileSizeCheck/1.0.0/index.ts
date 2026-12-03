import {
  IpluginDetails,
  IpluginInputArgs,
  IpluginOutputArgs,
} from '../../../../FlowHelpers/1.0.0/interfaces/interfaces';

/* eslint no-plusplus: ["error", { "allowForLoopAfterthoughts": true }] */
const details = (): IpluginDetails => ({
  name: 'File Size Check',
  description: `
  Checks the original file for signs of corruption, then checks the new file size against the original.
  Output 1: everything is fine. Output 2: the source looks corrupted or the new file is too big or too small.
  Corruption checks: ExifTool scan errors, no video or no audio stream, a stream much shorter or longer than the
  file, and a video bitrate too low for the resolution.
  On failure the original can be tagged with TDARR_SIZE_FAIL and TDARR_SIZE_FAIL_REASON (MKV only),
  so HEVC Bitrate Filter keeps its video the next time instead of re-encoding it again.
  Use it after Execute and before Replace Original File.
  `,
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
      tooltip: `Fail if the original has ExifTool scan errors, no video or audio stream, a stream duration more than
      50% off the file duration, or a video bitrate under 80/150/400/1500 kbps for SD/720p/1080p/4K.`,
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
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Obj = Record<string, any>;

const detectCorruption = (orig: Obj): string[] => {
  const reasons: string[] = [];
  const streams: Obj[] = (orig.ffProbeData && orig.ffProbeData.streams) || [];
  if (orig.meta && orig.meta.Error) reasons.push(`ExifTool scan error: ${orig.meta.Error}`);

  const videoStreams = streams.filter((s) => s.codec_type === 'video');
  if (videoStreams.length === 0 || orig.fileMedium !== 'video' || !orig.video_codec_name) {
    reasons.push(`No video stream detected in source (fileMedium=${orig.fileMedium || 'unknown'}, `
      + `video_codec_name=${orig.video_codec_name || 'none'}, ffProbe video streams=${videoStreams.length})`);
  }

  const containerDuration = parseFloat(orig.ffProbeData && orig.ffProbeData.format && orig.ffProbeData.format.duration);
  if (containerDuration > 0) {
    streams.forEach((s) => {
      const streamDuration = parseFloat(s.duration);
      if ((s.codec_type === 'video' || s.codec_type === 'audio') && streamDuration > 0) {
        const diff = Math.abs(streamDuration - containerDuration) / containerDuration;
        if (diff > 0.5) {
          reasons.push(`Stream duration mismatch: ${s.codec_type} stream index ${s.index} duration=`
            + `${streamDuration.toFixed(1)}s vs container duration=${containerDuration.toFixed(1)}s `
            + `(${(diff * 100).toFixed(0)}% diff)`);
        }
      }
    });
  }

  const video = videoStreams[0];
  if (video) {
    const height = video.height || 0;
    let kbps = 0;
    if (video.bit_rate) kbps = parseInt(video.bit_rate, 10) / 1000;
    else if (orig.ffProbeData && orig.ffProbeData.format && orig.ffProbeData.format.bit_rate) {
      kbps = parseInt(orig.ffProbeData.format.bit_rate, 10) / 1000;
    }
    let floor = 80;
    if (height >= 2000) floor = 1500;
    else if (height >= 1000) floor = 400;
    else if (height >= 500) floor = 150;
    if (kbps > 0 && kbps < floor) {
      reasons.push(`Video bitrate implausibly low: ${kbps.toFixed(0)}kbps for height=${height}px `
        + `(floor=${floor}kbps)`);
    }
  }

  if (!streams.some((s) => s.codec_type === 'audio')) reasons.push('No audio stream detected in source');
  return reasons;
};

const xmlEsc = (v: string): string => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const tagOriginal = (args: IpluginInputArgs, filePath: string, reason: string): void => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { spawnSync } = require('child_process');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const fs = require('fs');
  const tagFile = `${filePath}.tdarr_tags.xml`;
  if (fs.existsSync(tagFile)) fs.unlinkSync(tagFile);
  let kept = '';
  const mkvextract = (args.mkvpropeditPath || 'mkvpropedit').replace(/mkvpropedit(\.exe)?$/i, 'mkvextract$1');
  const ex = spawnSync(mkvextract, [filePath, 'tags', tagFile]);
  if (ex.status === 0 && fs.existsSync(tagFile)) {
    const strip = /<Simple>\s*<Name>(TDARR_SIZE_FAIL|TDARR_SIZE_FAIL_REASON)<\/Name>[\s\S]*?<\/Simple>\s*/g;
    const blocks: string[] = fs.readFileSync(tagFile, 'utf8').match(/<Tag>[\s\S]*?<\/Tag>/g) || [];
    kept = blocks.filter((t) => !/UID>/.test(t)).map((t) => t.replace(strip, ''))
      .filter((t) => /<Simple>/.test(t)).join('\n');
  }
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE Tags SYSTEM "matroskatags.dtd">\n<Tags>\n'
    + `${kept}\n  <Tag>\n    <Simple>\n      <Name>TDARR_SIZE_FAIL</Name>\n      <String>1</String>\n    </Simple>\n`
    + '    <Simple>\n      <Name>TDARR_SIZE_FAIL_REASON</Name>\n'
    + `      <String>${xmlEsc(reason)}</String>\n    </Simple>\n`
    + '  </Tag>\n</Tags>\n';
  fs.writeFileSync(tagFile, xml);
  const res = spawnSync(args.mkvpropeditPath, [filePath, '--tags', `global:${tagFile}`],
    { encoding: 'utf8' });
  fs.unlinkSync(tagFile);
  args.jobLog(res.status === 0 || res.status === 1
    ? 'Tagged the original with TDARR_SIZE_FAIL\n'
    : `Tagging the original failed: ${res.stderr}\n`);
};

const plugin = (args: IpluginInputArgs): IpluginOutputArgs => {
  const lib = require('../../../../../methods/lib')();
  // eslint-disable-next-line @typescript-eslint/no-unused-vars,no-param-reassign
  args.inputs = lib.loadDefaultValues(args.inputs, details);
  const orig = args.originalLibraryFile as unknown as Obj;

  const fail = (reason: string): IpluginOutputArgs => {
    args.jobLog(`${reason}\n`);
    if (args.inputs.tagOriginal === true && /\.mkv$/i.test(orig._id)) tagOriginal(args, orig._id, reason);
    return { outputFileObj: args.inputFileObj, outputNumber: 2, variables: args.variables };
  };

  if (args.inputs.checkCorruption === true) {
    const reasons = detectCorruption(orig);
    if (reasons.length > 0) return fail(`Source appears corrupted: ${reasons.join('; ')}`);
  }

  const newSize = Number(args.inputFileObj.file_size);
  const oldSize = Number(orig.file_size);
  if (!newSize || !oldSize) {
    args.jobLog('No file size to compare, skipping the size check.\n');
    return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
  }
  const ratio = Math.round((newSize / oldSize) * 100);
  const sizeText = `New file is ${newSize.toFixed(3)} MB, ${ratio}% of the original ${oldSize.toFixed(3)} MB`;
  const upper = Number(args.inputs.upperBound);
  const lower = Number(args.inputs.lowerBound);
  if (newSize > (upper / 100) * oldSize) return fail(`Output exceeded upperBound (${upper}%). ${sizeText}`);
  if (newSize < (lower / 100) * oldSize) return fail(`Output below lowerBound (${lower}%). ${sizeText}`);
  args.jobLog(`Size check passed. ${sizeText}\n`);
  return { outputFileObj: args.inputFileObj, outputNumber: 1, variables: args.variables };
};

export {
  details,
  detectCorruption,
  plugin,
};
