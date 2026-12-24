import childProcess from 'child_process';
import { EventEmitter } from 'events';
import { getEncoder } from '../../../../FlowPluginsTs/FlowHelpers/1.0.0/hardwareUtils';
import { IpluginInputArgs } from '../../../../FlowPluginsTs/FlowHelpers/1.0.0/interfaces/interfaces';

describe('hardwareUtils QSV encoder selection', () => {
  const baseArgs = {
    workerType: 'transcodegpu',
    ffmpegPath: 'ffmpeg',
    jobLog: jest.fn(),
  } as Partial<IpluginInputArgs> as IpluginInputArgs;

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should return full QSV decode args for explicit HEVC QSV selection', async () => {
    const result = await getEncoder({
      targetCodec: 'hevc',
      hardwareEncoding: true,
      hardwareType: 'qsv',
      args: baseArgs,
    });

    expect(result.encoder).toBe('hevc_qsv');
    expect(result.isGpu).toBe(true);
    expect(result.inputArgs).toEqual([
      '-hwaccel',
      'qsv',
      '-hwaccel_output_format',
      'qsv',
    ]);
  });

  it('should return full QSV decode args for explicit H264 QSV selection', async () => {
    const result = await getEncoder({
      targetCodec: 'h264',
      hardwareEncoding: true,
      hardwareType: 'qsv',
      args: baseArgs,
    });

    expect(result.encoder).toBe('h264_qsv');
    expect(result.isGpu).toBe(true);
    expect(result.inputArgs).toEqual([
      '-hwaccel',
      'qsv',
      '-hwaccel_output_format',
      'qsv',
    ]);
  });

  it('should return no decode args for explicit AV1 QSV selection', async () => {
    const result = await getEncoder({
      targetCodec: 'av1',
      hardwareEncoding: true,
      hardwareType: 'qsv',
      args: baseArgs,
    });

    expect(result.encoder).toBe('av1_qsv');
    expect(result.isGpu).toBe(true);
    expect(result.inputArgs).toEqual([]);
    expect(result.outputArgs).toEqual([]);
  });

  it.each([
    ['hevc', ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv']],
    ['h264', ['-hwaccel', 'qsv', '-hwaccel_output_format', 'qsv']],
    ['av1', []],
  ])('should detect %s QSV with the args used for encoding when set to auto', async (targetCodec, inputArgs) => {
    const spawn = jest.spyOn(childProcess, 'spawn').mockImplementation(((_path: string, cliArgs: string[]) => {
      const thread = new EventEmitter();
      const exitCode = cliArgs.includes(`${targetCodec}_qsv`) ? 0 : 1;
      setImmediate(() => thread.emit('close', exitCode));
      return Object.assign(thread, { stdout: new EventEmitter(), stderr: new EventEmitter() });
    }) as unknown as typeof childProcess.spawn);

    const result = await getEncoder({
      targetCodec,
      hardwareEncoding: true,
      hardwareType: 'auto',
      args: baseArgs,
    });

    const probeArgs = spawn.mock.calls
      .map((call) => call[1] as string[])
      .find((cliArgs) => cliArgs.includes(`${targetCodec}_qsv`)) || [];
    spawn.mockRestore();

    expect(result.encoder).toBe(`${targetCodec}_qsv`);
    expect(result.inputArgs).toEqual(inputArgs);
    expect(probeArgs.slice(0, probeArgs.indexOf('-f'))).toEqual(inputArgs);
  });
});
