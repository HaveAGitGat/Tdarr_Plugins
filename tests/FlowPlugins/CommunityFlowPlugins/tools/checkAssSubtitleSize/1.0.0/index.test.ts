/* eslint-disable import/first */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { IpluginInputArgs } from '../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const mockRunCli = jest.fn();
const cliConfigs: { cli: string, spawnArgs: string[] }[] = [];
const mockExecFile = jest.fn();

jest.mock('../../../../../../FlowPluginsTs/FlowHelpers/1.0.0/cliUtils', () => ({
  CLI: jest.fn().mockImplementation((cfg: { cli: string, spawnArgs: string[] }) => {
    cliConfigs.push(cfg);
    return { runCli: () => mockRunCli(cfg), cancelled: false };
  }),
}));

jest.mock('child_process', () => ({
  execFile: (...args: unknown[]) => mockExecFile(...args),
}));

import {
  measureAss, mergeTagXml, plugin,
} from '../../../../../../FlowPluginsTs/CommunityFlowPlugins/tools/checkAssSubtitleSize/1.0.0/index';

const assFile = (fontSize: number, styleName = 'Default', extraEvents: string[] = []): string => [
  '[Script Info]', 'PlayResX: 1920', 'PlayResY: 1080', '',
  '[V4+ Styles]', 'Format: Name, Fontname, Fontsize',
  `Style: ${styleName},Arial,${fontSize}`, 'Style: Sign,Arial,90', '',
  '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  `Dialogue: 0,0:00:00.00,0:00:01.00,${styleName},,0,0,0,,Hello`,
  `Dialogue: 0,0:00:01.00,0:00:02.00,${styleName},,0,0,0,,There`,
  'Dialogue: 0,0:00:01.00,0:00:02.00,Sign,,0,0,0,,{\\pos(10,10)}Shop',
  ...extraEvents,
].join('\n');

describe('checkAssSubtitleSize measureAss', () => {
  it('should measure the main dialogue style and skip signs', () => {
    expect(measureAss(assFile(54))).toEqual({ resY: 1080, mainStyle: 'Default', fontSize: 54 });
  });

  it('should not skip dialogue styles named Subtitle, Subtitles or Design', () => {
    expect(measureAss(assFile(60, 'Subtitle'))).toEqual({ resY: 1080, mainStyle: 'Subtitle', fontSize: 60 });
    expect(measureAss(assFile(60, 'Subtitles'))).toEqual({ resY: 1080, mainStyle: 'Subtitles', fontSize: 60 });
    expect(measureAss(assFile(60, 'Design'))).toEqual({ resY: 1080, mainStyle: 'Design', fontSize: 60 });
  });

  it('should skip positioned and karaoke lines mixed into the main style', () => {
    const text = [
      '[Script Info]', 'PlayResX: 1920', 'PlayResY: 1080',
      '[V4+ Styles]', 'Format: Name, Fontname, Fontsize',
      'Style: Main,Arial,70', 'Style: Alt,Arial,40',
      '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
      'Dialogue: 0,0:00:00.00,0:00:01.00,Alt,,0,0,0,,{\\pos(100,200)}Top sign',
      'Dialogue: 0,0:00:01.00,0:00:02.00,Alt,,0,0,0,,{\\kf50}La la',
      'Dialogue: 0,0:00:02.00,0:00:03.00,Alt,,0,0,0,,{\\k20}Song',
      'Dialogue: 0,0:00:03.00,0:00:04.00,Main,,0,0,0,,Real line',
    ].join('\n');
    expect(measureAss(text)).toEqual({ resY: 1080, mainStyle: 'Main', fontSize: 70 });
  });

  it('should fall back to the ASS default canvas height', () => {
    const noRes = assFile(20).replace('PlayResX: 1920\nPlayResY: 1080\n', '');
    expect(measureAss(noRes)).toEqual({ resY: 288, mainStyle: 'Default', fontSize: 20 });
  });

  it('should return null when there is no dialogue', () => {
    expect(measureAss('[Script Info]\nPlayResY: 1080\n')).toBeNull();
  });
});

describe('checkAssSubtitleSize mergeTagXml', () => {
  it('should preserve existing target tags and replace only previous TDARR_SUB tags', () => {
    const existing = [
      '<?xml version="1.0"?>',
      '<Tags>',
      '  <Tag>',
      '    <Targets><TargetTypeValue>70</TargetTypeValue></Targets>',
      '    <Simple><Name>TITLE</Name><String>Season 1</String><TagLanguage>eng</TagLanguage></Simple>',
      '  </Tag>',
      '  <Tag>',
      '    <Simple><Name>TDARR_SUB_RATIO</Name><String>old</String></Simple>',
      '  </Tag>',
      '</Tags>',
    ].join('\n');
    const merged = mergeTagXml(existing, 's1 eng 0.037 Default', 's1 eng 0.037 Default');
    expect(merged).toContain('<TargetTypeValue>70</TargetTypeValue>');
    expect(merged).toContain('<TagLanguage>eng</TagLanguage>');
    expect(merged).toContain('<String>s1 eng 0.037 Default</String>');
    expect(merged).not.toContain('<String>old</String>');
  });
});

describe('checkAssSubtitleSize mergeTagXml with track tags', () => {
  const trackTag = '<Tag><Targets><TrackUID>123</TrackUID></Targets>'
    + '<Simple><Name>BPS</Name><String>1000</String></Simple></Tag>';
  const existing = '<Tags>'
    + '<Tag><Targets /><Simple><Name>FOO</Name><String>bar</String></Simple></Tag>'
    + `${trackTag}`
    + '<Tag><Simple><Name>COVER</Name><Binary format="hex">0a0b</Binary></Simple></Tag>'
    + `${trackTag}</Tags>`;

  it('should leave out the tags of single tracks and keep global and binary tags', () => {
    const merged = mergeTagXml(existing, 'new', '');
    expect(merged).not.toContain('TrackUID');
    expect(merged).not.toContain('<Name>BPS</Name>');
    expect(merged).toContain('<String>bar</String>');
    expect(merged).toContain('<Binary format="hex">0a0b</Binary>');
  });

  it('should give the same result when it runs again', () => {
    const once = mergeTagXml(existing, 'new', 'new');
    // mkvextract writes an empty Targets element
    const twice = mergeTagXml(once.replace(/<Tag>\n/, '<Tag>\n<Targets />\n'), 'new', 'new');
    expect(twice.replace(/\s+/g, '')).toBe(once.replace(/\s+/g, ''));
  });
});

describe('checkAssSubtitleSize plugin', () => {
  let workDir = '';

  const makeArgs = (
    streams: Record<string, unknown>[],
    inputs: Record<string, unknown> = {},
    fileName = 'Sample.mkv',
  ): IpluginInputArgs => ({
    inputs,
    variables: { user: {} },
    inputFileObj: { _id: `/media/${fileName}`, ffProbeData: { streams } },
    workDir,
    mkvpropeditPath: 'mkvpropedit',
    ffmpegPath: 'ffmpeg',
    logFullCliOutput: false,
    updateWorker: jest.fn(),
    jobLog: jest.fn(),
  } as unknown as IpluginInputArgs);

  beforeEach(() => {
    jest.clearAllMocks();
    cliConfigs.length = 0;
    workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'checkAssSubtitleSize-'));
  });

  afterEach(() => {
    fs.rmSync(workDir, { recursive: true, force: true });
  });

  it('should route to output 1 and set flow variables when a track is below threshold', async () => {
    mockRunCli.mockImplementation((cfg: { spawnArgs: string[] }) => {
      const outPath = cfg.spawnArgs[cfg.spawnArgs.length - 1];
      fs.writeFileSync(outPath, assFile(40));
      return Promise.resolve({ cliExitCode: 0 });
    });

    const args = makeArgs([
      {
        index: 2, codec_type: 'subtitle', codec_name: 'ass', tags: { language: 'eng' },
      },
    ], { smallThreshold: 0.06 });

    const res = await plugin(args);

    expect(res.outputNumber).toBe(1);
    expect(res.variables.user.assSubtitleRatio).toBe('s1 eng 0.037 Default');
    expect(res.variables.user.assSubtitleSmall).toBe('s1 eng 0.037 Default');
    expect(cliConfigs).toHaveLength(1);
    expect(fs.readdirSync(workDir)).toEqual([]);
  });

  it('should route to output 2 when all tracks are at or above threshold', async () => {
    mockRunCli.mockImplementation((cfg: { spawnArgs: string[] }) => {
      const outPath = cfg.spawnArgs[cfg.spawnArgs.length - 1];
      fs.writeFileSync(outPath, assFile(72));
      return Promise.resolve({ cliExitCode: 0 });
    });

    const args = makeArgs([
      {
        index: 2, codec_type: 'subtitle', codec_name: 'ass', tags: { language: 'jpn' },
      },
    ], { smallThreshold: 0.06 });

    const res = await plugin(args);

    expect(res.outputNumber).toBe(2);
    expect(res.variables.user.assSubtitleRatio).toBe('s1 jpn 0.067 Default');
    expect(res.variables.user.assSubtitleSmall).toBe('');
  });

  it('should filter by language (matching 2- and 3-letter codes) or measure all when empty', async () => {
    mockRunCli.mockImplementation((cfg: { spawnArgs: string[] }) => {
      const outPath = cfg.spawnArgs[cfg.spawnArgs.length - 1];
      fs.writeFileSync(outPath, assFile(40));
      return Promise.resolve({ cliExitCode: 0 });
    });

    const filtered = await plugin(makeArgs([
      {
        index: 1, codec_type: 'subtitle', codec_name: 'ass', tags: { language: 'fre' },
      },
      {
        index: 2, codec_type: 'subtitle', codec_name: 'ass', tags: { language: 'eng' },
      },
    ], { measureLanguages: 'en' }));

    expect(filtered.outputNumber).toBe(1);
    expect(cliConfigs).toHaveLength(1);
    expect(filtered.variables.user.assSubtitleRatio).toBe('s2 eng 0.037 Default');
  });

  it('should return output 2 without calling ffmpeg when there are no matching ASS tracks', async () => {
    const res = await plugin(makeArgs([
      {
        index: 1, codec_type: 'subtitle', codec_name: 'subrip', tags: { language: 'eng' },
      },
    ]));

    expect(res.outputNumber).toBe(2);
    expect(cliConfigs).toHaveLength(0);
  });

  it('should clear the flow variables of an earlier pass when nothing could be measured', async () => {
    mockRunCli.mockResolvedValue({ cliExitCode: 1 });
    const stale = { assSubtitleRatio: 'old', assSubtitleSmall: 'old', other: 'keep' };
    const results = await Promise.all(['subrip', 'ass'].map((codec) => {
      const args = makeArgs([{ index: 1, codec_type: 'subtitle', codec_name: codec }]);
      args.variables.user = { ...stale };
      return plugin(args);
    }));

    results.forEach((res) => {
      expect(res.outputNumber).toBe(2);
      expect(res.variables.user).toEqual({ assSubtitleRatio: '', assSubtitleSmall: '', other: 'keep' });
    });
  });

  it('should write merged tags via workDir when writeTags is enabled', async () => {
    let writtenXml = '';
    mockRunCli.mockImplementation((cfg: { cli: string, spawnArgs: string[] }) => {
      if (cfg.cli === 'ffmpeg') {
        fs.writeFileSync(cfg.spawnArgs[cfg.spawnArgs.length - 1], assFile(40));
      } else if (cfg.cli === 'mkvpropedit') {
        const xmlPath = cfg.spawnArgs[2].replace(/^global:/, '');
        expect(path.dirname(xmlPath)).toBe(workDir);
        writtenXml = fs.readFileSync(xmlPath, 'utf8');
      }
      return Promise.resolve({ cliExitCode: 0 });
    });
    mockExecFile.mockImplementation((_bin: string, _a: string[], _o: unknown, cb: (e: null, out: string) => void) => {
      cb(null, '<Tags><Tag><Simple><Name>EXISTING</Name><String>KeepMe</String></Simple></Tag></Tags>');
    });

    const res = await plugin(makeArgs([
      {
        index: 1, codec_type: 'subtitle', codec_name: 'ass', tags: { language: 'eng' },
      },
    ], { writeTags: true }));

    expect(res.outputNumber).toBe(1);
    expect(cliConfigs).toHaveLength(2);
    expect(writtenXml).toContain('<String>KeepMe</String>');
    expect(writtenXml).toContain('<Name>TDARR_SUB_RATIO</Name>');
    expect(fs.readdirSync(workDir)).toEqual([]);
  });

  it('should skip writing MKV tags without throwing if mkvextract is missing', async () => {
    mockRunCli.mockImplementation((cfg: { spawnArgs: string[] }) => {
      fs.writeFileSync(cfg.spawnArgs[cfg.spawnArgs.length - 1], assFile(40));
      return Promise.resolve({ cliExitCode: 0 });
    });
    mockExecFile.mockImplementation((
      _bin: string,
      _a: string[],
      _o: unknown,
      cb: (e: NodeJS.ErrnoException, out: string) => void,
    ) => {
      const err = new Error('not found') as NodeJS.ErrnoException;
      err.code = 'ENOENT';
      cb(err, '');
    });

    const args = makeArgs([
      {
        index: 1, codec_type: 'subtitle', codec_name: 'ass', tags: { language: 'eng' },
      },
    ], { writeTags: true });
    const res = await plugin(args);

    expect(res.outputNumber).toBe(1);
    expect(cliConfigs).toHaveLength(1);
    expect(args.jobLog).toHaveBeenCalledWith(expect.stringContaining('mkvextract not found'));
  });
});
