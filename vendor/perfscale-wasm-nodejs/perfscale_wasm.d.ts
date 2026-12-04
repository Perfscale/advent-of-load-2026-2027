/* tslint:disable */
/* eslint-disable */
/**
 * The `ReadableStreamType` enum.
 *
 * *This API requires the following crate features to be activated: `ReadableStreamType`*
 */

export type ReadableStreamType = "bytes";

export class IntoUnderlyingByteSource {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    cancel(): void;
    pull(controller: ReadableByteStreamController): Promise<any>;
    start(controller: ReadableByteStreamController): void;
    readonly autoAllocateChunkSize: number;
    readonly type: ReadableStreamType;
}

export class IntoUnderlyingSink {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    abort(reason: any): Promise<any>;
    close(): Promise<any>;
    write(chunk: any): Promise<any>;
}

export class IntoUnderlyingSource {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    cancel(): void;
    pull(controller: ReadableStreamDefaultController): Promise<any>;
}

/**
 * Run a test from YAML strings. Relative `import:`s are rejected (there is
 * no directory to resolve them against) — use [`run_files`] for those.
 * Resolves to the run's exit code (0 ok, 1 = failed thresholds gate or
 * invalid load profile).
 */
export function run(test_yaml: string, config_yaml: string, opts: any): Promise<number>;

/**
 * Run a test from files read through the host fs bridge, resolving the
 * `import:` chain like `perfscale run -f <test> -c <config>`.
 */
export function runFiles(test_path: string, config_path: string, opts: any): Promise<number>;

/**
 * Validate a test document without running it; resolves to the step count.
 */
export function validate(test_yaml: string): number;

export function version(): string;
