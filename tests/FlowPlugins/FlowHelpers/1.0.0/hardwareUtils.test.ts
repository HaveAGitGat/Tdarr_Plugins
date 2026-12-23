import { EventEmitter } from 'events';
import fs from 'fs';
import { getEncoder } from '../../../../FlowPluginsTs/FlowHelpers/1.0.0/hardwareUtils';
import { IpluginInputArgs } from '../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

const mockSpawn = jest.fn();

jest.mock('child_process', () => ({
  spawn: (...args: unknown[]) => mockSpawn(...args),
  execSync: jest.fn(() => ''),
}));

const makeProcess = (exitCode: number) => {
  const proc = new EventEmitter() as EventEmitter & {
    stdout: EventEmitter,
    stderr: EventEmitter,
  };
  proc.stdout = new EventEmitter();
  proc.stderr = new EventEmitter();
  process.nextTick(() => proc.emit('close', exitCode));
  return proc;
};

const makeArgs = (): IpluginInputArgs => ({
  ffmpegPath: 'ffmpeg',
  workerType: 'transcodegpu',
  jobLog: jest.fn(),
} as unknown as IpluginInputArgs);

describe('hardwareUtils VAAPI render device selection', () => {
  let existsSpy: jest.SpyInstance;
  let readdirSpy: jest.SpyInstance;

  beforeEach(() => {
    mockSpawn.mockReset();
    existsSpy = jest.spyOn(fs, 'existsSync');
    readdirSpy = jest.spyOn(fs, 'readdirSync');
  });

  afterEach(() => {
    existsSpy.mockRestore();
    readdirSpy.mockRestore();
  });

  it('picks the second render node when the first fails VAAPI test encode', async () => {
    existsSpy.mockReturnValue(true);
    readdirSpy.mockReturnValue(['card0', 'renderD128', 'renderD129']);
    mockSpawn.mockImplementation((_bin: string, cliArgs: string[]) => {
      const idx = cliArgs.indexOf('-hwaccel_device');
      const dev = idx >= 0 ? cliArgs[idx + 1] : '';
      return makeProcess(dev === '/dev/dri/renderD129' ? 0 : 1);
    });

    const res = await getEncoder({
      targetCodec: 'hevc',
      hardwareEncoding: true,
      hardwareType: 'vaapi',
      args: makeArgs(),
    });

    expect(res.encoder).toBe('hevc_vaapi');
    expect(res.inputArgs).toContain('/dev/dri/renderD129');
    expect(mockSpawn).toHaveBeenCalledTimes(2);
  });

  it('picks the working VAAPI node in auto mode without probing it twice', async () => {
    existsSpy.mockReturnValue(true);
    readdirSpy.mockReturnValue(['renderD128', 'renderD129']);
    mockSpawn.mockImplementation((_bin: string, cliArgs: string[]) => {
      const codecIdx = cliArgs.indexOf('-c:v');
      const enc = codecIdx >= 0 ? cliArgs[codecIdx + 1] : '';
      const devIdx = cliArgs.indexOf('-hwaccel_device');
      const dev = devIdx >= 0 ? cliArgs[devIdx + 1] : '';
      return makeProcess(enc === 'hevc_vaapi' && dev === '/dev/dri/renderD129' ? 0 : 1);
    });

    const res = await getEncoder({
      targetCodec: 'hevc',
      hardwareEncoding: true,
      hardwareType: 'auto',
      args: makeArgs(),
    });

    expect(res.encoder).toBe('hevc_vaapi');
    expect(res.inputArgs).toContain('/dev/dri/renderD129');
    const vaapiCalls = mockSpawn.mock.calls.filter(
      ([, cliArgs]: [string, string[]]) => cliArgs.includes('hevc_vaapi'),
    );
    expect(vaapiCalls).toHaveLength(2);
  });

  it('does not probe VAAPI when only one render node exists', async () => {
    existsSpy.mockReturnValue(true);
    readdirSpy.mockReturnValue(['renderD128']);

    const res = await getEncoder({
      targetCodec: 'hevc',
      hardwareEncoding: true,
      hardwareType: 'vaapi',
      args: makeArgs(),
    });

    expect(res.encoder).toBe('hevc_vaapi');
    expect(res.inputArgs).toContain('/dev/dri/renderD128');
    expect(mockSpawn).not.toHaveBeenCalled();
  });

  it('falls back to the first render node when all nodes fail', async () => {
    existsSpy.mockReturnValue(true);
    readdirSpy.mockReturnValue(['renderD128', 'renderD129']);
    mockSpawn.mockImplementation(() => makeProcess(1));

    const res = await getEncoder({
      targetCodec: 'hevc',
      hardwareEncoding: true,
      hardwareType: 'vaapi',
      args: makeArgs(),
    });

    expect(res.encoder).toBe('hevc_vaapi');
    expect(res.inputArgs).toContain('/dev/dri/renderD128');
    expect(mockSpawn).toHaveBeenCalledTimes(2);
  });

  it('does not run VAAPI test encodes when nvenc or qsv is selected on multi-node hosts', async () => {
    existsSpy.mockReturnValue(true);
    readdirSpy.mockReturnValue(['renderD128', 'renderD129']);

    const nvenc = await getEncoder({
      targetCodec: 'hevc',
      hardwareEncoding: true,
      hardwareType: 'nvenc',
      args: makeArgs(),
    });
    const qsv = await getEncoder({
      targetCodec: 'hevc',
      hardwareEncoding: true,
      hardwareType: 'qsv',
      args: makeArgs(),
    });

    expect(nvenc.encoder).toBe('hevc_nvenc');
    expect(qsv.encoder).toBe('hevc_qsv');
    expect(mockSpawn).not.toHaveBeenCalled();
  });

  it('falls back to default renderD128 when /dev/dri does not exist', async () => {
    existsSpy.mockReturnValue(false);

    const res = await getEncoder({
      targetCodec: 'hevc',
      hardwareEncoding: true,
      hardwareType: 'vaapi',
      args: makeArgs(),
    });

    expect(res.encoder).toBe('hevc_vaapi');
    expect(res.inputArgs).toContain('/dev/dri/renderD128');
    expect(mockSpawn).not.toHaveBeenCalled();
  });
});
