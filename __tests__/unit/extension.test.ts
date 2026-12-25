/**
 * Integration tests for the extension entry point.
 */

import { describe, it, expect, vi } from "vitest";
import { createMockPi, getHandler, makeCtx } from "../helpers/mock-pi.js";

async function loadExtension(): Promise<(pi: any) => void> {
  vi.resetModules();
  const mod = await import("../../double-esc.js");
  return mod.default;
}

describe("extension registration", () => {
  it("registers a resources_discover handler", async () => {
    const factory = await loadExtension();
    const pi = createMockPi();
    factory(pi as any);

    const handler = getHandler(pi, "resources_discover");
    expect(handler).toBeDefined();
  });

  it("calls setEditorComponent on resources_discover", async () => {
    const factory = await loadExtension();
    const pi = createMockPi();
    const setEditorComponent = vi.fn();
    const ctx = makeCtx({
      ui: {
        getEditorComponent: vi.fn(() => undefined),
        setEditorComponent,
      },
    });

    factory(pi as any);

    const handler = getHandler(pi, "resources_discover");
    expect(handler).toBeDefined();
    await handler!({}, ctx);

    expect(setEditorComponent).toHaveBeenCalledOnce();
    expect(setEditorComponent).toHaveBeenCalledWith(expect.any(Function));
  });

  it("preserves an editor installed by another extension", async () => {
    const factory = await loadExtension();
    const pi = createMockPi();
    const handleInput = vi.fn();
    const render = vi.fn(() => ["─".repeat(80)]);
    const existingEditor = {
      getText: vi.fn(() => "existing input"),
      handleInput,
      invalidate: vi.fn(),
      render,
      setText: vi.fn(),
    };
    const previousEditorFactory = vi.fn(() => existingEditor);
    let installedEditorFactory: ((...args: any[]) => unknown) | undefined;
    const setEditorComponent = vi.fn((editorFactory) => {
      installedEditorFactory = editorFactory;
    });
    const ctx = makeCtx({
      ui: {
        getEditorComponent: vi.fn(() => previousEditorFactory),
        setEditorComponent,
        theme: { fg: (_key: string, value: string) => value },
      },
    });

    factory(pi as any);
    await getHandler(pi, "resources_discover")!({}, ctx);

    expect(installedEditorFactory).toBeDefined();
    const installedEditor = installedEditorFactory!(
      { requestRender: vi.fn() },
      { borderColor: (value: string) => value },
      {},
    );

    expect(previousEditorFactory).toHaveBeenCalledOnce();
    expect(installedEditor).toBe(existingEditor);

    existingEditor.handleInput("\x1b");
    expect(handleInput).not.toHaveBeenCalled();
    expect(existingEditor.render(80)[0]).toContain("esc again to abort");
    expect(render).toHaveBeenCalledOnce();

    existingEditor.handleInput("\x1b");
    expect(handleInput).toHaveBeenCalledOnce();
    expect(handleInput).toHaveBeenCalledWith("\x1b");
  });

  it("decorates an editor that an extension loaded later installs", async () => {
    const pi = createMockPi();
    (await loadExtension())(pi as any);
    const laterInput = vi.fn();
    const laterEditor = { handleInput: laterInput, render: () => ["─".repeat(80)] };
    pi.on("session_start", (_event, ctx) => ctx.ui.setEditorComponent(() => laterEditor as any));
    let editorFactory: ((...args: any[]) => any) | undefined;
    const ctx = makeCtx({
      ui: {
        getEditorComponent: () => editorFactory,
        setEditorComponent: (next: typeof editorFactory) => { editorFactory = next; },
        theme: { fg: (_key: string, value: string) => value },
      },
    });

    // Pi runs every session_start handler, in load order, before any resources_discover handler.
    for (const event of ["session_start", "resources_discover"]) {
      for (const handler of pi._eventHandlers.get(event) ?? []) await handler({}, ctx);
    }
    const editor = editorFactory!({ requestRender: vi.fn() }, {}, {});

    editor.handleInput("\x1b");
    expect(laterInput).not.toHaveBeenCalled();
    expect(editor.render(80)[0]).toContain("esc again to abort");
    editor.handleInput("\x1b");
    expect(laterInput).toHaveBeenCalledOnce();
  });

  it("does not stack decorators when resources_discover fires again", async () => {
    const factory = await loadExtension();
    const pi = createMockPi();
    let installedEditorFactory: ((...args: any[]) => unknown) | undefined;
    const setEditorComponent = vi.fn((editorFactory) => {
      installedEditorFactory = editorFactory;
    });
    const ctx = makeCtx({
      ui: {
        getEditorComponent: vi.fn(() => installedEditorFactory),
        setEditorComponent,
        theme: { fg: (_key: string, value: string) => value },
      },
    });

    factory(pi as any);
    const handler = getHandler(pi, "resources_discover")!;

    await handler({}, ctx);
    const firstInstalled = installedEditorFactory;
    expect(firstInstalled).toBeDefined();

    await handler({}, ctx);
    expect(setEditorComponent).toHaveBeenCalledOnce();
    expect(installedEditorFactory).toBe(firstInstalled);
  });
});
